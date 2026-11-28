import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DeviceInfo } from '../../common/schemas/device.schema.js';

@Injectable()
export class OtpDeliveryService {
  private readonly logger = new Logger(OtpDeliveryService.name);

  constructor(private readonly config: ConfigService) {}

  async deliver(
    phone: string,
    code: string,
    requestedChannel: 'WHATSAPP' | 'SMS',
    device?: DeviceInfo,
  ) {
    if (requestedChannel === 'SMS') {
      await this.sendSms(phone, code, device);
      return 'SMS' as const;
    }

    if (this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID')) {
      try {
        await this.sendWhatsApp(phone, code);
        return 'WHATSAPP' as const;
      } catch (error) {
        this.logger.warn(
          `WhatsApp OTP delivery failed; trying SMS (${this.errorLabel(error)})`,
        );
      }
    }

    await this.sendSms(phone, code, device);
    return 'SMS' as const;
  }

  private async sendWhatsApp(phone: string, code: string) {
    const phoneNumberId = this.config.getOrThrow<string>(
      'WHATSAPP_PHONE_NUMBER_ID',
    );
    const accessToken = this.config.getOrThrow<string>('WHATSAPP_ACCESS_TOKEN');
    const version = this.config.getOrThrow<string>(
      'WHATSAPP_GRAPH_API_VERSION',
    );
    const template = this.config.getOrThrow<string>('WHATSAPP_TEMPLATE_NAME');
    const language = this.config.getOrThrow<string>(
      'WHATSAPP_TEMPLATE_LANGUAGE',
    );
    const response = await fetch(
      `https://graph.facebook.com/${version}/${phoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(10_000),
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: phone.slice(1),
          type: 'template',
          template: {
            name: template,
            language: { code: language },
            components: [
              { type: 'body', parameters: [{ type: 'text', text: code }] },
            ],
          },
        }),
      },
    );
    if (!response.ok)
      throw new Error(`WhatsApp provider returned ${response.status}`);
  }

  private async sendSms(phone: string, code: string, device?: DeviceInfo) {
    const apiKey = this.config.get<string>('TERMII_API_KEY');
    const senderId = this.config.get<string>('TERMII_SENDER_ID');
    const baseUrl = this.config
      .getOrThrow<string>('TERMII_BASE_URL')
      .replace(/\/$/, '');
    if (!apiKey || !senderId) {
      throw new ServiceUnavailableException({
        code: 'AUTH_OTP_DELIVERY_UNAVAILABLE',
        message: 'OTP delivery is temporarily unavailable',
      });
    }

    const retrieverSuffix = device?.smsRetrieverHash
      ? `\n${device.smsRetrieverHash}`
      : '';
    const retrieverPrefix = device?.smsRetrieverHash ? '<#> ' : '';
    const response = await fetch(`${baseUrl}/api/sms/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        to: phone.slice(1),
        from: senderId,
        sms: `${retrieverPrefix}Your Poola verification code is ${code}. It expires in 5 minutes.${retrieverSuffix}`,
        type: 'plain',
        channel: 'dnd',
        api_key: apiKey,
      }),
    });
    if (!response.ok)
      throw new ServiceUnavailableException({
        code: 'AUTH_OTP_DELIVERY_UNAVAILABLE',
        message: 'OTP delivery is temporarily unavailable',
      });
  }

  private errorLabel(error: unknown) {
    return error instanceof Error ? error.name : 'unknown provider error';
  }
}
