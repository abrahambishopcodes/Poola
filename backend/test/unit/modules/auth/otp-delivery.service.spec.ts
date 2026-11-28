import { ConfigService } from '@nestjs/config';
import { OtpDeliveryService } from '../../../../src/modules/auth/otp-delivery.service.js';

describe('OtpDeliveryService', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('falls back to Termii DND SMS when WhatsApp delivery fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 400 })
      .mockResolvedValueOnce({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);
    const config = new ConfigService({
      WHATSAPP_PHONE_NUMBER_ID: 'phone-id',
      WHATSAPP_ACCESS_TOKEN: 'secret-token',
      WHATSAPP_GRAPH_API_VERSION: 'v27.0',
      WHATSAPP_TEMPLATE_NAME: 'poola_login_otp',
      WHATSAPP_TEMPLATE_LANGUAGE: 'en',
      TERMII_API_KEY: 'termii-key',
      TERMII_SENDER_ID: 'Poola',
      TERMII_BASE_URL: 'https://api.ng.termii.com',
    });
    const service = new OtpDeliveryService(config);

    await expect(
      service.deliver('+2348012345678', '123456', 'WHATSAPP', {
        smsRetrieverHash: 'ABC12345678',
      }),
    ).resolves.toBe('SMS');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(
      'https://api.ng.termii.com/api/sms/send',
    );
    const smsRequest = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
    expect(smsRequest).toMatchObject({
      to: '2348012345678',
      channel: 'dnd',
      type: 'plain',
    });
    expect(smsRequest.sms).toContain('<#>');
    expect(smsRequest.sms).toMatch(/ABC12345678$/);
  });
});
