import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private supabaseClient: SupabaseClient | null = null;
  private supabaseBaseUrl: string | null = null;
  private readonly verifiedBuckets = new Set<string>();
  private readonly localRoot = path.resolve(
    process.env.LOCAL_STORAGE_ROOT || path.join(process.cwd(), 'storage_local'),
  );
  private readonly localSigningKey =
    process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

  constructor() {
    this.initSupabaseClient();
    if (this.isLocalFallbackAllowed()) {
      fs.mkdirSync(this.localRoot, { recursive: true });
      this.logger.log(`Local persistent storage fallback active at: ${this.localRoot} (non-production mode)`);
    }
  }

  public isLocalFallbackAllowed(): boolean {
    return !this.supabaseClient && process.env.APP_MODE !== 'production';
  }

  public isLocalMode(): boolean {
    return this.isLocalFallbackAllowed();
  }

  private resolveLocalPath(bucket: string, storagePath: string): string {
    const cleanPath = this.sanitizeStoragePath(bucket, storagePath);
    const full = path.resolve(this.localRoot, bucket, cleanPath);
    if (!full.startsWith(this.localRoot + path.sep)) {
      throw new Error('Path traversal blocked on local storage.');
    }
    return full;
  }

  public signLocalToken(bucket: string, storagePath: string, expiresAtMs: number): string {
    const payload = `${bucket}|${this.sanitizeStoragePath(bucket, storagePath)}|${expiresAtMs}`;
    return crypto.createHmac('sha256', this.localSigningKey).update(payload).digest('hex');
  }

  public verifyLocalToken(bucket: string, storagePath: string, expiresAtMs: number, token: string): boolean {
    if (!Number.isFinite(expiresAtMs) || Date.now() > expiresAtMs) return false;
    const expected = this.signLocalToken(bucket, storagePath, expiresAtMs);
    if (expected.length !== (token || '').length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token));
  }

  public readLocalFile(bucket: string, storagePath: string): Buffer | null {
    const full = this.resolveLocalPath(bucket, storagePath);
    if (!fs.existsSync(full)) return null;
    return fs.readFileSync(full);
  }

  private initSupabaseClient() {
    const supabaseUrl =
      process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      this.logger.warn(
        'Supabase Storage is not configured: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables are required for storage operations.',
      );
      return;
    }

    try {
      new URL(supabaseUrl);
      this.supabaseBaseUrl = supabaseUrl.replace(/\/+$/, '');
      this.supabaseClient = createClient(this.supabaseBaseUrl, supabaseKey, {
        auth: { persistSession: false },
      });
      this.logger.log(
        `Supabase Storage client initialized for URL: ${this.supabaseBaseUrl}`,
      );
    } catch (err: any) {
      this.supabaseClient = null;
      this.supabaseBaseUrl = null;
      this.logger.error(
        `Failed to initialize Supabase Storage client: ${err.message}`,
      );
    }
  }

  private sanitizeStoragePath(bucket: string, storagePath: string): string {
    if (!storagePath || typeof storagePath !== 'string') {
      throw new Error('Invalid storage path.');
    }
    if (storagePath.includes('\0') || storagePath.includes('\\')) {
      throw new Error('Invalid characters in storage path.');
    }
    let cleanPath = storagePath.replace(/^\/+/, '');
    if (cleanPath.startsWith(`${bucket}/`)) {
      cleanPath = cleanPath.substring(bucket.length + 1);
    }
    const segments = cleanPath.split('/');
    if (segments.some((s) => s === '..' || s === '.' || s === '')) {
      throw new Error('Path traversal or empty segments are not permitted in storage path.');
    }
    return cleanPath;
  }

  private requireClient(): SupabaseClient {
    if (!this.supabaseClient) {
      throw new InternalServerErrorException(
        'File storage service is not configured. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
      );
    }
    return this.supabaseClient;
  }

  public getClient(): SupabaseClient | null {
    return this.supabaseClient;
  }

  public getBaseUrl(): string | null {
    return this.supabaseBaseUrl;
  }

  /**
   * Ensure bucket exists and cache verified bucket names in memory
   */
  async ensureBucket(
    bucketName: string = 'study-materials',
    isPublic: boolean = false,
  ): Promise<void> {
    if (!this.supabaseClient || this.verifiedBuckets.has(bucketName)) return;
    try {
      const { data: buckets } = await this.supabaseClient.storage.listBuckets();
      const exists = buckets?.some((b) => b.name === bucketName);
      if (!exists) {
        await this.supabaseClient.storage.createBucket(bucketName, {
          public: isPublic,
          fileSizeLimit: 52428800, // 50MB
        });
        this.logger.log(
          `Created Supabase storage bucket "${bucketName}" (public: ${isPublic})`,
        );
      }
      this.verifiedBuckets.add(bucketName);
    } catch (err: any) {
      this.logger.warn(
        `ensureBucket check for "${bucketName}": ${err.message}`,
      );
    }
  }

  /**
   * Upload binary buffer to private Supabase Storage bucket
   */
  async uploadFile(
    bucket: string,
    storagePath: string,
    fileBuffer: Buffer,
    contentType: string,
  ): Promise<{ path: string; fullPath: string }> {
    const cleanPath = this.sanitizeStoragePath(bucket, storagePath);

    if (this.isLocalFallbackAllowed()) {
      const full = this.resolveLocalPath(bucket, cleanPath);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, fileBuffer);
      return { path: cleanPath, fullPath: `${bucket}/${cleanPath}` };
    }

    const client = this.requireClient();
    await this.ensureBucket(bucket, false);

    const { data, error } = await client.storage
      .from(bucket)
      .upload(cleanPath, fileBuffer, {
        contentType,
        upsert: false,
      });

    if (error) {
      this.logger.error(
        `Supabase upload error for path "${cleanPath}": ${error.message}`,
      );
      throw new Error(`Storage Upload Failed: ${error.message}`);
    }

    return {
      path: data.path,
      fullPath: data.fullPath || `${bucket}/${data.path}`,
    };
  }

  /**
   * Generate pre-signed upload URL for direct client-to-storage uploads
   */
  async createSignedUploadUrl(
    bucket: string,
    storagePath: string,
  ): Promise<{ signedUrl: string; path: string; token?: string } | null> {
    const client = this.requireClient();
    const cleanPath = this.sanitizeStoragePath(bucket, storagePath);

    await this.ensureBucket(bucket, false);

    try {
      const { data, error } = await client.storage
        .from(bucket)
        .createSignedUploadUrl(cleanPath);

      if (!error && data?.signedUrl) {
        return {
          signedUrl: data.signedUrl,
          path: cleanPath,
          token: (data as any).token,
        };
      }
      if (error) {
        this.logger.warn(
          `createSignedUploadUrl failed for "${cleanPath}": ${error.message}`,
        );
      }
    } catch (err: any) {
      this.logger.warn(
        `createSignedUploadUrl exception for "${cleanPath}": ${err.message}`,
      );
    }

    return null;
  }

  /**
   * Generate secure pre-signed transient download URL valid for specified seconds.
   * Never falls back to a public URL for private assets.
   */
  async createSignedUrl(
    bucket: string,
    storagePath: string,
    expiresInSeconds: number = 3600,
  ): Promise<string | null> {
    const cleanPath = this.sanitizeStoragePath(bucket, storagePath);

    if (this.isLocalFallbackAllowed()) {
      const full = this.resolveLocalPath(bucket, cleanPath);
      if (!fs.existsSync(full)) return null;
      const exp = Date.now() + expiresInSeconds * 1000;
      const tok = this.signLocalToken(bucket, cleanPath, exp);
      const base = (process.env.API_PUBLIC_URL || `http://127.0.0.1:${process.env.PORT || 3002}`).replace(/\/+$/, '');
      return `${base}/api/v1/media/local-file?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(cleanPath)}&exp=${exp}&sig=${tok}`;
    }

    if (!this.supabaseClient) {
      return null;
    }

    try {
      const { data, error } = await this.supabaseClient.storage
        .from(bucket)
        .createSignedUrl(cleanPath, expiresInSeconds);

      if (!error && data?.signedUrl) {
        return data.signedUrl;
      }
      if (error) {
        this.logger.warn(
          `createSignedUrl failed for "${cleanPath}": ${error.message}`,
        );
      }
    } catch (err: any) {
      this.logger.warn(
        `createSignedUrl exception for "${cleanPath}": ${err.message}`,
      );
    }

    return null;
  }

  /**
   * Delete object from Supabase Storage
   */
  async deleteFile(bucket: string, storagePath: string): Promise<boolean> {
    const cleanPath = this.sanitizeStoragePath(bucket, storagePath);
    if (this.isLocalFallbackAllowed()) {
      const full = this.resolveLocalPath(bucket, cleanPath);
      if (fs.existsSync(full)) fs.unlinkSync(full);
      return true;
    }
    if (!this.supabaseClient) return false;

    try {
      const { error } = await this.supabaseClient.storage
        .from(bucket)
        .remove([cleanPath]);

      if (error) {
        this.logger.warn(
          `Failed to delete storage object "${cleanPath}": ${error.message}`,
        );
        return false;
      }
      return true;
    } catch (err: any) {
      this.logger.error(
        `deleteFile exception for "${cleanPath}": ${err.message}`,
      );
      return false;
    }
  }
}
