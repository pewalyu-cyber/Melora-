import React, { useMemo, useState } from 'react';
import { Disc3, Play } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { usePlayer } from '../context/PlayerContext';
import type { DetailView } from '../types/music';
import { ArtworkTile } from '../components/ArtworkTile';
import { SongRow } from '../components/SongRow';

interface ExploreViewProps {
  onNavigateDetail: (detail: DetailView) => void;
}

export function ExploreView({ onNavigateDetail }: ExploreViewProps) {
  const { songs, albums, playlists } = useCatalog();
  const { playSong } = usePlayer();
  const [selectedGenre, setSelectedGenre] = useState<string>('All');

  const genres = useMemo(() => {
    const set = new Set<string>();
    for (const s of songs) {
      if (s.genre) set.add(s.genre);
    }
    for (const a of albums) {
      if (a.genre) set.add(a.genre);
    }
    return ['All', ...Array.from(set).sort()];
  }, [songs, albums]);

  const filteredSongs = useMemo(() => {
    if (selectedGenre === 'All') return songs;
    return songs.filter((s) => s.genre === selectedGenre);
  }, [songs, selectedGenre]);

  const filteredAlbums = useMemo(() => {
    if (selectedGenre === 'All') return albums;
    return albums.filter((a) => a.genre === selectedGenre);
  }, [albums, selectedGenre]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f5f7]">Explore</h1>
        <p className="text-sm text-[#9898a2] mt-1">
          Discover releases, curated collections, and genres across MELORA.
        </p>
      </div>

      {/* Editorial Atmospheric Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#111115] border border-white/[0.08] h-48 sm:h-56 flex items-end">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(228,228,231,0.16),transparent_50%),radial-gradient(circle_at_25%_75%,rgba(113,113,122,0.15),transparent_55%),linear-gradient(125deg,#18181e_0%,#0c0c10_65%,#08080a_100%)]"
        >
          <div className="absolute right-10 top-6 w-44 h-44 rounded-full border border-white/[0.07]" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/55 to-transparent" />
        <div className="relative z-10 p-6 flex flex-wrap items-end justify-between gap-4 w-full">
          <div>
            <div className="text-xs font-medium tracking-[0.14em] uppercase text-[#d4d4d8]">
              Curated Soundscapes
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#f5f5f7] mt-1">
              Studio Masters & New Arrivals
            </h2>
          </div>
          {filteredSongs.length > 0 && (
            <button
              type="button"
              onClick={() => playSong(filteredSongs[0], filteredSongs)}
              className="px-4 py-2 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Play All
            </button>
          )}
        </div>
      </div>

      {/* Genre Segmented Filter */}
      {genres.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setSelectedGenre(g)}
              className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedGenre === g
                  ? 'bg-[#f5f5f7] text-[#08080a]'
                  : 'bg-white/[0.06] text-[#d4d4d8] hover:bg-white/[0.12]'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      )}

      {/* Releases Grid */}
      {filteredAlbums.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold tracking-tight">Releases</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {filteredAlbums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => onNavigateDetail({ type: 'album', albumId: album.id })}
                className="group text-left focus-visible:outline-none"
              >
                <ArtworkTile
                  src={album.coverUrl}
                  alt={album.title}
                  className="w-full aspect-square group-hover:scale-[1.02] transition-transform"
                  rounded="rounded-2xl"
                  variant="album"
                />
                <div className="mt-2.5 text-sm font-semibold text-[#f5f5f7] truncate">
                  {album.title}
                </div>
                <div className="text-xs text-[#9898a2] truncate mt-0.5">{album.artistName}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Curated Playlists */}
      {playlists.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold tracking-tight">Public Playlists</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {playlists.map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => onNavigateDetail({ type: 'playlist', playlistId: pl.id })}
                className="group text-left focus-visible:outline-none"
              >
                <ArtworkTile
                  src={pl.coverUrl}
                  alt={pl.title}
                  className="w-full aspect-square group-hover:scale-[1.02] transition-transform"
                  rounded="rounded-2xl"
                  variant="playlist"
                />
                <div className="mt-2.5 text-sm font-semibold text-[#f5f5f7] truncate">
                  {pl.title}
                </div>
                <div className="text-xs text-[#9898a2] truncate mt-0.5">
                  {pl.ownerName} · {pl.songIds.length} tracks
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Track Directory */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold tracking-tight">Catalog Tracks</h2>
        {filteredSongs.length > 0 ? (
          <div className="divide-y divide-white/[0.04]">
            {filteredSongs.map((song, idx) => (
              <SongRow
                key={song.id}
                song={song}
                index={idx}
                contextSongs={filteredSongs}
                onNavigateDetail={onNavigateDetail}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-8 text-center">
            <Disc3 className="w-8 h-8 text-[#71717a] mx-auto mb-2" />
            <p className="text-sm text-[#9898a2]">
              No tracks match this view yet. Published tracks will appear here automatically.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
