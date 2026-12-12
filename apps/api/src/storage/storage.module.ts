import { Module } from '@nestjs/common';
import {
  BunnyPrivateEvidenceStorage,
  LocalDiskPrivateEvidenceStorage,
  PRIVATE_EVIDENCE_STORAGE,
  UnconfiguredPrivateEvidenceStorage,
  type PrivateEvidenceStorage,
} from './private-evidence-storage';
import {
  STORAGE_CONFIG,
  resolveStorageConfig,
  type StorageConfig,
} from './storage.config';

@Module({
  providers: [
    {
      provide: STORAGE_CONFIG,
      useFactory: (): StorageConfig => resolveStorageConfig(),
    },
    {
      provide: PRIVATE_EVIDENCE_STORAGE,
      inject: [STORAGE_CONFIG],
      useFactory: (config: StorageConfig): PrivateEvidenceStorage => {
        if (config.bunnyStorageZone && config.bunnyStorageAccessKey) {
          return new BunnyPrivateEvidenceStorage(
            config.bunnyStorageHost,
            config.bunnyStorageZone,
            config.bunnyStorageAccessKey,
          );
        }
        if (config.isProduction) {
          return new UnconfiguredPrivateEvidenceStorage();
        }
        return new LocalDiskPrivateEvidenceStorage(config.localEvidenceDir);
      },
    },
  ],
  exports: [STORAGE_CONFIG, PRIVATE_EVIDENCE_STORAGE],
})
export class StorageModule {}
