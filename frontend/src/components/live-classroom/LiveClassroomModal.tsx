'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  liveClassService,
  LiveClass,
  ClassroomSession,
} from '@/services/live-class.service';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Video,
  X,
  Maximize2,
  Minimize2,
  Users,
  Radio,
  Clock,
  AlertCircle,
  Loader2,
  ShieldCheck,
  UserCheck,
  PhoneOff,
} from 'lucide-react';

declare global {
  interface Window {
    JitsiMeetExternalAPI: any;
  }
}

interface LiveClassroomModalProps {
  isOpen: boolean;
  onClose: () => void;
  liveClassId: string;
  isHost?: boolean;
  initialClass?: LiveClass | null;
  onClassCompleted?: () => void;
}

export const LiveClassroomModal: React.FC<LiveClassroomModalProps> = ({
  isOpen,
  onClose,
  liveClassId,
  isHost = false,
  initialClass = null,
  onClassCompleted,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const jitsiApiRef = useRef<any>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liveClass, setLiveClass] = useState<LiveClass | null>(initialClass);
  const [session, setSession] = useState<ClassroomSession | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [participantCount, setParticipantCount] = useState(1);
  const [isEndingClass, setIsEndingClass] = useState(false);

  // Timer for active class session
  useEffect(() => {
    if (!isOpen || loading || error) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen, loading, error]);

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Safe cleanup for Jitsi API instance and leave attendance
  const cleanup = useCallback(() => {
    if (jitsiApiRef.current) {
      try {
        jitsiApiRef.current.dispose();
      } catch (err) {
        console.warn('Jitsi dispose error:', err);
      }
      jitsiApiRef.current = null;
    }

    if (!isHost && liveClassId) {
      liveClassService.leaveAttendance(liveClassId).catch(() => {});
    }
  }, [isHost, liveClassId]);

  // Handle closing modal
  const handleExit = useCallback(() => {
    cleanup();
    onClose();
  }, [cleanup, onClose]);

  // Handle Host End Class
  const handleEndClass = async () => {
    if (!window.confirm('Are you sure you want to end this Live Class session for all participants?')) {
      return;
    }
    setIsEndingClass(true);
    try {
      await liveClassService.completeClass(liveClassId);
      cleanup();
      if (onClassCompleted) onClassCompleted();
      onClose();
    } catch (err: any) {
      alert(err.message || 'Failed to complete live class.');
      setIsEndingClass(false);
    }
  };

  // Load external Jitsi API script
  const loadJitsiScript = (domain: string): Promise<void> => {
    const allowedDomains = new Set([
      'meet.jit.si',
      ...(process.env.NEXT_PUBLIC_JITSI_DOMAIN
        ? [process.env.NEXT_PUBLIC_JITSI_DOMAIN.trim().toLowerCase()]
        : []),
    ]);
    const cleanDomain = (domain || '').trim().toLowerCase();
    if (!allowedDomains.has(cleanDomain)) {
      return Promise.reject(
        new Error(`Video engine domain "${cleanDomain}" is not permitted.`),
      );
    }

    return new Promise((resolve, reject) => {
      if (window.JitsiMeetExternalAPI) {
        resolve();
        return;
      }
      const existingScript = document.getElementById('jitsi-external-api-script');
      if (existingScript) {
        existingScript.addEventListener('load', () => resolve());
        existingScript.addEventListener('error', () => reject(new Error('Failed to load video engine.')));
        return;
      }
      const script = document.createElement('script');
      script.id = 'jitsi-external-api-script';
      script.src = `https://${cleanDomain}/external_api.js`;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load video engine script.'));
      document.body.appendChild(script);
    });
  };

  // Initialize Session and Embed Jitsi
  useEffect(() => {
    if (!isOpen || !liveClassId) return;

    let isMounted = true;
    setLoading(true);
    setError(null);
    setElapsedSeconds(0);

    const init = async () => {
      try {
        let sessionData: ClassroomSession;
        let classData: LiveClass;

        if (isHost) {
          const res = await liveClassService.getHostAccess(liveClassId);
          sessionData = res.classroom;
          classData = res.liveClass;
        } else {
          const res = await liveClassService.joinClassroom(liveClassId);
          sessionData = res.classroom;
          classData = res.liveClass;
        }

        if (!isMounted) return;

        setLiveClass(classData);
        setSession(sessionData);

        // Load Jitsi API script
        await loadJitsiScript(sessionData.domain || 'meet.jit.si');

        if (!isMounted || !containerRef.current) return;

        // Clean any pre-existing instance in container
        if (jitsiApiRef.current) {
          jitsiApiRef.current.dispose();
          jitsiApiRef.current = null;
        }
        containerRef.current.innerHTML = '';

        const domain = sessionData.domain || 'meet.jit.si';
        const options: any = {
          roomName: sessionData.roomName,
          width: '100%',
          height: '100%',
          parentNode: containerRef.current,
          jwt: sessionData.jwtToken || undefined,
          userInfo: {
            displayName: sessionData.displayName,
            email: sessionData.userEmail,
          },
          configOverwrite: {
            startWithAudioMuted: false,
            startWithVideoMuted: false,
            prejoinPageEnabled: false,
            prejoinConfig: { enabled: false },
            enableClosePage: false,
            disableDeepLinking: true,
            liveStreamingEnabled: false,
            fileRecordingsEnabled: sessionData.isHost,
            subject: sessionData.subject || classData.title || 'Live Classroom',
            hideConferenceTimer: false,
          },
          interfaceConfigOverwrite: {
            TOOLBAR_BUTTONS: sessionData.isHost
              ? [
                  'microphone',
                  'camera',
                  'closedcaptions',
                  'desktop',
                  'fullscreen',
                  'hangup',
                  'chat',
                  'raisehand',
                  'tileview',
                  'settings',
                  'participants-pane',
                  'mute-everyone',
                  'videoquality',
                ]
              : [
                  'microphone',
                  'camera',
                  'fullscreen',
                  'hangup',
                  'chat',
                  'raisehand',
                  'tileview',
                  'settings',
                ],
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            SHOW_BRAND_WATERMARK: false,
            DEFAULT_REMOTE_DISPLAY_NAME: 'Attendee',
            MOBILE_APP_PROMO: false,
          },
        };

        const api = new window.JitsiMeetExternalAPI(domain, options);
        jitsiApiRef.current = api;

        // Event Listeners
        api.addEventListener('readyToClose', () => {
          handleExit();
        });

        api.addEventListener('participantJoined', () => {
          setParticipantCount((prev) => prev + 1);
        });

        api.addEventListener('participantLeft', () => {
          setParticipantCount((prev) => Math.max(1, prev - 1));
        });

        api.addEventListener('videoConferenceJoined', () => {
          if (isMounted) setLoading(false);
        });

        // Fallback loading dismiss after 3s
        setTimeout(() => {
          if (isMounted) setLoading(false);
        }, 3000);
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || 'Failed to initialize live classroom session.');
          setLoading(false);
        }
      }
    };

    init();

    return () => {
      isMounted = false;
      cleanup();
    };
  }, [isOpen, liveClassId, isHost, cleanup, handleExit]);

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white animate-in fade-in duration-200">
      {/* Top Classroom Bar */}
      <header className="flex-none bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3 select-none">
        {/* Left: Class details & Status */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
            <Video className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-semibold text-white truncate">
                {liveClass?.title || 'Live Classroom Session'}
              </h1>
              <Badge variant="error" className="bg-rose-500/20 border-rose-500/40 text-rose-400 text-[10px] px-2 py-0.5">
                <Radio className="w-2.5 h-2.5 animate-pulse text-rose-500" />
                LIVE
              </Badge>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
              {liveClass?.subject && <span>{liveClass.subject.name}</span>}
              {liveClass?.batch && (
                <>
                  <span>•</span>
                  <span>{liveClass.batch.name}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Center: Live Timer & Attendees (Desktop/Tablet) */}
        <div className="hidden sm:flex items-center gap-4 bg-slate-800/80 border border-slate-700/60 rounded-full px-4 py-1">
          <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-emerald-400">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatTimer(elapsedSeconds)}</span>
          </div>
          <div className="w-px h-3 bg-slate-700" />
          <div className="flex items-center gap-1.5 text-xs text-slate-300">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            <span>{participantCount} In Class</span>
          </div>
        </div>

        {/* Right: Role indicator, Fullscreen & Leave/End actions */}
        <div className="flex items-center gap-2 shrink-0">
          {session?.isHost ? (
            <Badge variant="primary" className="hidden xs:inline-flex bg-indigo-500/20 border-indigo-500/40 text-indigo-300 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 mr-1" /> Host
            </Badge>
          ) : (
            <Badge variant="success" className="hidden xs:inline-flex bg-emerald-500/20 border-emerald-500/40 text-emerald-300 text-xs">
              <UserCheck className="w-3.5 h-3.5 mr-1" /> Student
            </Badge>
          )}

          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {session?.isHost ? (
            <Button
              variant="danger"
              size="sm"
              onClick={handleEndClass}
              disabled={isEndingClass}
              className="text-xs bg-rose-600 hover:bg-rose-700"
            >
              {isEndingClass ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
              ) : (
                <PhoneOff className="w-3.5 h-3.5 mr-1" />
              )}
              End Class
            </Button>
          ) : (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleExit}
              className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
            >
              <X className="w-3.5 h-3.5 mr-1" />
              Leave
            </Button>
          )}
        </div>
      </header>

      {/* Main Video Area */}
      <main className="flex-1 relative w-full h-full bg-slate-950 overflow-hidden">
        {/* Loading State */}
        {loading && !error && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/90 backdrop-blur-sm text-center px-4">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-3 animate-pulse">
              <Video className="w-6 h-6" />
            </div>
            <h2 className="text-base font-semibold text-white mb-1">Connecting to Live Classroom...</h2>
            <p className="text-xs text-slate-400 max-w-sm">
              Establishing secure media connection with the classroom server. Please grant microphone and camera access if prompted.
            </p>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950 text-center px-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-base font-semibold text-white mb-1">Unable to Join Classroom</h2>
            <p className="text-xs text-rose-300/80 max-w-md mb-4">{error}</p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleExit}
                className="bg-slate-800 text-slate-200 border-slate-700"
              >
                Back to Dashboard
              </Button>
            </div>
          </div>
        )}

        {/* Jitsi Iframe Container */}
        <div ref={containerRef} className="w-full h-full" />
      </main>
    </div>
  );
};
