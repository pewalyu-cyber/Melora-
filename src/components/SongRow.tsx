import React, { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Heart,
  ListEnd,
  ListPlus,
  Mic2,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { usePlayer } from '../context/PlayerContext';
import type { DetailView, Song } from '../types/music';
import { formatDuration } from '../utils/formatters';
import { ArtworkTile } from './ArtworkTile';

interface SongRowProps {
  song: Song;
  index?: number;
  contextSongs?: Song[];
  onNavigateDetail?: (detail: DetailView) => void;
  showAlbum?: boolean;
}

export function SongRow({
  song,
  index,
  contextSongs,
  onNavigateDetail,
  showAlbum = true,
}: SongRowProps) {
  const { user, signIn } = useAuth();
  const { favoriteSongIds, toggleFavorite, userPlaylists, addSongToPlaylist } = useCatalog();
  const {
    currentSong,
    isPlaying,
    playSong,
    togglePlayPause,
    addToQueueNext,
    addToQueueEnd,
  } = usePlayer();

  const [menuOpen, setMenuOpen] = useState(false);
  const [playlistPickerOpen, setPlaylistPickerOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isCurrent = currentSong?.id === song.id;
  const isFav = favoriteSongIds.has(song.id);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setPlaylistPickerOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  const handlePlayToggle = () => {
    if (isCurrent) {
      togglePlayPause();
    } else {
      playSong(song, contextSongs);
    }
  };

  return (
    <div
      className={`group flex items-center gap-3 px-2.5 sm:px-3 py-2.5 rounded-xl transition-colors ${
        isCurrent ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
      }`}
    >
      {/* Index / Play button */}
      <button
        type="button"
        onClick={handlePlayToggle}
        aria-label={isCurrent && isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
        className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-mono-nums text-[#9898a2] hover:text-white shrink-0"
      >
        {isCurrent && isPlaying ? (
          <Pause className="w-4 h-4 text-[#f5f5f7] fill-current" />
        ) : isCurrent ? (
          <Play className="w-4 h-4 text-[#f5f5f7] fill-current" />
        ) : (
          <>
            <span className="group-hover:hidden">
              {typeof index === 'number' ? index + 1 : '•'}
            </span>
            <Play className="w-4 h-4 hidden group-hover:block text-[#f5f5f7] fill-current" />
          </>
        )}
      </button>

      {/* Artwork + Title + Artist */}
      <button
        type="button"
        onClick={handlePlayToggle}
        className="flex items-center gap-3 min-w-0 flex-1 text-left"
      >
        <ArtworkTile
          src={song.coverUrl}
          alt={song.title}
          className="w-11 h-11"
          rounded="rounded-lg"
          variant="song"
        />
        <div className="min-w-0 flex-1">
          <div
            className={`text-sm font-semibold truncate ${
              isCurrent ? 'text-white' : 'text-[#f5f5f7]'
            }`}
          >
            {song.title}
          </div>
          <div className="text-xs text-[#9898a2] truncate mt-0.5">
            {song.artistName}
            {showAlbum && song.albumTitle ? ` · ${song.albumTitle}` : ''}
          </div>
        </div>
      </button>

      {/* Duration */}
      <div className="hidden sm:block text-xs font-mono-nums text-[#71717a] w-12 text-right shrink-0">
        {formatDuration(song.duration)}
      </div>

      {/* Favorite button */}
      <button
        type="button"
        onClick={() => {
          if (!user) {
            void signIn();
            return;
          }
          void toggleFavorite(song.id);
        }}
        aria-label={isFav ? `Remove ${song.title} from favorites` : `Favorite ${song.title}`}
        className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full transition-colors shrink-0 ${
          isFav ? 'text-[#f5f5f7]' : 'text-[#71717a] hover:text-[#f5f5f7]'
        }`}
      >
        <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
      </button>

      {/* Actions Context Menu */}
      <div className="relative shrink-0" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label={`More actions for ${song.title}`}
          aria-expanded={menuOpen}
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-[#9898a2] hover:text-white hover:bg-white/[0.06] transition-colors"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>

        {menuOpen && (
          <div className="absolute right-0 top-10 z-40 w-56 rounded-2xl bg-[#18181d] border border-white/[0.1] shadow-2xl p-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                addToQueueNext(song);
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#f5f5f7] hover:bg-white/[0.08] text-left"
            >
              <ListPlus className="w-4 h-4 text-[#a1a1aa]" />
              Play Next
            </button>
            <button
              type="button"
              onClick={() => {
                addToQueueEnd(song);
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#f5f5f7] hover:bg-white/[0.08] text-left"
            >
              <ListEnd className="w-4 h-4 text-[#a1a1aa]" />
              Add to Queue
            </button>

            {onNavigateDetail && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onNavigateDetail({ type: 'artist', artistId: song.artistId });
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#f5f5f7] hover:bg-white/[0.08] text-left"
                >
                  <Mic2 className="w-4 h-4 text-[#a1a1aa]" />
                  Go to Artist
                </button>
                {song.albumId && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigateDetail({ type: 'album', albumId: song.albumId as string });
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#f5f5f7] hover:bg-white/[0.08] text-left"
                  >
                    <Disc3 className="w-4 h-4 text-[#a1a1aa]" />
                    Go to Album
                  </button>
                )}
              </>
            )}

            <div className="my-1 border-t border-white/[0.08]" />

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  void signIn();
                  setMenuOpen(false);
                  return;
                }
                setPlaylistPickerOpen((p) => !p);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[#f5f5f7] hover:bg-white/[0.08] text-left"
            >
              <Plus className="w-4 h-4 text-[#a1a1aa]" />
              Add to Playlist
            </button>

            {playlistPickerOpen && (
              <div className="mt-1 pt-1 border-t border-white/[0.08] max-h-40 overflow-y-auto space-y-0.5">
                {userPlaylists.length > 0 ? (
                  userPlaylists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        void addSongToPlaylist(pl.id, song.id);
                        setMenuOpen(false);
                        setPlaylistPickerOpen(false);
                      }}
                      className="w-full px-3 py-1.5 rounded-lg text-left text-[#d4d4d8] hover:bg-white/[0.08] truncate"
                    >
                      {pl.title}
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-1.5 text-[#71717a]">No personal playlists yet</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
