import { Injectable } from '@nestjs/common';
import type { EgyptianPhone } from '@ma3afer/shared';

@Injectable()
export class WhatsAppClient {
  async sendCode(phone: EgyptianPhone, code: string): Promise<void> {
    const sender = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
    const name = process.env.WHATSAPP_AUTH_TEMPLATE?.trim();
    if (!sender || !/^\d+$/.test(sender) || !token || !name) {
      throw new Error('Missing WhatsApp authentication configuration');
    }

    const parameters = [{ type: 'text', text: code }];
    const response = await fetch(
      `https://graph.facebook.com/v25.0/${sender}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(7000),
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: phone.slice(1),
          type: 'template',
          template: {
            name,
            language: { code: 'ar' },
            components: [
              { type: 'body', parameters },
              { type: 'button', sub_type: 'url', index: '0', parameters },
            ],
          },
        }),
      },
    );
    if (!response.ok) throw new Error('WhatsApp rejected the message');
    const result = (await response.json()) as { messages?: { id: string }[] };
    if (!result.messages?.[0]?.id)
      throw new Error('Missing WhatsApp message ID');
  }
}
