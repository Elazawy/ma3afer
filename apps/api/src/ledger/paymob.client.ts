import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { TOP_UP_METHODS, type StartTopUp } from '@ma3afer/shared';
import { z } from 'zod';
import { AUTH_CONFIG, type AuthConfig } from '../auth/auth.config';

const intention = z.object({
  intention_order_id: z.int().positive(),
  special_reference: z.string().nullish(),
  client_secret: z.string().min(1),
});

function sandboxSettings(method: StartTopUp['method']) {
  const secret = process.env.PAYMOB_SECRET_KEY?.trim();
  const publicKey = process.env.PAYMOB_PUBLIC_KEY?.trim();
  const integrationId = Number(process.env[`PAYMOB_${method}_INTEGRATION_ID`]);
  if (
    !secret ||
    !/^(egy_)?sk_test_.+/.test(secret) ||
    !publicKey ||
    !/^(egy_)?pk_test_.+/.test(publicKey) ||
    !process.env.PAYMOB_HMAC_SECRET?.trim() ||
    !Number.isSafeInteger(integrationId) ||
    integrationId <= 0
  ) {
    return null;
  }
  return { secret, publicKey, integrationId };
}

export function availableTopUpMethods() {
  return TOP_UP_METHODS.filter(sandboxSettings);
}

@Injectable()
export class PaymobClient {
  constructor(@Inject(AUTH_CONFIG) private readonly config: AuthConfig) {}

  async checkout(
    input: StartTopUp & {
      id: string;
      phone: string;
      email: string | null;
      name: string | null;
    },
  ) {
    const settings = sandboxSettings(input.method);
    if (!settings) throw new ServiceUnavailableException();
    const { secret, publicKey, integrationId } = settings;
    const [first, ...last] = input.name?.trim().split(/\s+/) ?? [];
    const expiration = input.method === 'KIOSK' ? 72 * 3600 : 3600;
    try {
      const response = await fetch('https://accept.paymob.com/v1/intention/', {
        method: 'POST',
        signal: AbortSignal.timeout(7000),
        redirect: 'error',
        headers: {
          Authorization: 'Token ' + secret,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: input.amountPiasters,
          currency: 'EGP',
          payment_methods: [integrationId],
          special_reference: input.id,
          expiration,
          notification_url: this.config.apiPublicUrl + '/webhooks/paymob',
          redirection_url: this.config.webBaseUrl + '/student',
          billing_data: {
            first_name: first || 'NA',
            last_name: last.join(' ') || 'NA',
            phone_number: input.phone,
            email: input.email,
            country: 'EGY',
            city: 'NA',
            street: 'NA',
            building: 'NA',
            floor: 'NA',
            apartment: 'NA',
          },
        }),
      });
      if (!response.ok) throw new Error('Paymob rejected checkout');
      const data = intention.parse(await response.json());
      if (data.special_reference != null && data.special_reference !== input.id)
        throw new Error('Mismatched Paymob reference');
      const url = new URL('https://accept.paymob.com/unifiedcheckout/');
      url.searchParams.set('publicKey', publicKey);
      url.searchParams.set('clientSecret', data.client_secret);
      return {
        paymobOrderId: String(data.intention_order_id),
        integrationId,
        checkoutUrl: url.href,
        expiration,
      };
    } catch {
      throw new ServiceUnavailableException();
    }
  }
}
