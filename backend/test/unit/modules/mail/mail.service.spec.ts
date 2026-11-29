import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService } from '../../../../src/modules/mail/mail.service.js';

describe('MailService', () => {
  it('fails clearly when SMTP delivery is not configured', async () => {
    const service = new MailService(new ConfigService({ MAIL_FROM: 'no-reply@poola.app' }));

    await expect(service.sendOtp('user@example.com', '123456')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
