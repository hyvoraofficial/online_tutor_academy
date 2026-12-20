'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { safeExternalUrl } from '@/config/api.config';
import {
  X,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  RotateCcw,
  FastForward,
  FileText,
  Download,
  ExternalLink,
  CheckCircle2,
  Clock,
  BookOpen,
  User,
} from 'lucide-react';
import { RecordedClass, recordedClassService } from '@/services/recorded-class.service';
import { useToast } from '@/providers/ToastProvider';

interface RecordedClassPlayerModalProps {
  recordedClass: RecordedClass | null;
  isOpen: boolean;
  onClose: () => void;
  isStudent?: boolean;
  onProgressUpdated?: () => void;
}

export const RecordedClassPlayerModal: React.FC<RecordedClassPlayerModalProps> = ({
  recordedClass,
  isOpen,
  onClose,
  isStudent = false,
  onProgressUpdated,
}) => {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [hasResumed, setHasResumed] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [activeTab, setActiveTab] = useState<'info' | 'resources'>('info');

  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastSyncedTimeRef = useRef<number>(0);
  const maxWatchedSecondsRef = useRef<number>(0);

  // Parse embed URLs for YouTube / Vimeo
  const getEmbedInfo = (url?: string | null) => {
    if (!url) return null;
    const ytMatch = url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/,
    );
    if (ytMatch) {
      return {
        type: 'youtube',
        embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&enablejsapi=1`,
      };
    }
    const vimeoMatch = url.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|)(\d+)(?:$|\/|\?)/);
    if (vimeoMatch) {
      return {
        type: 'vimeo',
        embedUrl: `https://player.vimeo.com/video/${vimeoMatch[3]}?autoplay=1`,
      };
    }
    return null;
  };

  const playbackSource = recordedClass?.playbackUrl || recordedClass?.videoUrl;
  const embedInfo = getEmbedInfo(playbackSource);

  // Sync watch progress to backend
  const syncProgress = useCallback(
    async (currentSecs: number, forceCompleted: boolean = false) => {
      if (!isStudent || !recordedClass?.id) return;
      const totalWatched = Math.max(maxWatchedSecondsRef.current, Math.floor(currentSecs));
      maxWatchedSecondsRef.current = totalWatched;

      try {
        await recordedClassService.updateProgress(recordedClass.id, {
          lastPositionSeconds: Math.floor(currentSecs),
          watchedSeconds: totalWatched,
          completed: forceCompleted,
        });
        lastSyncedTimeRef.current = currentSecs;
        if (onProgressUpdated) onProgressUpdated();
      } catch (err) {
        console.error('Failed to sync watch progress:', err);
      }
    },
    [isStudent, recordedClass?.id, onProgressUpdated],
  );

  // Initialize and auto-resume
  useEffect(() => {
    if (isOpen && recordedClass) {
      setHasResumed(false);
      setIsPlaying(false);
      const initialPos = recordedClass.studentProgress?.lastPositionSeconds || 0;
      setCurrentTime(initialPos);
      lastSyncedTimeRef.current = initialPos;
      maxWatchedSecondsRef.current = recordedClass.studentProgress?.watchedSeconds || initialPos;
      setIsCompleted(recordedClass.studentProgress?.completed || false);
    }
  }, [isOpen, recordedClass]);

  // Video time update handler
  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const cur = videoRef.current.currentTime;
    setCurrentTime(cur);

    if (cur > maxWatchedSecondsRef.current) {
      maxWatchedSecondsRef.current = cur;
    }

    // Auto-mark completed if reached 90%
    const totalDur = videoRef.current.duration || recordedClass?.durationSeconds || 1;
    if (cur / totalDur >= 0.9 && !isCompleted) {
      setIsCompleted(true);
      syncProgress(cur, true);
      toast('Lecture Completed', '🎉 Marked as completed!', 'success');
    }

    // Periodic sync every 15 seconds
    if (Math.abs(cur - lastSyncedTimeRef.current) >= 15) {
      syncProgress(cur);
    }
  };

  // Video loaded metadata
  const handleLoadedMetadata = () => {
    if (!videoRef.current) return;
    setDuration(videoRef.current.duration);

    // Auto-resume from saved position
    const resumePos = recordedClass?.studentProgress?.lastPositionSeconds || 0;
    if (resumePos > 0 && !hasResumed && resumePos < videoRef.current.duration - 5) {
      videoRef.current.currentTime = resumePos;
      setHasResumed(true);
      toast('Playback Resumed', `Resumed from ${formatTime(resumePos)}`, 'info');
    }
  };

  const handlePlayPause = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
      syncProgress(videoRef.current.currentTime);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const target = parseFloat(e.target.value);
    setCurrentTime(target);
    if (videoRef.current) {
      videoRef.current.currentTime = target;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVol = parseFloat(e.target.value);
    setVolume(newVol);
    setIsMuted(newVol === 0);
    if (videoRef.current) {
      videoRef.current.volume = newVol;
      videoRef.current.muted = newVol === 0;
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    if (isMuted) {
      videoRef.current.muted = false;
      setIsMuted(false);
      videoRef.current.volume = volume || 0.5;
    } else {
      videoRef.current.muted = true;
      setIsMuted(true);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!isFullscreen) {
      if (containerRef.current.requestFullscreen) {
        containerRef.current.requestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
      setIsFullscreen(false);
    }
  };

  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) setShowControls(false);
    }, 3000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    if (hrs > 0) {
      return `${hrs}:${remMins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isOpen || !recordedClass) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 md:p-6 animate-in fade-in duration-200">
      <div
        ref={containerRef}
        onMouseMove={handleMouseMove}
        className="relative w-full max-w-5xl bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[95vh]"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-neutral-950/80 border-b border-neutral-800 text-white z-20">
          <div className="flex items-center gap-3 overflow-hidden">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 shrink-0">
              {recordedClass.subject?.name || 'Lecture'}
            </span>
            <h2 className="text-sm sm:text-base font-semibold truncate text-neutral-100">
              {recordedClass.title}
            </h2>
            {isCompleted && (
              <span className="hidden sm:inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> Completed
              </span>
            )}
          </div>
          <button
            onClick={() => {
              if (videoRef.current) {
                syncProgress(videoRef.current.currentTime);
              }
              onClose();
            }}
            className="p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Area */}
        <div className="relative w-full bg-black aspect-video flex items-center justify-center overflow-hidden">
          {embedInfo ? (
            <iframe
              src={embedInfo.embedUrl}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : playbackSource ? (
            <>
              <video
                ref={videoRef}
                src={playbackSource}
                poster={recordedClass.thumbnailUrl || undefined}
                className="w-full h-full object-contain cursor-pointer"
                onClick={handlePlayPause}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onEnded={() => {
                  setIsPlaying(false);
                  setIsCompleted(true);
                  if (videoRef.current) syncProgress(videoRef.current.duration, true);
                  toast('Lecture Finished', '🎉 Completed!', 'success');
                }}
              />

              {/* Center Play/Pause button overlay if paused */}
              {!isPlaying && (
                <div
                  onClick={handlePlayPause}
                  className="absolute inset-0 flex items-center justify-center bg-black/40 cursor-pointer group"
                >
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-indigo-600/90 group-hover:bg-indigo-600 text-white flex items-center justify-center shadow-lg transition-transform group-hover:scale-110">
                    <Play className="w-8 h-8 ml-1 fill-white" />
                  </div>
                </div>
              )}

              {/* Custom Controls Bar */}
              <div
                className={`absolute bottom-0 left-0 right-0 p-3 sm:p-4 bg-gradient-to-t from-black/90 via-black/60 to-transparent transition-opacity duration-300 ${
                  showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                {/* Seek Bar */}
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="range"
                    min={0}
                    max={duration || recordedClass.durationSeconds || 100}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full h-1.5 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:h-2 transition-all"
                  />
                </div>

                {/* Control Actions */}
                <div className="flex items-center justify-between text-white text-xs sm:text-sm">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handlePlayPause}
                      className="p-1.5 hover:text-indigo-400 transition-colors"
                      title={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                    </button>

                    <button
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.currentTime = Math.max(0, currentTime - 10);
                        }
                      }}
                      className="p-1 hover:text-indigo-400 transition-colors hidden sm:block"
                      title="Rewind 10s"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => {
                        if (videoRef.current) {
                          videoRef.current.currentTime = Math.min(duration, currentTime + 10);
                        }
                      }}
                      className="p-1 hover:text-indigo-400 transition-colors hidden sm:block"
                      title="Forward 10s"
                    >
                      <FastForward className="w-4 h-4" />
                    </button>

                    {/* Volume */}
                    <div className="flex items-center gap-1.5 group">
                      <button onClick={toggleMute} className="p-1 hover:text-indigo-400">
                        {isMuted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={isMuted ? 0 : volume}
                        onChange={handleVolumeChange}
                        className="w-16 h-1 bg-neutral-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hidden sm:block"
                      />
                    </div>

                    {/* Time Indicator */}
                    <span className="text-neutral-300 font-mono text-xs">
                      {formatTime(currentTime)} / {formatTime(duration || recordedClass.durationSeconds || 0)}
                    </span>
                  </div>

                  {/* Right side controls */}
                  <div className="flex items-center gap-2 sm:gap-3">
                    {/* Playback speed selector */}
                    <div className="flex items-center gap-1 bg-neutral-800/80 rounded-lg p-1">
                      {[1, 1.25, 1.5, 2].map((spd) => (
                        <button
                          key={spd}
                          onClick={() => handleSpeedChange(spd)}
                          className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors ${
                            playbackSpeed === spd
                              ? 'bg-indigo-600 text-white'
                              : 'text-neutral-400 hover:text-white'
                          }`}
                        >
                          {spd}x
                        </button>
                      ))}
                    </div>

                    <button
                      onClick={toggleFullscreen}
                      className="p-1.5 hover:text-indigo-400 transition-colors"
                      title="Toggle Fullscreen"
                    >
                      {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-neutral-400 p-8 text-center">
              <Clock className="w-12 h-12 text-neutral-600 mb-2 animate-pulse" />
              <p className="text-sm font-medium">Video is currently being processed or unavailable.</p>
              <p className="text-xs text-neutral-500 mt-1">Please check back later or contact your academy instructor.</p>
            </div>
          )}
        </div>

        {/* Bottom Details and Resources Navigation */}
        <div className="bg-neutral-950 border-t border-neutral-800 p-4 overflow-y-auto max-h-48 text-neutral-200">
          <div className="flex items-center gap-4 border-b border-neutral-800 pb-2 mb-3">
            <button
              onClick={() => setActiveTab('info')}
              className={`text-xs font-semibold pb-1 border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'info'
                  ? 'border-indigo-500 text-indigo-400'
                  : 'border-transparent text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" /> Overview & Details
            </button>
            <button
              onClick={() => setActiveTab('resources')}
              className={`text-xs font-semibold pb-1 border-b-2 transition-colors flex items-center gap-1.5 ${
                activeTab === 'resources'
                  ? 'border-indigo-500 text-indigo-400'
                  : 'border-transparent text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" /> Attached Resources ({recordedClass.resources?.length || 0})
            </button>
          </div>

          {activeTab === 'info' ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-neutral-400">
                {recordedClass.teacher?.user && (
                  <span className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-neutral-500" />
                    Instructor: {recordedClass.teacher.user.firstName} {recordedClass.teacher.user.lastName}
                  </span>
                )}
                {recordedClass.chapter && (
                  <span>
                    <strong className="text-neutral-300">Chapter:</strong> {recordedClass.chapter}
                  </span>
                )}
                {recordedClass.topic && (
                  <span>
                    <strong className="text-neutral-300">Topic:</strong> {recordedClass.topic}
                  </span>
                )}
                <span>
                  <strong className="text-neutral-300">Batch:</strong> {recordedClass.batch?.name}
                </span>
                {recordedClass.liveClass && (
                  <span className="text-emerald-400 font-medium">
                    <strong className="text-neutral-300">Associated Live Class:</strong>{' '}
                    {recordedClass.liveClass.title} (
                    {new Date(recordedClass.liveClass.scheduledStartTime).toLocaleDateString()})
                  </span>
                )}
              </div>
              {recordedClass.description && (
                <p className="text-xs text-neutral-300 leading-relaxed whitespace-pre-line mt-2">
                  {recordedClass.description}
                </p>
              )}
            </div>
          ) : (
            <div>
              {recordedClass.resources && recordedClass.resources.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {recordedClass.resources.map((res, i) => (
                    <div
                      key={res.id || i}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-neutral-900 border border-neutral-800 hover:border-neutral-700 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 overflow-hidden">
                        <div className="p-1.5 rounded-md bg-indigo-500/10 text-indigo-400">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="truncate">
                          <p className="text-xs font-medium text-neutral-200 truncate">{res.title}</p>
                          <span className="text-[10px] text-neutral-500 uppercase">{res.resourceType}</span>
                        </div>
                      </div>
                      {safeExternalUrl(res.url) ? (
                        <a
                          href={safeExternalUrl(res.url)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-neutral-400 hover:text-indigo-400 rounded hover:bg-neutral-800 transition-colors"
                          title="Open Resource"
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      ) : (
                        <span className="text-[10px] text-neutral-500 italic">No link</span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-500 py-3 text-center">
                  No notes or study materials attached to this recording.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
