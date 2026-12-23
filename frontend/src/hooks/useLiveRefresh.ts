'use client';

import * as React from 'react';

const CHANNEL_NAME = 'scholarb-live-sync';

export type LiveSyncTopic =
  | 'classes'
  | 'attendance'
  | 'assignments'
  | 'sessions'
  | 'packages'
  | 'notifications'
  | 'earnings'
  | 'progress'
  | 'crm'
  | 'all';

/** Broadcast a real-time invalidation event to all open portal tabs immediately. */
export function broadcastLiveUpdate(topic: LiveSyncTopic = 'all'): void {
  if (typeof window === 'undefined') return;
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.postMessage({ topic, at: Date.now() });
    ch.close();
  } catch {}
  try {
    localStorage.setItem('scholarb-last-sync', JSON.stringify({ topic, at: Date.now() }));
  } catch {}
}

/**
 * Subscribe to real-time updates:
 * - Instant BroadcastChannel / storage event (<200ms across open tabs)
 * - Smart visibility-aware polling (default 6s) for cross-device / cross-browser updates
 * - Window focus refresh
 */
export function useLiveRefresh(
  callback: () => void | Promise<void>,
  options: { intervalMs?: number; topics?: LiveSyncTopic[]; enabled?: boolean } = {},
): { lastSyncedAt: Date | null } {
  const { intervalMs = 6000, topics = ['all'], enabled = true } = options;
  const cbRef = React.useRef(callback);
  const [lastSyncedAt, setLastSyncedAt] = React.useState<Date | null>(null);

  React.useEffect(() => {
    cbRef.current = callback;
  }, [callback]);

  const trigger = React.useCallback(() => {
    Promise.resolve(cbRef.current()).finally(() => setLastSyncedAt(new Date()));
  }, []);

  React.useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const matchesTopic = (topic?: string) =>
      !topic || topic === 'all' || topics.includes('all') || topics.includes(topic as LiveSyncTopic);

    // 1. Cross-tab BroadcastChannel
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel(CHANNEL_NAME);
      ch.onmessage = (ev) => {
        if (matchesTopic(ev.data?.topic)) trigger();
      };
    } catch {}

    // 2. Fallback localStorage event
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === 'scholarb-last-sync' && ev.newValue) {
        try {
          const parsed = JSON.parse(ev.newValue);
          if (matchesTopic(parsed.topic)) trigger();
        } catch {}
      }
    };

    // 3. Window focus refresh
    const onFocus = () => trigger();

    // 4. Visibility-aware polling
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        trigger();
      }
    }, intervalMs);

    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
      if (ch) ch.close();
    };
  }, [enabled, intervalMs, trigger, topics]);

  return { lastSyncedAt };
}
