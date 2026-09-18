/**
 * RecordingMetadata & RecordingProvider
 * 
 * Abstract contract for resolving signed playback URLs and thumbnails
 * for recorded classes in HYVORA EduERP.
 */
export interface RecordingMetadata {
  provider: string;
  providerRef: string;
  durationSeconds?: number;
  playbackUrl?: string;
  thumbnailUrl?: string;
  status: 'processing' | 'ready' | 'failed';
}

export interface RecordingProvider {
  readonly name: string;

  getRecording(providerRef: string): Promise<RecordingMetadata | null>;
  getRecordingStatus(
    providerRef: string,
  ): Promise<'processing' | 'ready' | 'failed'>;
  getPlaybackUrl(providerRef: string): Promise<string | null>;
  getThumbnail(providerRef: string): Promise<string | null>;
  deleteRecording(providerRef: string): Promise<boolean>;
}

export const RECORDING_PROVIDER = 'RECORDING_PROVIDER';
