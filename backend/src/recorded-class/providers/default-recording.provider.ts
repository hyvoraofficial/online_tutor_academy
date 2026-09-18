import { Injectable, Logger } from '@nestjs/common';
import {
  RecordingProvider,
  RecordingMetadata,
} from './recording-provider.interface';
import { StorageService } from '../../media/storage.service';

/**
 * DefaultRecordingProvider
 * 
 * Manages playback URLs, thumbnails, and lifecycle for manually uploaded
 * video files stored in HYVORA Supabase private storage (`study-materials`).
 * 
 * Note: Videos are uploaded manually by teachers/admins (originating from Google Meet,
 * MS Teams, Zoom, OBS, physical recordings, etc.). HYVORA does NOT perform automatic
 * platform recording scraping.
 */
@Injectable()
export class DefaultRecordingProvider implements RecordingProvider {
  readonly name = 'supabase_storage';
  private readonly logger = new Logger(DefaultRecordingProvider.name);

  constructor(private readonly storageService: StorageService) {}

  async getRecording(providerRef: string): Promise<RecordingMetadata | null> {
    const playbackUrl = await this.getPlaybackUrl(providerRef);
    if (!playbackUrl) return null;

    return {
      provider: this.name,
      providerRef,
      playbackUrl,
      status: 'ready',
    };
  }

  async getRecordingStatus(
    _providerRef: string,
  ): Promise<'processing' | 'ready' | 'failed'> {
    return 'ready';
  }

  async getPlaybackUrl(providerRef: string): Promise<string | null> {
    if (!providerRef) return null;

    // If already a full HTTP(S) URL (e.g. YouTube, Vimeo, direct CDN)
    if (
      providerRef.startsWith('http://') ||
      providerRef.startsWith('https://')
    ) {
      return providerRef;
    }

    // Otherwise generate pre-signed URL from storage bucket
    try {
      return await this.storageService.createSignedUrl(
        'study-materials',
        providerRef,
        7200, // 2 hours
      );
    } catch (err: any) {
      this.logger.warn(`Failed to resolve playback URL for ${providerRef}: ${err.message}`);
      return null;
    }
  }

  async getThumbnail(providerRef: string): Promise<string | null> {
    if (!providerRef) return null;
    if (
      providerRef.startsWith('http://') ||
      providerRef.startsWith('https://')
    ) {
      return providerRef;
    }
    try {
      return await this.storageService.createSignedUrl(
        'study-materials',
        providerRef,
        7200,
      );
    } catch {
      return null;
    }
  }

  async deleteRecording(providerRef: string): Promise<boolean> {
    if (!providerRef || providerRef.startsWith('http')) return true;
    return await this.storageService.deleteFile('study-materials', providerRef);
  }
}
