import React from 'react';
import { ChevronRight, Compass, Play, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { usePlayer } from '../context/PlayerContext';
import type { Album, Artist, DetailView, NavSection, Playlist, Song } from '../types/music';
import { formatDuration, getTimeOfDayGreeting } from '../utils/formatters';
import { ArtworkTile } from '../components/ArtworkTile';

interface HomeViewProps {
  onNavigateSection: (section: NavSection) => void;
  onNavigateDetail: (detail: DetailView) => void;
}

function HorizontalSection({
  title,
  actionLabel,
  onAction,
  children,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#f5f5f7]">
          {title}
        </h2>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="text-xs font-medium text-[#a1a1aa] hover:text-white flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{actionLabel}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory">
        {children}
      </div>
    </section>
  );
}

function SongCard({ song, context }: { song: Song; context: Song[] }) {
  const { playSong } = usePlayer();
  return (
    <button
      type="button"
      onClick={() => playSong(song, context)}
      className="group w-44 sm:w-48 shrink-0 snap-start text-left focus-visible:outline-none"
    >
      <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-[#141418]">
        <ArtworkTile
          src={song.coverUrl}
          alt={song.title}
          className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
          rounded="rounded-2xl"
          variant="song"
        />
        <div className="absolute right-2.5 bottom-2.5 w-9 h-9 rounded-full bg-[#f5f5f7] text-[#08080a] flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all shadow-lg">
          <Play className="w-4 h-4 fill-current ml-0.5" />
        </div>
      </div>
      <div className="mt-2.5 text-sm font-semibold text-[#f5f5f7] truncate">{song.title}</div>
      <div className="text-xs text-[#9898a2] truncate mt-0.5">
        {song.artistName}
        {song.duration > 0 ? ` · ${formatDuration(song.duration)}` : ''}
      </div>
    </button>
  );
}

function AlbumCard({
  album,
  onOpen,
}: {
  album: Album;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group w-44 sm:w-48 shrink-0 snap-start text-left focus-visible:outline-none"
    >
      <ArtworkTile
        src={album.coverUrl}
        alt={album.title}
        className="w-full aspect-square group-hover:scale-[1.02] transition-transform duration-300"
        rounded="rounded-2xl"
        variant="album"
      />
      <div className="mt-2.5 text-sm font-semibold text-[#f5f5f7] truncate">{album.title}</div>
      <div className="text-xs text-[#9898a2] truncate mt-0.5">
        {album.artistName} · {album.releaseType.toUpperCase()}
      </div>
    </button>
  );
}

function ArtistCard({
  artist,
  onOpen,
}: {
  artist: Artist;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group w-36 sm:w-40 shrink-0 snap-start text-center focus-visible:outline-none"
    >
      <ArtworkTile
        src={artist.imageUrl}
        alt={artist.name}
        className="w-36 h-36 sm:w-40 sm:h-40 mx-auto group-hover:scale-[1.02] transition-transform duration-300"
        rounded="rounded-full"
        variant="artist"
      />
      <div className="mt-3 text-sm font-semibold text-[#f5f5f7] truncate">{artist.name}</div>
      <div className="text-xs text-[#9898a2] truncate mt-0.5">{artist.genre || 'Artist'}</div>
    </button>
  );
}

function PlaylistCard({
  playlist,
  onOpen,
}: {
  playlist: Playlist;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group w-44 sm:w-48 shrink-0 snap-start text-left focus-visible:outline-none"
    >
      <ArtworkTile
        src={playlist.coverUrl}
        alt={playlist.title}
        className="w-full aspect-square group-hover:scale-[1.02] transition-transform duration-300"
        rounded="rounded-2xl"
        variant="playlist"
      />
      <div className="mt-2.5 text-sm font-semibold text-[#f5f5f7] truncate">{playlist.title}</div>
      <div className="text-xs text-[#9898a2] truncate mt-0.5">
        {playlist.ownerName} · {playlist.songIds.length} tracks
      </div>
    </button>
  );
}

export function HomeView({ onNavigateSection, onNavigateDetail }: HomeViewProps) {
  const { user, isAdmin } = useAuth();
  const {
    songs,
    artists,
    albums,
    allAccessiblePlaylists,
    history,
    homepageConfig,
    favoriteSongIds,
    loading,
  } = useCatalog();
  const { playSong } = usePlayer();

  const greeting = getTimeOfDayGreeting();
  const firstName = user?.displayName?.split(' ')[0];

  const songById = new Map(songs.map((s) => [s.id, s]));

  // Derive section collections from live Firestore catalog
  const recentlyPlayedSongs: Song[] = [];
  const seenRecent = new Set<string>();
  for (const h of history) {
    const found = songById.get(h.songId);
    if (found && !seenRecent.has(found.id)) {
      seenRecent.add(found.id);
      recentlyPlayedSongs.push(found);
    }
  }

  const featuredSongs =
    homepageConfig?.featuredSongIds && homepageConfig.featuredSongIds.length > 0
      ? homepageConfig.featuredSongIds.map((id) => songById.get(id)).filter((s): s is Song => Boolean(s))
      : songs.filter((s) => s.featured);

  const trendingSongs = songs.filter((s) => s.trending);
  const popularThisWeek = [...songs].sort((a, b) => b.playCount - a.playCount).slice(0, 12);
  const madeForYouSongs = songs.filter((s) => favoriteSongIds.has(s.id) || s.featured).slice(0, 12);
  const newReleases = [...albums].sort((a, b) =>
    (b.releaseDate || '').localeCompare(a.releaseDate || ''),
  );
  const popularAlbums = albums.filter((a) => a.featured).length > 0 ? albums.filter((a) => a.featured) : albums;
  const featuredArtists =
    artists.filter((a) => a.featured).length > 0 ? artists.filter((a) => a.featured) : artists;
  const recommendedPlaylists = allAccessiblePlaylists.filter((p) => p.isRecommended || p.isOfficial);

  const heroSong = homepageConfig?.heroFeaturedSongId
    ? songById.get(homepageConfig.heroFeaturedSongId)
    : featuredSongs[0] || songs[0];

  const hasCatalog = songs.length > 0 || albums.length > 0 || artists.length > 0;

  return (
    <div className="space-y-10">
      {/* Greeting Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#f5f5f7]">
            {firstName ? `${greeting}, ${firstName}` : greeting}
          </h1>
          <p className="text-sm text-[#9898a2] mt-1">
            MELORA Spatial Audio · Lossless Dark Edition
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigateSection('admin')}
            className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#f5f5f7] flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <ShieldCheck className="w-4 h-4" />
            Manage Catalog
          </button>
        )}
      </div>

      {/* Featured Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[#111115] border border-white/[0.08] min-h-[260px] sm:min-h-[320px] flex items-end">
        {heroSong?.coverUrl ? (
          <img
            src={heroSong.coverUrl}
            alt={homepageConfig?.heroTitle || 'MELORA Featured Spotlight'}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_25%,rgba(245,245,247,0.16),transparent_52%),radial-gradient(circle_at_20%_85%,rgba(161,161,170,0.12),transparent_48%),linear-gradient(135deg,#17171c_0%,#0b0b0f_58%,#08080a_100%)]"
          >
            <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full border border-white/[0.07]" />
            <div className="absolute -right-12 -top-12 w-72 h-72 rounded-full border border-white/[0.05]" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/65 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#08080a]/85 via-[#08080a]/30 to-transparent" />

        <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-3">
          <div className="text-xs font-medium tracking-[0.16em] uppercase text-[#d4d4d8]">
            {heroSong ? 'Featured Release' : 'MELORA'}
          </div>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#f5f5f7] [text-wrap:balance]">
            {homepageConfig?.heroTitle || heroSong?.title || 'Feel Every Beat in Pure Clarity'}
          </h2>
          <p className="text-sm sm:text-base text-[#d4d4d8]/90 max-w-xl">
            {homepageConfig?.heroSubtitle ||
              (heroSong
                ? `${heroSong.artistName}${heroSong.albumTitle ? ` · ${heroSong.albumTitle}` : ''}`
                : 'Stream curated releases, build personal playlists, and experience uninterrupted high-resolution playback.')}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            {heroSong ? (
              <button
                type="button"
                onClick={() => playSong(heroSong, songs)}
                className="px-5 py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white active:scale-[0.98] transition-all flex items-center gap-2 whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Now
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateSection(isAdmin ? 'admin' : 'explore')}
                className="px-5 py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white active:scale-[0.98] transition-all flex items-center gap-2 whitespace-nowrap"
              >
                <Compass className="w-4 h-4" />
                {isAdmin ? 'Upload First Track' : 'Explore MELORA'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Loading Skeletons */}
      {loading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-2.5 animate-pulse">
              <div className="aspect-square rounded-2xl bg-white/[0.06]" />
              <div className="h-3.5 w-3/4 rounded bg-white/[0.06]" />
              <div className="h-3 w-1/2 rounded bg-white/[0.04]" />
            </div>
          ))}
        </div>
      )}

      {/* Empty Catalog State (no synthetic songs added) */}
      {!loading && !hasCatalog && (
        <section className="rounded-3xl bg-[#111115] border border-white/[0.08] p-8 sm:p-10 text-center space-y-3">
          <h3 className="font-display text-xl font-semibold text-[#f5f5f7]">
            Your MELORA catalog is ready for releases
          </h3>
          <p className="text-sm text-[#9898a2] max-w-lg mx-auto">
            No songs, artists, or albums have been published yet. Administrators can upload audio
            tracks to Cloudflare R2 and publish artist/album metadata directly from the Admin
            Dashboard.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            {isAdmin ? (
              <button
                type="button"
                onClick={() => onNavigateSection('admin')}
                className="px-5 py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white transition-colors"
              >
                Open Admin Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigateSection('playlists')}
                className="px-5 py-2.5 rounded-xl bg-white/[0.08] text-[#f5f5f7] text-sm font-medium hover:bg-white/[0.14] transition-colors"
              >
                View Playlists
              </button>
            )}
          </div>
        </section>
      )}

      {/* Populated Sections */}
      {recentlyPlayedSongs.length > 0 && (
        <HorizontalSection
          title="Recently Played"
          actionLabel="See All"
          onAction={() => onNavigateSection('recently-played')}
        >
          {recentlyPlayedSongs.map((song) => (
            <SongCard key={song.id} song={song} context={recentlyPlayedSongs} />
          ))}
        </HorizontalSection>
      )}

      {madeForYouSongs.length > 0 && (
        <HorizontalSection title="Made For You">
          {madeForYouSongs.map((song) => (
            <SongCard key={song.id} song={song} context={madeForYouSongs} />
          ))}
        </HorizontalSection>
      )}

      {trendingSongs.length > 0 && (
        <HorizontalSection
          title="Trending Songs"
          actionLabel="Explore"
          onAction={() => onNavigateSection('explore')}
        >
          {trendingSongs.map((song) => (
            <SongCard key={song.id} song={song} context={trendingSongs} />
          ))}
        </HorizontalSection>
      )}

      {popularAlbums.length > 0 && (
        <HorizontalSection
          title="Popular Albums"
          actionLabel="All Albums"
          onAction={() => onNavigateSection('albums')}
        >
          {popularAlbums.map((album) => (
            <AlbumCard
              key={album.id}
              album={album}
              onOpen={() => onNavigateDetail({ type: 'album', albumId: album.id })}
            />
          ))}
        </HorizontalSection>
      )}

      {newReleases.length > 0 && (
        <HorizontalSection
          title="New Releases"
          actionLabel="All Albums"
          onAction={() => onNavigateSection('albums')}
        >
          {newReleases.map((album) => (
            <AlbumCard
              key={album.id}
              album={album}
              onOpen={() => onNavigateDetail({ type: 'album', albumId: album.id })}
            />
          ))}
        </HorizontalSection>
      )}

      {featuredArtists.length > 0 && (
        <HorizontalSection
          title="Featured Artists"
          actionLabel="All Artists"
          onAction={() => onNavigateSection('artists')}
        >
          {featuredArtists.map((artist) => (
            <ArtistCard
              key={artist.id}
              artist={artist}
              onOpen={() => onNavigateDetail({ type: 'artist', artistId: artist.id })}
            />
          ))}
        </HorizontalSection>
      )}

      {recommendedPlaylists.length > 0 && (
        <HorizontalSection
          title="Recommended Playlists"
          actionLabel="Playlists"
          onAction={() => onNavigateSection('playlists')}
        >
          {recommendedPlaylists.map((pl) => (
            <PlaylistCard
              key={pl.id}
              playlist={pl}
              onOpen={() => onNavigateDetail({ type: 'playlist', playlistId: pl.id })}
            />
          ))}
        </HorizontalSection>
      )}

      {popularThisWeek.length > 0 && (
        <HorizontalSection title="Popular This Week">
          {popularThisWeek.map((song) => (
            <SongCard key={song.id} song={song} context={popularThisWeek} />
          ))}
        </HorizontalSection>
      )}
    </div>
  );
}
