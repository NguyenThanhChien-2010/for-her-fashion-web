import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AdminNotificationSeverity, AdminNotificationType } from '@prisma/client';
import { PinoLogger } from 'nestjs-pino';
import { MailService } from '../../../common/mail/mail.service';
import { safeSmtpErrorCode } from '../../../common/mail/smtp-settings';
import { ADMIN_NOTIFICATION_EVENT } from '../../notifications/in-app/admin-notification.event';

interface EmailVerificationEvent {
  userId: number;
  email: string;
  token: string;
}

interface PasswordResetEvent {
  userId: number;
  email: string;
  token: string;
}

interface InternalAccountInvitationEvent {
  userId: number;
  email: string;
  token: string;
}

@Injectable()
export class AuthEmailListener {
  constructor(
    private readonly mail: MailService,
    private readonly logger: PinoLogger,
    private readonly events: EventEmitter2,
  ) {}

  @OnEvent('auth.email_verification')
  handleEmailVerification(event: EmailVerificationEvent): void {
    void this.mail
      .sendVerificationEmail(event.email, event.token)
      .catch((error: unknown) => {
        const code = safeSmtpErrorCode(error);

        this.logger.error(
          { userId: event.userId, errorCode: code },
          'Email verification delivery failed',
        );
        this.notifyFailure(event.userId, code, 'EMAIL_VERIFICATION');
      });
  }

  @OnEvent('auth.password_reset')
  handlePasswordReset(event: PasswordResetEvent): void {
    void this.mail
      .sendPasswordResetEmail(event.email, event.token)
      .catch((error: unknown) => {
        const code = safeSmtpErrorCode(error);

        this.logger.error(
          { userId: event.userId, errorCode: code },
          'Password reset email delivery failed',
        );
        this.notifyFailure(event.userId, code, 'PASSWORD_RESET');
      });
  }

  @OnEvent('auth.internal_account_invitation')
  handleInternalAccountInvitation(event: InternalAccountInvitationEvent): void {
    void this.mail
      .sendInternalAccountInvitationEmail(event.email, event.token)
      .catch((error: unknown) => {
        const code = safeSmtpErrorCode(error);

        this.logger.error(
          { userId: event.userId, errorCode: code },
          'Internal account invitation delivery failed',
        );
        this.notifyFailure(event.userId, code, 'INTERNAL_INVITATION');
      });
  }

  private notifyFailure(userId: number, errorCode: string, emailType: string): void {
    this.events.emit(ADMIN_NOTIFICATION_EVENT, {
      type: AdminNotificationType.EMAIL_DELIVERY_FAILED,
      severity: AdminNotificationSeverity.ERROR,
      title: 'Gửi email thất bại',
      message: `Không thể gửi email ${emailType}. Mã lỗi: ${errorCode}.`,
      refType: 'USER',
      refId: String(userId),
      actionUrl: `/admin/accounts/${userId}`,
      metadata: { emailType, errorCode },
    });
  }
}
