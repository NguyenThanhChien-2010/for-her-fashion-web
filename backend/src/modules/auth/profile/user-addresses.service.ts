import type { AddressInput } from './address.dto';
import type { Prisma } from '@prisma/client';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export interface UserAddressResponse {
  id: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  isDefault: boolean;
}

type AddressChange =
  | { action: 'create'; input: AddressInput }
  | { action: 'edit'; id: number; input: AddressInput }
  | { action: 'delete'; id: number }
  | { action: 'default'; id: number };

@Injectable()
export class UserAddressesService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: number, db: Prisma.TransactionClient = this.prisma): Promise<UserAddressResponse[]> {
    const addresses = await db.userAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        recipientName: true,
        phone: true,
        addressLine: true,
        isDefault: true,
      },
    });

    return addresses.map((address) => ({ ...address, id: String(address.id) }));
  }

  async change(userId: number, change: AddressChange) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize changes even when this customer has no addresses yet.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;
      const addresses = await this.listForUser(userId, tx);
      if ('id' in change && !addresses.some(address => address.id === String(change.id))) {
        throw new NotFoundException('Không tìm thấy địa chỉ.');
      }
      if (change.action === 'delete') {
        await tx.userAddress.delete({ where: { id: change.id, userId } });
        const remaining = addresses.filter(address => address.id !== String(change.id));
        if (remaining.length && !remaining.some(address => address.isDefault)) {
          await this.setDefault(tx, userId, Number(remaining[0].id));
        }
      } else if (change.action === 'default') {
        await this.setDefault(tx, userId, change.id);
      } else {
        const { recipientName, phone, addressLine, isDefault } = change.input;
        const data = { recipientName, phone, addressLine };
        const address = change.action === 'create'
          ? await tx.userAddress.create({ data: { userId, ...data } })
          : await tx.userAddress.update({ where: { id: change.id, userId }, data });
        if (isDefault || !addresses.some(item => item.isDefault)) {
          await this.setDefault(tx, userId, address.id);
        }
      }
      return this.listForUser(userId, tx);
    });
  }

  private async setDefault(tx: Prisma.TransactionClient, userId: number, id: number) {
    await tx.userAddress.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    await tx.userAddress.update({ where: { id, userId }, data: { isDefault: true } });
  }
}
