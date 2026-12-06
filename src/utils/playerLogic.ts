import type { RepeatMode, Song } from '../types/music';

export interface QueueState {
  queue: Song[];
  originalQueue: Song[];
  currentIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
}

export function createInitialQueueState(): QueueState {
  return {
    queue: [],
    originalQueue: [],
    currentIndex: -1,
    shuffle: false,
    repeat: 'off',
  };
}

export function shuffleSongsKeepingCurrent(songs: Song[], currentSongId?: string): Song[] {
  if (songs.length <= 1) return [...songs];
  const current = currentSongId ? songs.find((s) => s.id === currentSongId) : undefined;
  const rest = current ? songs.filter((s) => s.id !== current.id) : [...songs];

  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }

  return current ? [current, ...rest] : rest;
}

export function setPlayQueue(
  songs: Song[],
  startIndex: number,
  shuffle: boolean,
  repeat: RepeatMode,
): QueueState {
  if (songs.length === 0) {
    return { ...createInitialQueueState(), shuffle, repeat };
  }
  const safeIndex = Math.max(0, Math.min(startIndex, songs.length - 1));
  const selected = songs[safeIndex];
  const originalQueue = [...songs];
  const queue = shuffle ? shuffleSongsKeepingCurrent(songs, selected.id) : [...songs];
  const currentIndex = queue.findIndex((s) => s.id === selected.id);

  return {
    queue,
    originalQueue,
    currentIndex: currentIndex >= 0 ? currentIndex : 0,
    shuffle,
    repeat,
  };
}

export function getNextTrackIndex(
  queueLength: number,
  currentIndex: number,
  repeat: RepeatMode,
  isAutomaticEnd: boolean,
): number | null {
  if (queueLength <= 0 || currentIndex < 0) return null;
  if (repeat === 'one' && isAutomaticEnd) {
    return currentIndex;
  }
  if (currentIndex + 1 < queueLength) {
    return currentIndex + 1;
  }
  if (repeat === 'all') {
    return 0;
  }
  return null;
}

export function getPreviousAction(
  queueLength: number,
  currentIndex: number,
  currentTime: number,
  repeat: RepeatMode,
): { type: 'restart' } | { type: 'index'; index: number } | { type: 'none' } {
  if (queueLength <= 0 || currentIndex < 0) return { type: 'none' };
  if (currentTime > 3) {
    return { type: 'restart' };
  }
  if (currentIndex - 1 >= 0) {
    return { type: 'index', index: currentIndex - 1 };
  }
  if (repeat === 'all') {
    return { type: 'index', index: queueLength - 1 };
  }
  return { type: 'restart' };
}

export function addSongNextInQueue(state: QueueState, song: Song): QueueState {
  if (state.queue.length === 0 || state.currentIndex < 0) {
    return setPlayQueue([song], 0, state.shuffle, state.repeat);
  }
  const nextQueue = [...state.queue];
  nextQueue.splice(state.currentIndex + 1, 0, song);
  const nextOriginal = [...state.originalQueue, song];
  return {
    ...state,
    queue: nextQueue,
    originalQueue: nextOriginal,
  };
}

export function addSongToEndOfQueue(state: QueueState, song: Song): QueueState {
  if (state.queue.length === 0 || state.currentIndex < 0) {
    return setPlayQueue([song], 0, state.shuffle, state.repeat);
  }
  return {
    ...state,
    queue: [...state.queue, song],
    originalQueue: [...state.originalQueue, song],
  };
}

export function removeSongFromQueueAt(state: QueueState, indexToRemove: number): QueueState {
  if (indexToRemove < 0 || indexToRemove >= state.queue.length) return state;
  const removed = state.queue[indexToRemove];
  const nextQueue = state.queue.filter((_, idx) => idx !== indexToRemove);
  const nextOriginal = state.originalQueue.filter((s) => s.id !== removed?.id);

  if (nextQueue.length === 0) {
    return {
      ...state,
      queue: [],
      originalQueue: [],
      currentIndex: -1,
    };
  }

  let nextCurrentIndex = state.currentIndex;
  if (indexToRemove < state.currentIndex) {
    nextCurrentIndex = state.currentIndex - 1;
  } else if (indexToRemove === state.currentIndex) {
    nextCurrentIndex = Math.min(state.currentIndex, nextQueue.length - 1);
  }

  return {
    ...state,
    queue: nextQueue,
    originalQueue: nextOriginal,
    currentIndex: nextCurrentIndex,
  };
}

export function reorderQueueItem(state: QueueState, fromIndex: number, toIndex: number): QueueState {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= state.queue.length ||
    toIndex >= state.queue.length ||
    fromIndex === toIndex
  ) {
    return state;
  }

  const currentSong = state.queue[state.currentIndex];
  const nextQueue = [...state.queue];
  const [moved] = nextQueue.splice(fromIndex, 1);
  nextQueue.splice(toIndex, 0, moved);

  const nextCurrentIndex = currentSong
    ? nextQueue.findIndex((s) => s.id === currentSong.id)
    : state.currentIndex;

  return {
    ...state,
    queue: nextQueue,
    currentIndex: nextCurrentIndex,
  };
}

export function clearUpcomingQueue(state: QueueState): QueueState {
  if (state.currentIndex < 0 || state.queue.length === 0) {
    return state;
  }
  const current = state.queue[state.currentIndex];
  if (!current) return state;
  return {
    ...state,
    queue: [current],
    originalQueue: [current],
    currentIndex: 0,
  };
}

export function toggleShuffleState(state: QueueState): QueueState {
  const nextShuffle = !state.shuffle;
  if (state.queue.length === 0 || state.currentIndex < 0) {
    return { ...state, shuffle: nextShuffle };
  }
  const currentSong = state.queue[state.currentIndex];
  if (nextShuffle) {
    const shuffled = shuffleSongsKeepingCurrent(state.queue, currentSong?.id);
    const idx = currentSong ? shuffled.findIndex((s) => s.id === currentSong.id) : 0;
    return {
      ...state,
      shuffle: true,
      queue: shuffled,
      currentIndex: idx >= 0 ? idx : 0,
    };
  }
  const restored = state.originalQueue.length > 0 ? [...state.originalQueue] : [...state.queue];
  const idx = currentSong ? restored.findIndex((s) => s.id === currentSong.id) : 0;
  return {
    ...state,
    shuffle: false,
    queue: restored,
    currentIndex: idx >= 0 ? idx : 0,
  };
}
