import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Heart,
  Info,
  ListMusic,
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
import { usePlayer, type PlayerDrawerPanel } from '../context/PlayerContext';
import type { DetailView } from '../types/music';
import { formatBytes, formatDuration } from '../utils/formatters';
import { ArtworkTile } from './ArtworkTile';
import { LyricsView } from './LyricsView';
import { QueuePanel } from './QueuePanel';
import { VolumeControl } from './VolumeControl';

interface FullPlayerModalProps {
  onNavigateDetail: (detail: DetailView) => void;
}

export function FullPlayerModal({ onNavigateDetail }: FullPlayerModalProps) {
  const { user, signIn } = useAuth();
  const { favoriteSongIds, toggleFavorite } = useCatalog();
  const {
    currentSong,
    isPlaying,
    isBuffering,
    audioError,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    isFullPlayerOpen,
    activePanel,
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

  const toggleDrawer = (panel: PlayerDrawerPanel) => {
    setActivePanel(activePanel === panel ? 'none' : panel);
  };

  const navigateAndClose = (detail: DetailView) => {
    setFullPlayerOpen(false);
    onNavigateDetail(detail);
  };

  return (
    <AnimatePresence>
      {isFullPlayerOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Full screen music player"
          initial={{ y: '100%', opacity: 0.85 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: '100%', opacity: 0.85 }}
          transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.45 }}
          onDragEnd={(_event, info) => {
            if (info.offset.y > 120 || info.velocity.y > 600) {
              setFullPlayerOpen(false);
            }
          }}
          className="fixed inset-0 z-50 bg-[#08080a] text-[#f5f5f7] flex flex-col overflow-hidden"
        >
          {/* Monochrome Artwork Blurred Ambient Backdrop */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {currentSong?.coverUrl ? (
              <img
                src={currentSong.coverUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover grayscale opacity-35 blur-3xl scale-125"
              />
            ) : (
              <div className="w-full h-full bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.1),transparent_55%),radial-gradient(circle_at_75%_80%,rgba(161,161,170,0.08),transparent_50%)]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-[#08080a]/75 via-[#08080a]/80 to-[#08080a]" />
          </div>

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between px-5 sm:px-8 pt-4 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => setFullPlayerOpen(false)}
              aria-label="Minimize player"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-[#f5f5f7] transition-colors"
            >
              <ChevronDown className="w-5 h-5" />
            </button>

            <div className="text-center">
              <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-1.5 md:hidden" />
              <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#a1a1aa]">
                Now Playing
              </span>
            </div>

            <div className="w-10" aria-hidden="true" />
          </div>

          {/* Main Body */}
          <div className="relative z-10 flex-1 overflow-hidden px-5 sm:px-10 py-3 flex flex-col lg:flex-row items-center justify-center gap-8 max-w-6xl w-full mx-auto">
            {/* Left / Center Player Column */}
            <div
              className={`flex flex-col items-center justify-between w-full max-w-md h-full max-h-[680px] py-2 ${
                activePanel !== 'none' ? 'hidden lg:flex' : 'flex'
              }`}
            >
              {/* Artwork */}
              <div className="w-full flex items-center justify-center py-2">
                <ArtworkTile
                  src={currentSong?.coverUrl}
                  alt={currentSong?.title || 'No track selected'}
                  className="w-64 h-64 sm:w-80 sm:h-80 shadow-[0_24px_60px_rgba(0,0,0,0.8)]"
                  rounded="rounded-3xl"
                  variant="song"
                />
              </div>

              {/* Track Meta + Favorite */}
              <div className="w-full flex items-start justify-between gap-4 pt-3">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-[#f5f5f7] truncate">
                    {currentSong?.title || 'No Track Selected'}
                  </h2>
                  {currentSong ? (
                    <div className="flex flex-wrap items-center gap-1.5 text-sm text-[#a1a1aa] mt-1">
                      <button
                        type="button"
                        onClick={() =>
                          navigateAndClose({ type: 'artist', artistId: currentSong.artistId })
                        }
                        className="hover:text-white hover:underline truncate"
                      >
                        {currentSong.artistName}
                      </button>
                      {currentSong.albumTitle && currentSong.albumId && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              navigateAndClose({
                                type: 'album',
                                albumId: currentSong.albumId as string,
                              })
                            }
                            className="hover:text-white hover:underline truncate"
                          >
                            {currentSong.albumTitle}
                          </button>
                        </>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-[#71717a] mt-1">
                      Select any song from your library or catalog.
                    </p>
                  )}
                </div>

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
                    aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-white/[0.08] hover:bg-white/[0.14] transition-colors shrink-0 ${
                      isFav ? 'text-[#f5f5f7]' : 'text-[#9898a2]'
                    }`}
                  >
                    <Heart className={`w-5 h-5 ${isFav ? 'fill-current' : ''}`} />
                  </button>
                )}
              </div>

              {audioError && (
                <div className="w-full mt-2 px-3 py-2 rounded-xl bg-white/[0.07] border border-white/10 text-xs text-[#d4d4d8] text-center">
                  {audioError}
                </div>
              )}

              {/* Progress Scrubber */}
              <div className="w-full space-y-1.5 pt-3">
                <input
                  type="range"
                  aria-label="Seek playback position"
                  min={0}
                  max={effectiveDuration || 100}
                  step={0.5}
                  disabled={!currentSong}
                  value={currentSong ? Math.min(currentTime, effectiveDuration || 100) : 0}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="melora-range w-full disabled:opacity-40"
                  style={{
                    background: `linear-gradient(to right, #f5f5f7 0%, #f5f5f7 ${progressPct}%, rgba(255,255,255,0.18) ${progressPct}%, rgba(255,255,255,0.18) 100%)`,
                    height: '5px',
                    borderRadius: '9999px',
                  }}
                />
                <div className="flex items-center justify-between text-[11px] font-mono-nums text-[#9898a2]">
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(effectiveDuration)}</span>
                </div>
              </div>

              {/* Transport Controls */}
              <div className="w-full flex items-center justify-between py-2">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
                  aria-pressed={shuffle}
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full transition-colors ${
                    shuffle ? 'bg-white/15 text-white' : 'text-[#9898a2] hover:text-white'
                  }`}
                >
                  <Shuffle className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  disabled={!currentSong}
                  onClick={playPrevious}
                  aria-label="Previous track"
                  className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-full text-[#f5f5f7] hover:bg-white/[0.08] disabled:opacity-35 transition-colors"
                >
                  <SkipBack className="w-6 h-6 fill-current" />
                </button>

                <button
                  type="button"
                  disabled={!currentSong}
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-16 h-16 rounded-full bg-[#f5f5f7] text-[#08080a] hover:bg-white active:scale-95 disabled:opacity-35 flex items-center justify-center transition-all shadow-2xl"
                >
                  {isBuffering ? (
                    <span className="w-6 h-6 border-2 border-[#08080a]/30 border-t-[#08080a] rounded-full animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-7 h-7 fill-current" />
                  ) : (
                    <Play className="w-7 h-7 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={!currentSong}
                  onClick={playNext}
                  aria-label="Next track"
                  className="min-w-[48px] min-h-[48px] flex items-center justify-center rounded-full text-[#f5f5f7] hover:bg-white/[0.08] disabled:opacity-35 transition-colors"
                >
                  <SkipForward className="w-6 h-6 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label={`Repeat mode: ${repeat}`}
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full transition-colors ${
                    repeat !== 'off' ? 'bg-white/15 text-white' : 'text-[#9898a2] hover:text-white'
                  }`}
                >
                  {repeat === 'one' ? (
                    <Repeat1 className="w-5 h-5" />
                  ) : (
                    <Repeat className="w-5 h-5" />
                  )}
                </button>
              </div>

              {/* Volume */}
              <div className="w-full pt-1">
                <VolumeControl
                  volume={volume}
                  isMuted={isMuted}
                  onChangeVolume={setVolume}
                  onToggleMute={toggleMute}
                  size="expanded"
                />
              </div>
            </div>

            {/* Right / Overlay Secondary Panel (Lyrics, Queue, Track Info) */}
            {activePanel !== 'none' && (
              <div className="w-full lg:w-[460px] h-full max-h-[640px] rounded-3xl bg-white/[0.05] backdrop-blur-2xl border border-white/[0.08] p-5 flex flex-col overflow-hidden">
                {activePanel === 'lyrics' && (
                  <LyricsView
                    lyricsText={currentSong?.lyricsText}
                    currentTime={currentTime}
                    onSeek={seek}
                  />
                )}
                {activePanel === 'queue' && <QueuePanel />}
                {activePanel === 'info' && (
                  <div className="space-y-4 overflow-y-auto melora-scroll py-2">
                    <h3 className="font-display text-base font-bold text-[#f5f5f7]">
                      Track Information
                    </h3>
                    {currentSong ? (
                      <dl className="divide-y divide-white/[0.07] text-sm">
                        <InfoRow label="Title" value={currentSong.title} />
                        <InfoRow label="Artist" value={currentSong.artistName} />
                        <InfoRow label="Album" value={currentSong.albumTitle || 'Single'} />
                        <InfoRow label="Genre" value={currentSong.genre || 'Unclassified'} />
                        <InfoRow
                          label="Release Date"
                          value={currentSong.releaseDate || 'Not specified'}
                        />
                        <InfoRow
                          label="Duration"
                          value={formatDuration(currentSong.duration)}
                        />
                        <InfoRow label="Format" value={currentSong.mimeType || 'Audio Stream'} />
                        <InfoRow
                          label="File Size"
                          value={
                            currentSong.fileSizeBytes > 0
                              ? formatBytes(currentSong.fileSizeBytes)
                              : 'Stream'
                          }
                        />
                      </dl>
                    ) : (
                      <p className="text-xs text-[#9898a2]">
                        Select a track to inspect audio metadata.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Panel Switcher */}
          <div className="relative z-10 flex items-center justify-center gap-3 px-6 py-4 pb-safe shrink-0">
            <button
              type="button"
              onClick={() => toggleDrawer('lyrics')}
              className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors ${
                activePanel === 'lyrics'
                  ? 'bg-[#f5f5f7] text-[#08080a]'
                  : 'bg-white/[0.08] text-[#e4e4e7] hover:bg-white/[0.14]'
              }`}
            >
              <Mic2 className="w-3.5 h-3.5" />
              Lyrics
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('queue')}
              className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors ${
                activePanel === 'queue'
                  ? 'bg-[#f5f5f7] text-[#08080a]'
                  : 'bg-white/[0.08] text-[#e4e4e7] hover:bg-white/[0.14]'
              }`}
            >
              <ListMusic className="w-3.5 h-3.5" />
              Queue
            </button>

            <button
              type="button"
              onClick={() => toggleDrawer('info')}
              className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors ${
                activePanel === 'info'
                  ? 'bg-[#f5f5f7] text-[#08080a]'
                  : 'bg-white/[0.08] text-[#e4e4e7] hover:bg-white/[0.14]'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              Track Info
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-xs text-[#9898a2]">{label}</dt>
      <dd className="text-xs font-medium text-[#f5f5f7] text-right truncate">{value}</dd>
    </div>
  );
}
