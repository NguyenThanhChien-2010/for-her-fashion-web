import { ConfigService } from '@nestjs/config';
import { MailService } from '../../../../src/common/mail/mail.service';
import { createSmtpTransport } from '../../../../src/common/mail/smtp-settings';

jest.mock('../../../../src/common/mail/smtp-settings', () => ({
  ...jest.requireActual('../../../../src/common/mail/smtp-settings'),
  createSmtpTransport: jest.fn(),
}));

it('renders a verification button and a plain-text link to the configured storefront', async () => {
  const sendMail = jest.fn().mockResolvedValue({});
  (createSmtpTransport as jest.Mock).mockReturnValue({ sendMail });
  const service = new MailService(new ConfigService({
    NODE_ENV: 'development',
    FRONTEND_URL: 'https://shop.example/',
    SMTP_PASSWORD: 'mock',
  }));
  const token = 'ab'.repeat(32);
  await service.sendVerificationEmail('customer@example.com', token);
  const { html, text } = sendMail.mock.calls[0][0];
  const link = 'https://shop.example/verify-email#token=' + token;
  expect(html).toContain(`href="${link}"`);
  expect(html).toContain('>Xác thực tài khoản</a>');
  expect(html.replace(/<[^>]+>/g, '')).not.toContain(token);
  expect(text).toContain(link);
});

it('links the reset button to the storefront without displaying a raw code', async () => {
  const sendMail = jest.fn().mockResolvedValue({});
  (createSmtpTransport as jest.Mock).mockReturnValue({ sendMail });
  const service = new MailService(new ConfigService({
    NODE_ENV: 'development', FRONTEND_URL: 'https://shop.example/', SMTP_PASSWORD: 'mock',
  }));
  const token = 'cd'.repeat(32);
  await service.sendPasswordResetEmail('customer@example.com', token);
  const { html, text } = sendMail.mock.calls[0][0];
  const link = 'https://shop.example/reset-password#token=' + token;
  expect(html).toContain(`href="${link}"`);
  expect(html).toContain('>Đặt lại mật khẩu</a>');
  expect(html.replace(/<[^>]+>/g, '')).not.toContain(token);
  expect(text).toContain(link);
});
