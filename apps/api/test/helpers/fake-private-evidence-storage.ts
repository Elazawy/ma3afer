import {
  assertSafeEvidenceKey,
  type PrivateEvidenceStorage,
  type StoredEvidenceObject,
} from '../../src/storage/private-evidence-storage';

export class FakePrivateEvidenceStorage implements PrivateEvidenceStorage {
  private readonly objects = new Map<string, StoredEvidenceObject>();

  putObject(params: {
    key: string;
    body: Buffer;
    mimeType: string;
  }): Promise<void> {
    const safeKey = assertSafeEvidenceKey(params.key);
    this.objects.set(safeKey, {
      body: Buffer.from(params.body),
      mimeType: params.mimeType,
    });
    return Promise.resolve();
  }

  getObject(key: string): Promise<StoredEvidenceObject | null> {
    const safeKey = assertSafeEvidenceKey(key);
    const existing = this.objects.get(safeKey);
    if (!existing) {
      return Promise.resolve(null);
    }
    return Promise.resolve({
      body: Buffer.from(existing.body),
      mimeType: existing.mimeType,
    });
  }

  deleteObject(key: string): Promise<void> {
    const safeKey = assertSafeEvidenceKey(key);
    this.objects.delete(safeKey);
    return Promise.resolve();
  }

  clear(): void {
    this.objects.clear();
  }

  keys(): string[] {
    return [...this.objects.keys()];
  }

  get size(): number {
    return this.objects.size;
  }
}
