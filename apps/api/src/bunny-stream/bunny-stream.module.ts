import { Module } from '@nestjs/common';
import {
  BUNNY_STREAM_CLIENT,
  HttpBunnyStreamClient,
} from './bunny-stream.client';
import {
  BUNNY_STREAM_CONFIG,
  resolveBunnyStreamConfig,
  type BunnyStreamConfig,
} from './bunny-stream.config';

@Module({
  providers: [
    {
      provide: BUNNY_STREAM_CONFIG,
      useFactory: (): BunnyStreamConfig => resolveBunnyStreamConfig(),
    },
    {
      provide: BUNNY_STREAM_CLIENT,
      useClass: HttpBunnyStreamClient,
    },
  ],
  exports: [BUNNY_STREAM_CONFIG, BUNNY_STREAM_CLIENT],
})
export class BunnyStreamModule {}
