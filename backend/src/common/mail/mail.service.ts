import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Transporter } from 'nodemailer';
import {
  createSmtpTransport,
  readSmtpSettings,
  SmtpSettings,
} from './smtp-settings';

@Injectable()
export class MailService {
  private readonly settings: SmtpSettings | null;
  private readonly missingSettings: string[];
  private readonly transporter: Transporter | null;
  private readonly disabledCode: string | null;
  private readonly frontendUrl: string;

  constructor(config: ConfigService) {
    this.frontendUrl = config.get<string>('FRONTEND_URL', 'http://localhost:5173');
    const result = readSmtpSettings({
      SMTP_HOST: config.get<string>('SMTP_HOST'),
      SMTP_PORT: String(config.get<number>('SMTP_PORT', 587)),
      SMTP_USER: config.get<string>('SMTP_USER'),
      SMTP_PASSWORD: config.get<string>('SMTP_PASSWORD'),
      SMTP_FROM: config.get<string>('SMTP_FROM'),
    });

    this.settings = result.settings;
    this.missingSettings = result.missing;
    const isTestEnvironment = config.get<string>('NODE_ENV') === 'test';
    if (isTestEnvironment) {
      this.disabledCode = 'SMTP_DISABLED_IN_TEST';
    } else if (!this.settings) {
      this.disabledCode = 'SMTP_NOT_CONFIGURED';
    } else {
      this.disabledCode = null;
    }
    this.transporter = this.disabledCode
      ? null
      : createSmtpTransport(this.settings!);
  }

  async sendVerificationEmail(to: string, token: string): Promise<void> {
    const { transporter, settings } = this.requireTransport();
    const url = new URL('/verify-email', this.frontendUrl);
    url.hash = new URLSearchParams({ token }).toString();
    const intro = 'Cảm ơn bạn đã đăng ký tại For Her Fashion. Vui lòng xác thực địa chỉ email để hoàn tất đăng ký và chuyển đến trang đăng nhập.';
    const notice = 'Liên kết có hiệu lực trong 24 giờ và chỉ dùng được một lần. Vui lòng không chia sẻ liên kết này với người khác.';
    const fallback = 'Nếu bạn không đăng ký tài khoản, bạn có thể bỏ qua email này.';
    await transporter.sendMail({
      from: { name: 'For Her Fashion', address: settings.from },
      to,
      subject: 'Xác thực tài khoản - For Her Fashion',
      text: ['Xin chào bạn,', intro, 'Xác thực tài khoản', url.href, notice, fallback, 'For Her Fashion'].join('\n\n'),
      html: [
        '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#292929;max-width:600px">',
        '<p>Xin chào bạn,</p>',
        `<p>${intro}</p>`,
        `<p style="margin:24px 0"><a href="${this.escapeHtml(url.href)}" style="display:inline-block;padding:12px 24px;background:#1a1a1a;color:#fff;border-radius:6px;text-decoration:none;font-weight:bold">Xác thực tài khoản</a></p>`,
        `<p style="font-size:14px;color:#555">${notice}</p>`,
        `<p>${fallback}</p>`,
        '<p>Trân trọng,<br><strong>For Her Fashion</strong></p></div>',
      ].join(''),
    });
  }

  async sendPasswordResetEmail(to: string, token: string): Promise<void> {
    const { transporter, settings } = this.requireTransport();
    const url = new URL('/reset-password', this.frontendUrl);
    url.hash = new URLSearchParams({ token }).toString();
    const intro = 'For Her đã nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.';
    const notice = 'Liên kết có hiệu lực trong 30 phút và chỉ dùng được một lần. Vui lòng không chia sẻ liên kết này với người khác.';
    const fallback = 'Nếu bạn không gửi yêu cầu này, hãy bỏ qua email. Mật khẩu của bạn sẽ không thay đổi.';

    await transporter.sendMail({
      from: { name: 'For Her', address: settings.from },
      to,
      subject: 'Đặt lại mật khẩu - For Her',
      text: ['Xin chào bạn,', intro, 'Đặt lại mật khẩu', url.href, notice, fallback, 'For Her'].join('\n\n'),
      html: [
        '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#292929;max-width:600px">',
        '<p>Xin chào bạn,</p>',
        `<p>${intro}</p>`,
        `<p style="margin:24px 0"><a href="${this.escapeHtml(url.href)}" style="display:inline-block;padding:13px 26px;background:#171717;color:#fff;border-radius:0 16px 0 16px;text-decoration:none;font-weight:bold">Đặt lại mật khẩu</a></p>`,
        `<p style="font-size:14px;color:#555">${notice}</p>`,
        `<p>${fallback}</p>`,
        '<p>Trân trọng,<br><strong>For Her</strong></p></div>',
      ].join(''),
    });
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  async sendInternalAccountInvitationEmail(to: string, token: string): Promise<void> {
    const { transporter, settings } = this.requireTransport();
    const setupUrl = new URL('/set-password', this.frontendUrl);
    setupUrl.hash = `token=${encodeURIComponent(token)}`;
    const link = setupUrl.toString();
    const escapedLink = this.escapeHtml(link);

    await transporter.sendMail({
      from: { name: 'For Her', address: settings.from },
      to,
      subject: 'Kích hoạt & Thiết lập mật khẩu tài khoản nhân viên | For Her',
      text: [
        'Xin chào,',
        '',
        'Chào mừng bạn gia nhập đội ngũ For Her!',
        'Tài khoản nhân viên của bạn trên hệ thống đã được khởi tạo thành công. Vui lòng truy cập đường dẫn dưới đây để thiết lập mật khẩu và hoàn tất kích hoạt tài khoản:',
        link,
        '',
        'Lưu ý bảo mật: Đường dẫn này chỉ có hiệu lực một lần trong vòng 24 giờ kể từ thời điểm nhận email. Nếu bạn không yêu cầu hoặc không mong đợi email này, vui lòng bỏ qua.',
        '',
        'Trân trọng,',
        'For Her',
      ].join('\n'),
      html: [
        '<div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px;">',
        '<p>Xin chào,</p>',
        '<p>Chào mừng bạn gia nhập đội ngũ <strong>For Her</strong>!</p>',
        '<p>Tài khoản nhân viên của bạn trên hệ thống đã được khởi tạo thành công. Vui lòng nhấn vào nút bên dưới để thiết lập mật khẩu và hoàn tất kích hoạt tài khoản:</p>',
        `<p style="margin: 24px 0;"><a href="${escapedLink}" style="background-color: #1a1a1a; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Thiết lập mật khẩu</a></p>`,
        '<p style="font-size: 13px; color: #666;"><em>Lưu ý bảo mật: Đường dẫn này chỉ sử dụng được một lần và có hiệu lực trong vòng <strong>24 giờ</strong>. Nếu bạn không mong đợi email này, vui lòng bỏ qua.</em></p>',
        '<p>Trân trọng,<br><strong>For Her</strong></p>',
        '</div>',
      ].join(''),
    });
  }

  private requireTransport(): {
    transporter: Transporter;
    settings: SmtpSettings;
  } {
    if (this.transporter && this.settings) {
      return { transporter: this.transporter, settings: this.settings };
    }

    const error = new Error(
      this.disabledCode === 'SMTP_NOT_CONFIGURED'
        ? `SMTP is not configured; missing ${this.missingSettings.join(', ')}.`
        : 'SMTP sending is disabled in tests.',
    );
    Object.assign(error, { code: this.disabledCode ?? 'SMTP_DISABLED' });
    throw error;
  }
}
