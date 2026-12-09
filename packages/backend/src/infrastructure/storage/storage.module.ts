import { Module } from '@nestjs/common';
import { LocalStorageAdapter, STORAGE_TOKEN } from './local-storage.adapter';
import { SupabaseStorageAdapter } from './supabase-storage.adapter';

/**
 * StorageModule
 *
 * Registers private object storage for hosted uploads and local disk for development.
 * Any module that imports StorageModule can then inject the adapter using:
 *
 *   @Inject(STORAGE_TOKEN) private readonly storage: StoragePort
 *
 */
@Module({
  providers: [
    {
      provide: STORAGE_TOKEN,
      useFactory: () => {
        const url = process.env.SUPABASE_URL?.trim();
        const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
        const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim();

        if (url && key && bucket) return new SupabaseStorageAdapter(url, key, bucket);
        if (url || key || bucket || process.env.VERCEL === '1') {
          throw new Error('Invoice storage requires SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_STORAGE_BUCKET.');
        }
        return new LocalStorageAdapter();
      },
    },
  ],
  exports: [STORAGE_TOKEN],
})
export class StorageModule {}
