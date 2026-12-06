import React from 'react';
import {
  Heart,
  ListMusic,
  Maximize2,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { usePlayer } from '../context/PlayerContext';
import type { DetailView } from '../types/music';
import { formatDuration } from '../utils/formatters';
import { ArtworkTile } from './ArtworkTile';
import { VolumeControl } from './VolumeControl';

interface DesktopPlayerBarProps {
  onNavigateDetail: (detail: DetailView) => void;
}

export function DesktopPlayerBar({ onNavigateDetail }: DesktopPlayerBarProps) {
  const { user, signIn } = useAuth();
  const { favoriteSongIds, toggleFavorite } = useCatalog();
  const {
    currentSong,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    activePanel,
    isFullPlayerOpen,
    togglePlayPause,
    playNext,
    playPrevious,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setFullPlayerOpen,
    setActivePanel,
  } = usePlayer();

  const isFav = currentSong ? favoriteSongIds.has(currentSong.id) : false;
  const effectiveDuration = duration > 0 ? duration : currentSong?.duration || 0;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100)) : 0;

  return (
    <footer
      aria-label="Audio playback bar"
      className="hidden md:flex items-center justify-between gap-6 h-[88px] px-6 bg-[#0d0d11]/95 backdrop-blur-2xl border-t border-white/[0.08] shrink-0 z-30"
    >
      {/* Left: Track Info */}
      <div className="flex items-center gap-3.5 w-[28%] min-w-[220px]">
        <button
          type="button"
          disabled={!currentSong}
          onClick={() => {
            if (currentSong) setFullPlayerOpen(true);
          }}
          aria-label={currentSong ? `Open full player for ${currentSong.title}` : 'No track selected'}
          className="group relative rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:cursor-default"
        >
          <ArtworkTile
            src={currentSong?.coverUrl}
            alt={currentSong?.title || 'MELORA Player'}
            className="w-13 h-13 group-hover:brightness-110 transition-all"
            rounded="rounded-xl"
            variant="song"
          />
        </button>

        {currentSong ? (
          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setFullPlayerOpen(true)}
              className="block text-sm font-semibold text-[#f5f5f7] hover:underline truncate max-w-full text-left"
            >
              {currentSong.title}
            </button>
            <button
              type="button"
              onClick={() => onNavigateDetail({ type: 'artist', artistId: currentSong.artistId })}
              className="block text-xs text-[#9898a2] hover:text-[#e4e4e7] truncate max-w-full text-left mt-0.5"
            >
              {currentSong.artistName}
            </button>
          </div>
        ) : (
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#d4d4d8]">MELORA Audio</div>
            <div className="text-xs text-[#71717a] truncate">Select a track to begin playback</div>
          </div>
        )}

        {currentSong && (
          <button
            type="button"
            onClick={() => {
              if (!user) {
                void signIn();
                return;
              }
              void toggleFavorite(currentSong.id);
            }}
            aria-label={isFav ? 'Remove from favorites' : 'Save to favorites'}
            className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full transition-colors shrink-0 ${
              isFav ? 'text-[#f5f5f7]' : 'text-[#71717a] hover:text-[#f5f5f7]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
          </button>
        )}
      </div>

      {/* Center: Transport + Seek Scrubber */}
      <div className="flex flex-col items-center gap-1.5 flex-1 max-w-xl">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
            aria-pressed={shuffle}
            className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full transition-colors ${
              shuffle ? 'text-[#f5f5f7] bg-white/12' : 'text-[#71717a] hover:text-[#e4e4e7]'
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={!currentSong}
            onClick={playPrevious}
            aria-label="Previous track"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full text-[#d4d4d8] hover:text-white disabled:opacity-35 transition-colors"
          >
            <SkipBack className="w-4.5 h-4.5 fill-current" />
          </button>

          <button
            type="button"
            disabled={!currentSong}
            onClick={togglePlayPause}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 rounded-full bg-[#f5f5f7] text-[#08080a] hover:bg-white active:scale-95 disabled:opacity-35 flex items-center justify-center transition-all shadow-md"
          >
            {isBuffering ? (
              <span className="w-4 h-4 border-2 border-[#08080a]/30 border-t-[#08080a] rounded-full animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-4.5 h-4.5 fill-current" />
            ) : (
              <Play className="w-4.5 h-4.5 fill-current ml-0.5" />
            )}
          </button>

          <button
            type="button"
            disabled={!currentSong}
            onClick={playNext}
            aria-label="Next track"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full text-[#d4d4d8] hover:text-white disabled:opacity-35 transition-colors"
          >
            <SkipForward className="w-4.5 h-4.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={cycleRepeat}
            aria-label={`Repeat mode: ${repeat}`}
            className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full transition-colors ${
              repeat !== 'off' ? 'text-[#f5f5f7] bg-white/12' : 'text-[#71717a] hover:text-[#e4e4e7]'
            }`}
          >
            {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full flex items-center gap-2.5">
          <span className="text-[11px] font-mono-nums text-[#9898a2] w-10 text-right shrink-0">
            {formatDuration(currentTime)}
          </span>
          <input
            type="range"
            aria-label="Playback progress"
            min={0}
            max={effectiveDuration || 100}
            step={0.5}
            disabled={!currentSong}
            value={currentSong ? Math.min(currentTime, effectiveDuration || 100) : 0}
            onChange={(e) => seek(Number(e.target.value))}
            className="melora-range flex-1 h-4 disabled:opacity-40"
            style={{
              background: `linear-gradient(to right, #f5f5f7 0%, #f5f5f7 ${progressPct}%, rgba(255,255,255,0.16) ${progressPct}%, rgba(255,255,255,0.16) 100%)`,
              height: '4px',
              borderRadius: '9999px',
            }}
          />
          <span className="text-[11px] font-mono-nums text-[#9898a2] w-10 shrink-0">
            {formatDuration(effectiveDuration)}
          </span>
        </div>
      </div>

      {/* Right: Lyrics, Queue, Volume, Expand */}
      <div className="flex items-center justify-end gap-2 w-[28%] min-w-[230px]">
        <button
          type="button"
          onClick={() => {
            setActivePanel(isFullPlayerOpen && activePanel === 'lyrics' ? 'none' : 'lyrics');
            setFullPlayerOpen(true);
          }}
          aria-label="Open lyrics"
          className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full transition-colors ${
            isFullPlayerOpen && activePanel === 'lyrics'
              ? 'bg-white/15 text-white'
              : 'text-[#a1a1aa] hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <Mic2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => {
            setActivePanel(isFullPlayerOpen && activePanel === 'queue' ? 'none' : 'queue');
            setFullPlayerOpen(true);
          }}
          aria-label="Open playback queue"
          className={`min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full transition-colors ${
            isFullPlayerOpen && activePanel === 'queue'
              ? 'bg-white/15 text-white'
              : 'text-[#a1a1aa] hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <ListMusic className="w-4 h-4" />
        </button>

        <VolumeControl
          volume={volume}
          isMuted={isMuted}
          onChangeVolume={setVolume}
          onToggleMute={toggleMute}
          size="compact"
        />

        <button
          type="button"
          onClick={() => {
            setActivePanel('none');
            setFullPlayerOpen(true);
          }}
          aria-label="Expand full player"
          className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full text-[#a1a1aa] hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
    </footer>
  );
}
