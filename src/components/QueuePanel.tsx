import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  ListMusic,
  Play,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { formatDuration } from '../utils/formatters';
import { ArtworkTile } from './ArtworkTile';

export function QueuePanel() {
  const {
    queue,
    currentIndex,
    currentSong,
    shuffle,
    playQueueIndex,
    removeFromQueue,
    reorderQueue,
    clearQueue,
    toggleShuffle,
  } = usePlayer();

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const upcomingCount = currentIndex >= 0 ? Math.max(0, queue.length - currentIndex - 1) : 0;

  if (!currentSong && queue.length === 0) {
    return (
      <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6 py-10 space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-white/[0.06] flex items-center justify-center">
          <ListMusic className="w-5 h-5 text-[#a1a1aa]" />
        </div>
        <div className="text-base font-semibold text-[#f5f5f7]">Playing Queue is Empty</div>
        <p className="text-xs text-[#9898a2] max-w-xs">
          Select any song or use &ldquo;Add to Queue&rdquo; to build your listening session.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.08]">
        <div>
          <h3 className="font-display text-base font-bold text-[#f5f5f7]">Playing Next</h3>
          <p className="text-xs text-[#9898a2]">
            {upcomingCount} upcoming {upcomingCount === 1 ? 'track' : 'tracks'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label={shuffle ? 'Disable shuffle' : 'Shuffle queue'}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors ${
              shuffle
                ? 'bg-[#f5f5f7] text-[#08080a]'
                : 'bg-white/[0.07] text-[#e4e4e7] hover:bg-white/[0.12]'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>

          {upcomingCount > 0 && (
            <button
              type="button"
              onClick={clearQueue}
              className="px-3 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-xs font-medium text-[#d4d4d8] flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto melora-scroll py-3 space-y-4">
        {currentSong && (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9898a2] px-2">
              Now Playing
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.07] border border-white/[0.08]">
              <ArtworkTile
                src={currentSong.coverUrl}
                alt={currentSong.title}
                className="w-11 h-11"
                rounded="rounded-xl"
                variant="song"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-[#f5f5f7] truncate">
                  {currentSong.title}
                </div>
                <div className="text-xs text-[#a1a1aa] truncate">{currentSong.artistName}</div>
              </div>
              <div className="text-xs font-mono-nums text-[#a1a1aa] pr-1">
                {formatDuration(currentSong.duration)}
              </div>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9898a2] px-2">
            Up Next
          </div>

          {upcomingCount === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-[#71717a]">
              End of queue reached. Add songs or enable Repeat to continue automatically.
            </div>
          ) : (
            queue.map((item, idx) => {
              if (idx <= currentIndex) return null;
              const canMoveUp = idx > currentIndex + 1;
              const canMoveDown = idx < queue.length - 1;
              const isDropTarget = overIndex === idx && dragIndex !== null && dragIndex !== idx;

              return (
                <div
                  key={`${item.id}-${idx}`}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverIndex(idx);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null && dragIndex !== idx) {
                      reorderQueue(dragIndex, idx);
                    }
                    setDragIndex(null);
                    setOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setOverIndex(null);
                  }}
                  className={`group flex items-center gap-2 p-2 rounded-xl transition-colors ${
                    isDropTarget
                      ? 'bg-white/[0.14] border border-white/25'
                      : 'hover:bg-white/[0.05] border border-transparent'
                  }`}
                >
                  <span
                    className="text-[#71717a] cursor-grab active:cursor-grabbing px-0.5 hidden sm:inline-flex"
                    aria-hidden="true"
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>

                  <button
                    type="button"
                    onClick={() => playQueueIndex(idx)}
                    aria-label={`Play ${item.title} from queue`}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <div className="relative">
                      <ArtworkTile
                        src={item.coverUrl}
                        alt={item.title}
                        className="w-10 h-10"
                        rounded="rounded-lg"
                        variant="song"
                      />
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 rounded-lg flex items-center justify-center transition-opacity">
                        <Play className="w-3.5 h-3.5 text-white fill-current" />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-[#f5f5f7] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-[#9898a2] truncate">{item.artistName}</div>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={!canMoveUp}
                      onClick={() => reorderQueue(idx, idx - 1)}
                      aria-label={`Move ${item.title} up in queue`}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-[#9898a2] hover:text-white disabled:opacity-25"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canMoveDown}
                      onClick={() => reorderQueue(idx, idx + 1)}
                      aria-label={`Move ${item.title} down in queue`}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-[#9898a2] hover:text-white disabled:opacity-25"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeFromQueue(idx)}
                      aria-label={`Remove ${item.title} from queue`}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-[#9898a2] hover:text-red-300"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
