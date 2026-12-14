import { Module } from '@nestjs/common';
import {
  BUNNY_STORAGE_CLIENT,
  HttpBunnyStorageClient,
} from './bunny-storage.client';
import {
  BUNNY_STORAGE_CONFIG,
  resolveBunnyStorageConfig,
  type BunnyStorageConfig,
} from './bunny-storage.config';

@Module({
  providers: [
    {
      provide: BUNNY_STORAGE_CONFIG,
      useFactory: (): BunnyStorageConfig => resolveBunnyStorageConfig(),
    },
    {
      provide: BUNNY_STORAGE_CLIENT,
      useClass: HttpBunnyStorageClient,
    },
  ],
  exports: [BUNNY_STORAGE_CONFIG, BUNNY_STORAGE_CLIENT],
})
export class BunnyStorageModule {}
