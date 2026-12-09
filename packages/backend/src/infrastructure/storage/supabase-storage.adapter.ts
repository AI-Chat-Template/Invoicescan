import { randomUUID } from 'node:crypto';
import type { StoragePort, StoredFile } from '../../application/ports/storage.port';

export class SupabaseStorageAdapter implements StoragePort {
  private readonly base: string;

  constructor(projectUrl: string, private readonly serviceKey: string, private readonly bucket: string) {
    const url = new URL('/storage/v1', projectUrl);
    if (url.protocol !== 'https:') throw new Error('SUPABASE_URL must use HTTPS');
    this.base = url.href;
  }

  async save(buffer: Buffer, mimeType: string): Promise<StoredFile> {
    const key = randomUUID();
    await this.request('/object/' + this.path(key), {
      method: 'POST',
      headers: { 'Content-Type': mimeType },
      body: new Uint8Array(buffer),
    });
    return { key, mimeType, sizeBytes: buffer.length };
  }

  async get(key: string): Promise<Buffer> {
    const response = await this.request('/object/authenticated/' + this.path(key));
    return Buffer.from(await response.arrayBuffer());
  }

  async delete(key: string): Promise<void> {
    this.path(key);
    await this.request('/object/' + encodeURIComponent(this.bucket), {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [key] }),
    });
  }

  async getSignedUrl(key: string, expiresInSeconds = 300): Promise<string> {
    const response = await this.request('/object/sign/' + this.path(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    });
    const { signedURL } = (await response.json()) as { signedURL?: string };
    if (!signedURL?.startsWith('/object/sign/')) throw new Error('Invalid signed storage URL');
    return this.base + signedURL;
  }

  private path(key: string): string {
    if (!/^[a-z0-9_-]+(?:\.[a-z0-9]+)?$/i.test(key)) throw new Error('Invalid storage key');
    return encodeURIComponent(this.bucket) + '/' + encodeURIComponent(key);
  }

  private async request(path: string, options: RequestInit = {}): Promise<Response> {
    const headers = new Headers(options.headers);
    headers.set('apikey', this.serviceKey);
    headers.set('Authorization', 'Bearer ' + this.serviceKey);
    const response = await fetch(this.base + path, {
      ...options,
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error('Invoice storage request failed (HTTP ' + response.status + ')');
    return response;
  }
}
