import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";

import { apiErrorPayload, ErrorCode } from "../../../common/errors/api-error";
import { PrismaService } from "../../prisma/prisma.service";
import type { MembershipPolicyUpdateDto } from "../shared/dto/membership.dto";
import {
  defaultTierRules,
  initialPolicy,
  isPrismaUniqueConflict,
  maxMembershipThreshold,
  rankedTiers,
  tierNames,
} from "../shared/membership.rules";
import type {
  MembershipPolicyView,
  MembershipTierRule,
} from "../shared/membership.rules";

type TierRuleFields = Partial<Record<keyof MembershipTierRule, unknown>>;

function isDiscountPercent(value: unknown): value is number {
  return (
    typeof value === "number" &&
    value >= 0 &&
    value <= 100 &&
    new Prisma.Decimal(value).decimalPlaces() <= 2
  );
}

function readTierRules(value: unknown): MembershipTierRule[] | undefined {
  if (!Array.isArray(value) || value.length < 3 || value.length > 30) return;
  const rules: MembershipTierRule[] = [];
  const seen = new Set<string>();
  let previousThreshold = -1;
  for (const item of value) {
    if (!item || typeof item !== "object" || !('tier' in item) || typeof item.tier !== "string") return;
    const tier = item.tier;
    if (!/^(LOYAL|VIP|SUPER_VIP|TIER_[A-Z0-9_]{1,64})$/.test(tier) || seen.has(tier)) return;
    seen.add(tier);
    const rule = item as TierRuleFields;
    const { threshold, regularDiscountPercent, birthdayDiscountPercent } = rule;
    if (
      typeof threshold !== "number" ||
      !Number.isSafeInteger(threshold) ||
      threshold <= previousThreshold ||
      threshold > maxMembershipThreshold ||
      !isDiscountPercent(regularDiscountPercent) ||
      !isDiscountPercent(birthdayDiscountPercent)
    )
      return;

    if (rule.displayName !== undefined && (typeof rule.displayName !== "string" || !rule.displayName.trim() || rule.displayName.trim().length > 100)) return;
    rules.push({
      ...(typeof rule.displayName === "string" ? { displayName: rule.displayName.trim() } : {}),
      tier,
      threshold,
      regularDiscountPercent,
      birthdayDiscountPercent,
    });
    previousThreshold = threshold;
  }
  if (!rankedTiers.every((tier) => seen.has(tier))) return;
  return rules;
}

@Injectable()
export class MembershipPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  async getCurrent(
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<MembershipPolicyView> {
    const policy = await tx.membershipPolicy.findFirst({
      where: { effectiveFrom: { lte: new Date() } },
      orderBy: { version: "desc" },
    });
    const tiers = policy
      ? readTierRules(policy.tierRules)
      : defaultTierRules.map((rule) => ({ ...rule }));
    if (!tiers) {
      throw new InternalServerErrorException(
        apiErrorPayload(
          ErrorCode.INTERNAL_SERVER_ERROR,
          "Cấu hình hạng của chính sách thành viên đang hiệu lực không hợp lệ.",
        ),
      );
    }
    return {
      ...initialPolicy,
      ...(policy && {
        version: policy.version,
        birthdayWindowDaysBefore: policy.birthdayDaysBefore,
        birthdayWindowDaysAfter: policy.birthdayDaysAfter,
        unrankedBirthdayThreshold: policy.unrankedBirthdayThreshold.toNumber(),
        unrankedBirthdayDiscountPercent:
          policy.unrankedBirthdayPercent.toNumber(),
      }),
      tiers,
    };
  }

  async update(actorId: number, dto: MembershipPolicyUpdateDto) {
    const tiers = readTierRules(dto.tiers);
    if (!tiers) {
      throw new UnprocessableEntityException(
        apiErrorPayload(
          ErrorCode.BUSINESS_RULE_VIOLATION,
          "Cần từ 3 đến 30 hạng duy nhất, gồm LOYAL, VIP và SUPER_VIP với ngưỡng tăng dần. Mức giảm từ 0 đến 100% và tối đa hai chữ số thập phân.",
        ),
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const before = await this.getCurrent(tx);
        if (before.version !== dto.version) throw this.versionConflict();

        const latest = await tx.membershipPolicy.findFirst({
          orderBy: { version: "desc" },
        });
        if (latest && latest.version !== before.version)
          throw this.versionConflict();

        const removed = before.tiers.filter((old) => !tiers.some((rule) => rule.tier === old.tier));
        for (const old of removed) {
          const linked = await tx.memberProfile.count({ where: { OR: [
            { tier: { name: old.tier } }, { accumulatedTier: { name: old.tier } },
          ] } });
          if (linked) throw new UnprocessableEntityException(apiErrorPayload(ErrorCode.BUSINESS_RULE_VIOLATION, "Không thể xóa hạng đang được khách hàng sử dụng."));
        }
        const policyData = {
          birthdayDaysBefore: before.birthdayWindowDaysBefore,
          birthdayDaysAfter: before.birthdayWindowDaysAfter,
          unrankedBirthdayThreshold: before.unrankedBirthdayThreshold,
          unrankedBirthdayPercent: before.unrankedBirthdayDiscountPercent,
        };
        if (!latest) {
          await tx.membershipPolicy.create({
            data: {
              ...policyData,
              tierRules: before.tiers,
              version: before.version,
              effectiveFrom: new Date(0),
            },
          });
        }
        const after = { ...before, version: before.version + 1, tiers };
        await tx.membershipPolicy.create({
          data: {
            ...policyData,
            tierRules: after.tiers,
            version: after.version,
            effectiveFrom: new Date(),
            createdBy: actorId,
          },
        });
        const tierUpdates = tiers.map((rule, index) => ({
          rule,
          index,
          fields: {
            minSpent: rule.threshold,
            regularDiscountPercent: rule.regularDiscountPercent,
            birthdayDiscountPercent: rule.birthdayDiscountPercent,
          },
        }));
        const updatedTiers = await Promise.all(
          tierUpdates.map(({ rule, fields }) =>
            tx.membershipTier.updateMany({
              where: { name: { in: tierNames[rule.tier] ?? [rule.tier] } },
              data: fields,
            }),
          ),
        );
        await Promise.all(
          tierUpdates.map(({ rule, index, fields }, tierIndex) =>
            updatedTiers[tierIndex].count === 0
              ? tx.membershipTier.upsert({
                  where: { name: rule.tier },
                  create: { name: rule.tier, sortOrder: index + 1, ...fields },
                  update: fields,
                })
              : Promise.resolve(),
          ),
        );
        await tx.auditLog.create({
          data: {
            actorId,
            action: "MEMBERSHIP_POLICY_UPDATE",
            entityType: "MEMBERSHIP_POLICY",
            entityId: String(after.version),
            before: { ...before },
            after: { ...after, reason: dto.reason },
          },
        });
        return after;
      });
    } catch (error) {
      if (isPrismaUniqueConflict(error)) throw this.versionConflict();
      throw error;
    }
  }

  private versionConflict() {
    return new ConflictException(
      apiErrorPayload(
        ErrorCode.VERSION_CONFLICT,
        "Phiên bản chính sách đã thay đổi. Vui lòng tải lại chính sách thành viên.",
      ),
    );
  }
}
