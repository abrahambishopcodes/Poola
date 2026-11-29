import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly transporter?: Transporter;

  constructor(private readonly config: ConfigService) {
    const smtpUrl = config.get<string>('SMTP_URL');
    if (smtpUrl) this.transporter = nodemailer.createTransport(smtpUrl);
  }

  async sendOtp(to: string, code: string, expiresInMinutes = 5) {
    if (!this.transporter) {
      throw new ServiceUnavailableException('Email delivery is not configured');
    }

    await this.transporter.sendMail({
      from: this.config.getOrThrow<string>('MAIL_FROM'),
      to,
      subject: 'Your Poola verification code',
      text: `Your Poola verification code is ${code}. It expires in ${expiresInMinutes} minutes.`,
    });
  }
}
