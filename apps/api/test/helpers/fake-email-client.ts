import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import type {
  EmailClient,
  EmailMessage,
} from '../../src/notifications/email.client';
import { NotificationEmails } from '../../src/notifications/notification-emails';

export class FakeEmailClient implements EmailClient {
  readonly send = jest.fn<Promise<string>, [EmailMessage]>();

  readonly status = jest.fn<
    Promise<'pending' | 'failed' | 'complete'>,
    [string]
  >();

  reset() {
    this.status.mockReset().mockResolvedValue('complete');
    this.send.mockReset().mockResolvedValue('provider-id');
  }

  async expectNoConfirmation(app: INestApplication<App>, cookie: string) {
    await request(app.getHttpServer())
      .get('/student/notifications')
      .set('Cookie', cookie)
      .expect(200, []);
    await app.get(NotificationEmails).run(new Date());
    expect(this.send).not.toHaveBeenCalled();
  }
}
