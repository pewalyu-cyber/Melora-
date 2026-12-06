import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { RepeatMode, Song } from '../types/music';
import {
  addSongNextInQueue,
  addSongToEndOfQueue,
  clearUpcomingQueue,
  createInitialQueueState,
  getNextTrackIndex,
  getPreviousAction,
  removeSongFromQueueAt,
  reorderQueueItem,
  setPlayQueue,
  toggleShuffleState,
  type QueueState,
} from '../utils/playerLogic';
import { extractB2KeyFromStreamUrl } from '../utils/b2Validation';
import { useCatalog } from './CatalogContext';

export type PlayerDrawerPanel = 'none' | 'queue' | 'lyrics' | 'info';

interface PlayerContextValue {
  currentSong: Song | null;
  queue: Song[];
  currentIndex: number;
  isPlaying: boolean;
  isBuffering: boolean;
  audioError: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  isFullPlayerOpen: boolean;
  activePanel: PlayerDrawerPanel;
  playSong: (song: Song, contextSongs?: Song[]) => void;
  playQueueIndex: (index: number) => void;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrevious: () => void;
  seek: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  addToQueueNext: (song: Song) => void;
  addToQueueEnd: (song: Song) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  setFullPlayerOpen: (open: boolean) => void;
  setActivePanel: (panel: PlayerDrawerPanel) => void;
  triggerHaptic: () => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

const STORAGE_VOLUME_KEY = 'melora_volume_v1';
const STORAGE_MUTED_KEY = 'melora_muted_v1';

export function resolveSongStreamUrl(song: Song): string {
  if (song.audioUrl && (song.audioUrl.startsWith('http') || song.audioUrl.startsWith('/api/stream/'))) {
    return song.audioUrl;
  }
  return `/api/stream/${song.audioKey}`;
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const { recordPlay } = useCatalog();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [queueState, setQueueState] = useState<QueueState>(createInitialQueueState);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const [volume, setVolumeState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_VOLUME_KEY);
      if (saved !== null) {
        const parsed = parseFloat(saved);
        if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) return parsed;
      }
    } catch {
      // ignore
    }
    return 0.85;
  });

  const [isMuted, setIsMuted] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_MUTED_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const lastNonZeroVolumeRef = useRef(volume > 0 ? volume : 0.85);
  const [isFullPlayerOpen, setFullPlayerOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<PlayerDrawerPanel>('none');
  const recordedSongRef = useRef<string | null>(null);

  const currentSong =
    queueState.currentIndex >= 0 && queueState.currentIndex < queueState.queue.length
      ? queueState.queue[queueState.currentIndex]
      : null;

  const triggerHaptic = useCallback(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(8);
    }
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.volume = isMuted ? 0 : volume;
    audio.muted = isMuted;
    audioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
    audio.muted = isMuted;
    try {
      localStorage.setItem(STORAGE_VOLUME_KEY, String(volume));
      localStorage.setItem(STORAGE_MUTED_KEY, String(isMuted));
    } catch {
      // ignore
    }
  }, [volume, isMuted]);

  const setVolume = useCallback((nextVol: number) => {
    const clamped = Math.max(0, Math.min(1, nextVol));
    setVolumeState(clamped);
    if (clamped > 0) {
      lastNonZeroVolumeRef.current = clamped;
      setIsMuted(false);
    } else {
      setIsMuted(true);
    }
  }, []);

  const toggleMute = useCallback(() => {
    triggerHaptic();
    setIsMuted((prev) => {
      if (prev) {
        if (volume === 0) {
          setVolumeState(lastNonZeroVolumeRef.current || 0.7);
        }
        return false;
      }
      if (volume > 0) {
        lastNonZeroVolumeRef.current = volume;
      }
      return true;
    });
  }, [volume, triggerHaptic]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!currentSong) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
      setAudioError(null);
      return;
    }

    const abortController = new AbortController();
    let cancelled = false;

    const startPlayback = async () => {
      let src = resolveSongStreamUrl(currentSong);
      const b2Key = extractB2KeyFromStreamUrl(currentSong.audioKey || currentSong.audioUrl);

      setAudioError(null);
      setIsBuffering(true);
      setCurrentTime(0);
      setDuration(currentSong.duration || 0);
      recordedSongRef.current = null;

      if (b2Key) {
        try {
          const res = await fetch(
            `/api/b2/presign-read?key=${encodeURIComponent(b2Key)}`,
            { signal: abortController.signal },
          );
          if (res.ok) {
            const payload = (await res.json()) as { url?: string };
            if (payload.url) {
              src = payload.url;
            }
          } else {
            // Fall back to server stream proxy endpoint /api/stream/<key> which handles range streaming and signed redirect
            src = `/api/stream/${b2Key}`;
          }
        } catch (err) {
          if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) {
            return;
          }
          src = `/api/stream/${b2Key}`;
        }
      }

      if (cancelled) return;

      audio.src = src;
      audio.load();
      try {
        await audio.play();
        if (!cancelled) {
          setIsPlaying(true);
          setIsBuffering(false);
        }
      } catch (err) {
        if (!cancelled) {
          setIsPlaying(false);
          setIsBuffering(false);
          if (err instanceof Error && err.name !== 'AbortError') {
            // Try fallback URL directly if stream proxy failed
            if (currentSong.audioUrl && currentSong.audioUrl.startsWith('http') && currentSong.audioUrl !== src) {
              audio.src = currentSong.audioUrl;
              audio.load();
              try {
                await audio.play();
                setIsPlaying(true);
                return;
              } catch {
                // fall through to error
              }
            }
            setAudioError('Playback unavailable until audio file is reachable from storage.');
          }
        }
      }
    };

    void startPlayback();

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [currentSong?.id]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      if (currentSong && audio.currentTime >= 3 && recordedSongRef.current !== currentSong.id) {
        recordedSongRef.current = currentSong.id;
        void recordPlay(currentSong);
      }
    };

    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      setIsBuffering(false);
    };

    const onWaiting = () => setIsBuffering(true);
    const onCanPlay = () => setIsBuffering(false);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
      setAudioError('Unable to stream this track. Verify Backblaze B2 configuration.');
    };

    const onEnded = () => {
      const nextIdx = getNextTrackIndex(
        queueState.queue.length,
        queueState.currentIndex,
        queueState.repeat,
        true,
      );
      if (nextIdx === null) {
        setIsPlaying(false);
        return;
      }
      if (nextIdx === queueState.currentIndex && queueState.repeat === 'one') {
        audio.currentTime = 0;
        void audio.play();
        return;
      }
      setQueueState((prev) => ({ ...prev, currentIndex: nextIdx }));
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('canplay', onCanPlay);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('error', onError);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('canplay', onCanPlay);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('ended', onEnded);
    };
  }, [currentSong, queueState.queue.length, queueState.currentIndex, queueState.repeat, recordPlay]);

  const playSong = useCallback(
    (song: Song, contextSongs?: Song[]) => {
      triggerHaptic();
      const list = contextSongs && contextSongs.length > 0 ? contextSongs : [song];
      const idx = list.findIndex((s) => s.id === song.id);
      setQueueState((prev) => setPlayQueue(list, idx >= 0 ? idx : 0, prev.shuffle, prev.repeat));
    },
    [triggerHaptic],
  );

  const playQueueIndex = useCallback(
    (index: number) => {
      triggerHaptic();
      setQueueState((prev) => {
        if (index < 0 || index >= prev.queue.length) return prev;
        return { ...prev, currentIndex: index };
      });
    },
    [triggerHaptic],
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentSong) return;
    triggerHaptic();
    if (audio.paused) {
      void audio.play().catch(() => {
        setAudioError('Playback failed. Check audio stream.');
      });
    } else {
      audio.pause();
    }
  }, [currentSong, triggerHaptic]);

  const playNext = useCallback(() => {
    triggerHaptic();
    const nextIdx = getNextTrackIndex(
      queueState.queue.length,
      queueState.currentIndex,
      queueState.repeat,
      false,
    );
    if (nextIdx !== null) {
      setQueueState((prev) => ({ ...prev, currentIndex: nextIdx }));
    } else if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
    }
  }, [queueState.queue.length, queueState.currentIndex, queueState.repeat, triggerHaptic]);

  const playPrevious = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    triggerHaptic();
    const action = getPreviousAction(
      queueState.queue.length,
      queueState.currentIndex,
      audio.currentTime,
      queueState.repeat,
    );
    if (action.type === 'restart') {
      audio.currentTime = 0;
      setCurrentTime(0);
    } else if (action.type === 'index') {
      setQueueState((prev) => ({ ...prev, currentIndex: action.index }));
    }
  }, [queueState.queue.length, queueState.currentIndex, queueState.repeat, triggerHaptic]);

  const seek = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio || !Number.isFinite(seconds)) return;
      const clamped = Math.max(0, Math.min(seconds, audio.duration || duration || seconds));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration],
  );

  const toggleShuffle = useCallback(() => {
    triggerHaptic();
    setQueueState((prev) => toggleShuffleState(prev));
  }, [triggerHaptic]);

  const cycleRepeat = useCallback(() => {
    triggerHaptic();
    setQueueState((prev) => {
      const next: RepeatMode =
        prev.repeat === 'off' ? 'all' : prev.repeat === 'all' ? 'one' : 'off';
      return { ...prev, repeat: next };
    });
  }, [triggerHaptic]);

  const addToQueueNext = useCallback(
    (song: Song) => {
      triggerHaptic();
      setQueueState((prev) => addSongNextInQueue(prev, song));
    },
    [triggerHaptic],
  );

  const addToQueueEnd = useCallback(
    (song: Song) => {
      triggerHaptic();
      setQueueState((prev) => addSongToEndOfQueue(prev, song));
    },
    [triggerHaptic],
  );

  const removeFromQueue = useCallback((index: number) => {
    setQueueState((prev) => removeSongFromQueueAt(prev, index));
  }, []);

  const reorderQueue = useCallback((fromIndex: number, toIndex: number) => {
    setQueueState((prev) => reorderQueueItem(prev, fromIndex, toIndex));
  }, []);

  const clearQueue = useCallback(() => {
    setQueueState((prev) => clearUpcomingQueue(prev));
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !currentSong) {
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentSong.title,
        artist: currentSong.artistName,
        album: currentSong.albumTitle || 'MELORA',
        artwork: currentSong.coverUrl
          ? [{ src: currentSong.coverUrl, sizes: '512x512', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.setActionHandler('play', togglePlayPause);
      navigator.mediaSession.setActionHandler('pause', togglePlayPause);
      navigator.mediaSession.setActionHandler('previoustrack', playPrevious);
      navigator.mediaSession.setActionHandler('nexttrack', playNext);
    } catch {
      // ignore
    }
  }, [currentSong, togglePlayPause, playPrevious, playNext]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput) return;

      if (e.code === 'Space' && currentSong) {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === 'Escape' && isFullPlayerOpen) {
        setFullPlayerOpen(false);
      } else if (e.key.toLowerCase() === 'm' && currentSong) {
        toggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentSong, isFullPlayerOpen, togglePlayPause, toggleMute]);

  return (
    <PlayerContext.Provider
      value={{
        currentSong,
        queue: queueState.queue,
        currentIndex: queueState.currentIndex,
        isPlaying,
        isBuffering,
        audioError,
        currentTime,
        duration,
        volume,
        isMuted,
        shuffle: queueState.shuffle,
        repeat: queueState.repeat,
        isFullPlayerOpen,
        activePanel,
        playSong,
        playQueueIndex,
        togglePlayPause,
        playNext,
        playPrevious,
        seek,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        addToQueueNext,
        addToQueueEnd,
        removeFromQueue,
        reorderQueue,
        clearQueue,
        setFullPlayerOpen,
        setActivePanel,
        triggerHaptic,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
