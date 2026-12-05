'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { feedView, isFresh, MAX_SNAPSHOT_AGE_SECONDS, snapshotTimestamp } from './monitor';

export function useMonitor() {
  const [snapshot, setSnapshot] = useState(null);
  const [reportedAt, setReportedAt] = useState(null);
  const [status, setStatus] = useState('loading');
  const [refreshing, setRefreshing] = useState(false);
  const mounted = useRef(false);
  const active = useRef(null);
  const load = useCallback(async () => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setRefreshing(true);
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('/api/woody-status', { cache: 'no-store', signal: controller.signal });
      const next = await response.json();
      if (!mounted.current || active.current !== controller) return;
      if (response.ok && isFresh(next)) {
        setSnapshot(next);
        setReportedAt(snapshotTimestamp(next.updatedAt));
        setStatus('live');
      } else if (next?.reason === 'stale' || (response.ok && snapshotTimestamp(next?.updatedAt))) {
        setReportedAt(previous => snapshotTimestamp(next.updatedAt) ?? previous);
        setStatus('stale');
      } else {
        setStatus('unavailable');
      }
    } catch {
      if (mounted.current && active.current === controller) setStatus('unavailable');
    } finally {
      clearTimeout(timeout);
      if (active.current === controller) {
        active.current = null;
        if (mounted.current) setRefreshing(false);
      }
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    load();
    const resume = () => { if (document.visibilityState === 'visible') load(); };
    const timer = setInterval(resume, 30000);
    document.addEventListener('visibilitychange', resume);
    return () => { mounted.current = false; clearInterval(timer); document.removeEventListener('visibilitychange', resume); active.current?.abort(); active.current = null; };
  }, [load]);
  useEffect(() => {
    if (status !== 'live' || !snapshot) return;
    const delay = Math.max(0, (Number(snapshot.updatedAt) + MAX_SNAPSHOT_AGE_SECONDS) * 1000 - Date.now() + 1);
    const expire = setTimeout(() => setStatus(current => current === 'live' ? 'stale' : current), delay);
    return () => clearTimeout(expire);
  }, [snapshot, status]);
  return { ...feedView(snapshot, status, reportedAt), refreshing, refresh: load };
}
