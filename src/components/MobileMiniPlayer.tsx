import React from 'react';
import { Pause, Play, SkipForward } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ArtworkTile } from './ArtworkTile';

export function MobileMiniPlayer() {
  const {
    currentSong,
    isPlaying,
    currentTime,
    duration,
    togglePlayPause,
    playNext,
    setFullPlayerOpen,
    setActivePanel,
  } = usePlayer();

  if (!currentSong) return null;

  const effectiveDuration = duration > 0 ? duration : currentSong.duration || 0;
  const pct =
    effectiveDuration > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100)) : 0;

  return (
    <div className="md:hidden fixed left-3 right-3 bottom-[74px] z-30">
      <div className="relative overflow-hidden rounded-2xl bg-[#18181df2] backdrop-blur-2xl border border-white/[0.1] shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
        <div className="flex items-center gap-3 px-3 py-2">
          <button
            type="button"
            onClick={() => {
              setActivePanel('none');
              setFullPlayerOpen(true);
            }}
            aria-label={`Expand player for ${currentSong.title}`}
            className="flex items-center gap-3 min-w-0 flex-1 text-left"
          >
            <ArtworkTile
              src={currentSong.coverUrl}
              alt={currentSong.title}
              className="w-10 h-10"
              rounded="rounded-lg"
              variant="song"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-[#f5f5f7] truncate">
                {currentSong.title}
              </div>
              <div className="text-xs text-[#9898a2] truncate">{currentSong.artistName}</div>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#f5f5f7] active:scale-95 transition-transform"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={playNext}
              aria-label="Next track"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#d4d4d8] active:scale-95 transition-transform"
            >
              <SkipForward className="w-4.5 h-4.5 fill-current" />
            </button>
          </div>
        </div>

        {/* Hairline Progress */}
        <div className="h-[2px] w-full bg-white/10">
          <div
            className="h-full bg-[#f5f5f7] transition-[width] duration-150"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
