// context/PlayerContext.tsx
//
// Enterprise-Grade Red Planet Global Audio Player Context & State Management
// Founders: Deblaq & Win | Core Architecture & Audio Engineering: Deblaq
// Implements robust HTML5 audio streaming, lossless track queue management, volume controls,
// telemetry synchronization, and persistent playback states across the Red Planet portal.

'use client';

import React, { createContext, useContext, useState, useRef, useEffect, ReactNode, useCallback } from 'react';
import { Track, TRACKS as SEED_TRACKS } from '@/lib/tracks';

interface PlayerContextType {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  progress: number;
  bufferedProgress: number;
  isBuffering: boolean;
  volume: number;
  queue: Track[];
  hasError: boolean;
  playTrack: (track: Track) => void;
  togglePlay: () => void;
  seekTo: (seconds: number) => void;
  seek: (fraction: number) => void;
  setVolume: (vol: number) => void;
  nextTrack: () => void;
  playNext: () => void;
  prevTrack: () => void;
  playPrev: () => void;
  setPlaylist: (tracks: Track[]) => void;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [currentTrack, setCurrentTrack] = useState<Track | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolumeState] = useState<number>(0.8);
  const [queue, setQueue] = useState<Track[]>(SEED_TRACKS);
  const [hasError, setHasError] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [bufferedProgress, setBufferedProgress] = useState<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentTrackRef = useRef<Track | null>(null);
  const playbackSessionRef = useRef<string | null>(null);
  const reportedPlaybackSessionRef = useRef<string | null>(null);
  const reportingPlaybackSessionRef = useRef<string | null>(null);
  const listenedSecondsRef = useRef(0);
  const lastObservedAudioTimeRef = useRef<number | null>(null);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
    const nextId = currentTrack?.id ?? null;
    const activeId = playbackSessionRef.current?.split(':')[0] ?? null;
    if (nextId !== activeId) {
      playbackSessionRef.current = nextId ? nextId + ':' + crypto.randomUUID() : null;
      listenedSecondsRef.current = 0;
      lastObservedAudioTimeRef.current = null;
      reportedPlaybackSessionRef.current = null;
      reportingPlaybackSessionRef.current = null;
    }
  }, [currentTrack]);

  const nextTrack = useCallback(() => {
    if (queue.length === 0) return;
    const currentIndex = queue.findIndex((track) => track.id === currentTrack?.id);
    const nextIndex = currentIndex !== -1 && currentIndex < queue.length - 1 ? currentIndex + 1 : 0;
    const nextItem = queue[nextIndex];
    const audio = audioRef.current;
    if (!nextItem || !audio) return;
    if (!nextItem.audioUrl) {
      setHasError(true);
      setIsPlaying(false);
      setIsBuffering(false);
      return;
    }
    audio.pause();
    audio.src = nextItem.audioUrl;
    audio.load();
    setCurrentTrack(nextItem);
    setCurrentTime(0);
    setDuration(0);
    setBufferedProgress(0);
    setHasError(false);
    setIsBuffering(true);
    audio.play()
      .then(() => setIsPlaying(true))
      .catch(() => {
        setIsPlaying(false);
        setIsBuffering(false);
        setHasError(true);
      });
  }, [queue, currentTrack]);

  const nextTrackRef = useRef(nextTrack);
  useEffect(() => { nextTrackRef.current = nextTrack; }, [nextTrack]);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;

    const updateTime = () => {
      const currentAudioTime = audio.currentTime;
      setCurrentTime(currentAudioTime);

      // Count only forward audio actually played between adjacent timeupdate events.
      // A seek, pause or long buffering gap must not turn into a qualified play.
      if (!Number.isFinite(currentAudioTime) || audio.paused || audio.seeking) {
        lastObservedAudioTimeRef.current = null;
        return;
      }
      const previousAudioTime = lastObservedAudioTimeRef.current;
      if (previousAudioTime !== null) {
        const elapsedMediaSeconds = currentAudioTime - previousAudioTime;
        if (elapsedMediaSeconds > 0 && elapsedMediaSeconds <= 2.5) {
          listenedSecondsRef.current += elapsedMediaSeconds;
        }
      }
      lastObservedAudioTimeRef.current = currentAudioTime;

      const active = currentTrackRef.current;
      const session = playbackSessionRef.current;
      if (active && session && listenedSecondsRef.current >= 30
          && reportedPlaybackSessionRef.current !== session
          && reportingPlaybackSessionRef.current !== session) {
        reportingPlaybackSessionRef.current = session;
        const playbackSessionId = session.split(':')[1] ?? '';
        fetch('/api/music/engagement', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'play',
            trackRef: active.id,
            playbackSessionId,
            listenedSeconds: Math.floor(listenedSecondsRef.current),
          }),
        }).then((response) => {
          if (response.ok) reportedPlaybackSessionRef.current = session;
          reportingPlaybackSessionRef.current = null;
        }).catch(() => {
          // Retry on a later timeupdate; idempotency is enforced by the playback session ID.
          reportingPlaybackSessionRef.current = null;
        });
      }
    };
    const updateDuration = () => setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);
    const updateBuffered = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0 || audio.buffered.length === 0) {
        setBufferedProgress(0);
        return;
      }
      const end = audio.buffered.end(audio.buffered.length - 1);
      setBufferedProgress(Math.min(1, Math.max(0, end / audio.duration)));
    };
    const startBuffering = () => setIsBuffering(true);
    const stopBuffering = () => {
      setIsBuffering(false);
      updateBuffered();
    };
    const resetListeningClock = () => { lastObservedAudioTimeRef.current = null; };
    const primeListeningClock = () => {
      lastObservedAudioTimeRef.current = !audio.paused && !audio.seeking ? audio.currentTime : null;
    };
    const handleEnded = () => nextTrackRef.current();
    const handleError = () => {
      setHasError(true);
      setIsPlaying(false);
      setIsBuffering(false);
    };
    const handleEmptied = () => {
      setCurrentTime(0);
      setDuration(0);
      setBufferedProgress(0);
    };

    audio.addEventListener('timeupdate', updateTime);
    audio.addEventListener('loadedmetadata', updateDuration);
    audio.addEventListener('progress', updateBuffered);
    audio.addEventListener('loadstart', startBuffering);
    audio.addEventListener('waiting', startBuffering);
    audio.addEventListener('stalled', startBuffering);
    audio.addEventListener('canplay', stopBuffering);
    audio.addEventListener('playing', stopBuffering);
    audio.addEventListener('playing', primeListeningClock);
    audio.addEventListener('pause', resetListeningClock);
    audio.addEventListener('seeking', resetListeningClock);
    audio.addEventListener('seeked', primeListeningClock);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('emptied', handleEmptied);

    return () => {
      audio.removeEventListener('timeupdate', updateTime);
      audio.removeEventListener('loadedmetadata', updateDuration);
      audio.removeEventListener('progress', updateBuffered);
      audio.removeEventListener('loadstart', startBuffering);
      audio.removeEventListener('waiting', startBuffering);
      audio.removeEventListener('stalled', startBuffering);
      audio.removeEventListener('canplay', stopBuffering);
      audio.removeEventListener('playing', stopBuffering);
      audio.removeEventListener('playing', primeListeningClock);
      audio.removeEventListener('pause', resetListeningClock);
      audio.removeEventListener('seeking', resetListeningClock);
      audio.removeEventListener('seeked', primeListeningClock);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('emptied', handleEmptied);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, []);

  // Restore the member's player preference without exposing it to the server render.
  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem('redplanet.music.volume'));
      if (Number.isFinite(saved) && saved >= 0 && saved <= 1) setVolumeState(saved);
    } catch {
      // Storage may be unavailable in private browsing; playback still works.
    }
  }, []);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const playTrack = useCallback((track: Track) => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (!track.audioUrl) {
      setHasError(true);
      setIsPlaying(false);
      setIsBuffering(false);
      return;
    }

    if (currentTrack?.id !== track.id) {
      audio.pause();
      audio.src = track.audioUrl;
      audio.load();
      setCurrentTrack(track);
      setCurrentTime(0);
      setDuration(0);
      setBufferedProgress(0);
    }
    setHasError(false);
    setIsBuffering(true);
    audio.play()
      .then(() => setIsPlaying(true))
      .catch((error) => {
        console.error('Audio playback error:', error);
        setHasError(true);
        setIsPlaying(false);
        setIsBuffering(false);
      });
  }, [currentTrack]);

  const togglePlay = useCallback(() => {
    if (!audioRef.current || !currentTrack) return;
    const audio = audioRef.current;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setHasError(true);
          setIsBuffering(false);
        });
    }
  }, [isPlaying, currentTrack]);

  const seekTo = useCallback((seconds: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  const seek = useCallback((fraction: number) => {
    if (!audioRef.current || !duration) return;
    const target = fraction * duration;
    audioRef.current.currentTime = target;
    setCurrentTime(target);
  }, [duration]);

  const setVolume = useCallback((vol: number) => {
    const normalized = Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : 0.8;
    if (audioRef.current) audioRef.current.volume = normalized;
    setVolumeState(normalized);
    try {
      window.localStorage.setItem('redplanet.music.volume', String(normalized));
    } catch {
      // Volume remains active for this session even when storage is unavailable.
    }
  }, []);

  const prevTrack = useCallback(() => {
    if (queue.length === 0) return;
    const currentIndex = queue.findIndex((t) => t.id === currentTrack?.id);
    const prevIndex = currentIndex > 0 ? currentIndex - 1 : queue.length - 1;
    const prevItem = queue[prevIndex];
    if (prevItem) {
      playTrack(prevItem);
    }
  }, [queue, currentTrack, playTrack]);

  const setPlaylist = useCallback((tracks: Track[]) => {
    setQueue(tracks);
    if (!currentTrack && tracks.length > 0) {
      const firstItem = tracks[0];
      if (firstItem && audioRef.current && firstItem.audioUrl) {
        const audio = audioRef.current;
        audio.pause();
        audio.src = firstItem.audioUrl;
        audio.load();
        setCurrentTrack(firstItem);
        setCurrentTime(0);
        setDuration(0);
        setBufferedProgress(0);
        setHasError(false);
      }
    }
  }, [currentTrack]);

  // Expose playback controls to the browser/OS lock screen where Media Session is supported.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const session = navigator.mediaSession;
    const clearActions: MediaSessionAction[] = ['play', 'pause', 'previoustrack', 'nexttrack', 'seekto'];

    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try { session.setActionHandler(action, handler); } catch { /* Unsupported action in this browser. */ }
    };

    if (!currentTrack) {
      session.metadata = null;
      clearActions.forEach((action) => setHandler(action, null));
      return;
    }

    try {
      const artwork = currentTrack.coverUrl
        ? [{ src: new URL(currentTrack.coverUrl, window.location.origin).toString(), sizes: '512x512' }]
        : [];
      session.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist || 'Red Planet Artist',
        album: currentTrack.album || 'Red Planet Music',
        artwork,
      });
    } catch {
      session.metadata = null;
    }

    setHandler('play', () => {
      const audio = audioRef.current;
      if (!audio || !audio.paused) return;
      audio.play().then(() => setIsPlaying(true)).catch(() => setHasError(true));
    });
    setHandler('pause', () => {
      audioRef.current?.pause();
      setIsPlaying(false);
    });
    setHandler('previoustrack', () => prevTrack());
    setHandler('nexttrack', () => nextTrack());
    setHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number' && Number.isFinite(details.seekTime)) seekTo(details.seekTime);
    });

    return () => clearActions.forEach((action) => setHandler(action, null));
  }, [currentTrack, nextTrack, prevTrack, seekTo]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(Math.max(currentTime, 0), duration),
      });
    } catch {
      // Some browsers do not expose position state for every media source.
    }
  }, [currentTime, duration]);

  const progress = duration > 0 ? currentTime / duration : 0;

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        progress,
        bufferedProgress,
        isBuffering,
        volume,
        queue,
        hasError,
        playTrack,
        togglePlay,
        seekTo,
        seek,
        setVolume,
        nextTrack,
        playNext: nextTrack,
        prevTrack,
        playPrev: prevTrack,
        setPlaylist,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return context;
}