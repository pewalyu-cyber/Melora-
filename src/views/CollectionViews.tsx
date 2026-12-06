import React, { useState } from 'react';
import { Clock, Disc3, Heart, ListMusic, Mic2, Play, Plus, Shuffle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { usePlayer } from '../context/PlayerContext';
import type { DetailView, ReleaseType } from '../types/music';
import { ArtworkTile } from '../components/ArtworkTile';
import { SongRow } from '../components/SongRow';

interface CollectionProps {
  onNavigateDetail: (detail: DetailView) => void;
}

export function PlaylistsView({ onNavigateDetail }: CollectionProps) {
  const { user, signIn } = useAuth();
  const { allAccessiblePlaylists, createPlaylist } = useCatalog();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createPlaylist(title, description, isPublic);
    setTitle('');
    setDescription('');
    setCreating(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f5f7]">Playlists</h1>
          <p className="text-sm text-[#9898a2] mt-1">
            Official MELORA collections and your personal playlists.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!user) {
              void signIn();
              return;
            }
            setCreating((prev) => !prev);
          }}
          className="px-4 py-2 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold hover:bg-white transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Create Playlist
        </button>
      </div>

      {creating && user && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="rounded-2xl bg-[#141418] border border-white/[0.08] p-5 space-y-3 max-w-lg"
        >
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Playlist name"
            className="w-full h-10 px-3.5 rounded-xl bg-[#0b0b0e] border border-white/10 text-sm text-[#f5f5f7] placeholder:text-[#71717a] focus:outline-none"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            className="w-full h-10 px-3.5 rounded-xl bg-[#0b0b0e] border border-white/10 text-sm text-[#f5f5f7] placeholder:text-[#71717a] focus:outline-none"
          />
          <label className="flex items-center gap-2 text-xs text-[#d4d4d8] cursor-pointer">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="rounded"
            />
            Make playlist public
          </label>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold"
            >
              Save Playlist
            </button>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-4 py-2 rounded-xl bg-white/[0.06] text-[#d4d4d8] text-xs font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {allAccessiblePlaylists.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {allAccessiblePlaylists.map((pl) => (
            <button
              key={pl.id}
              type="button"
              onClick={() => onNavigateDetail({ type: 'playlist', playlistId: pl.id })}
              className="text-left group"
            >
              <ArtworkTile
                src={pl.coverUrl}
                alt={pl.title}
                className="w-full aspect-square group-hover:scale-[1.02] transition-transform"
                rounded="rounded-2xl"
                variant="playlist"
              />
              <div className="mt-2.5 text-sm font-semibold text-[#f5f5f7] truncate">{pl.title}</div>
              <div className="text-xs text-[#9898a2] truncate">
                {pl.isOfficial ? 'MELORA Editorial' : pl.ownerName} · {pl.songIds.length} tracks
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-10 text-center space-y-2">
          <ListMusic className="w-7 h-7 text-[#71717a] mx-auto" />
          <h3 className="text-base font-semibold text-[#f5f5f7]">No playlists available yet</h3>
          <p className="text-sm text-[#9898a2]">
            Create a personal playlist or wait for official MELORA playlists to be published.
          </p>
        </div>
      )}
    </div>
  );
}

export function ArtistsView({ onNavigateDetail }: CollectionProps) {
  const { artists } = useCatalog();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f5f7]">Artists</h1>
        <p className="text-sm text-[#9898a2] mt-1">Explore artist profiles and discographies.</p>
      </div>

      {artists.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-5">
          {artists.map((artist) => (
            <button
              key={artist.id}
              type="button"
              onClick={() => onNavigateDetail({ type: 'artist', artistId: artist.id })}
              className="text-center group"
            >
              <ArtworkTile
                src={artist.imageUrl}
                alt={artist.name}
                className="w-36 h-36 mx-auto group-hover:scale-[1.03] transition-transform"
                rounded="rounded-full"
                variant="artist"
              />
              <div className="mt-3 text-sm font-semibold text-[#f5f5f7] truncate">{artist.name}</div>
              <div className="text-xs text-[#9898a2] truncate">
                {artist.genre || 'Artist'} · {artist.followersCount.toLocaleString()} followers
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-10 text-center space-y-2">
          <Mic2 className="w-7 h-7 text-[#71717a] mx-auto" />
          <h3 className="text-base font-semibold text-[#f5f5f7]">No artists published yet</h3>
          <p className="text-sm text-[#9898a2]">
            Artists added in the Admin Dashboard will appear here.
          </p>
        </div>
      )}
    </div>
  );
}

export function AlbumsView({ onNavigateDetail }: CollectionProps) {
  const { albums } = useCatalog();
  const [filter, setFilter] = useState<'all' | ReleaseType>('all');

  const filtered = filter === 'all' ? albums : albums.filter((a) => a.releaseType === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f5f7]">Albums</h1>
          <p className="text-sm text-[#9898a2] mt-1">Albums, EPs, and singles.</p>
        </div>
        <div className="flex items-center gap-2">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'album', label: 'Albums' },
              { id: 'ep', label: 'EPs' },
              { id: 'single', label: 'Singles' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                filter === item.id
                  ? 'bg-[#f5f5f7] text-[#08080a]'
                  : 'bg-white/[0.06] text-[#d4d4d8] hover:bg-white/[0.12]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
          {filtered.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => onNavigateDetail({ type: 'album', albumId: album.id })}
              className="text-left group"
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
              <div className="text-xs text-[#9898a2] truncate">
                {album.artistName} · {album.releaseType.toUpperCase()}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-10 text-center space-y-2">
          <Disc3 className="w-7 h-7 text-[#71717a] mx-auto" />
          <h3 className="text-base font-semibold text-[#f5f5f7]">No releases found</h3>
          <p className="text-sm text-[#9898a2]">
            Albums and singles published by the studio will appear here.
          </p>
        </div>
      )}
    </div>
  );
}

export function RecentlyPlayedView({ onNavigateDetail }: CollectionProps) {
  const { user, signIn } = useAuth();
  const { songs, history } = useCatalog();
  const { playSong } = usePlayer();

  const songMap = new Map(songs.map((s) => [s.id, s]));
  const recentSongs = history
    .map((h) => songMap.get(h.songId))
    .filter((s, i, arr): s is NonNullable<typeof s> => Boolean(s) && arr.findIndex((x) => x?.id === s?.id) === i);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f5f7]">
            Recently Played
          </h1>
          <p className="text-sm text-[#9898a2] mt-1">Jump right back into your latest tracks.</p>
        </div>
        {recentSongs.length > 0 && (
          <button
            type="button"
            onClick={() => playSong(recentSongs[0], recentSongs)}
            className="px-4 py-2 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold flex items-center gap-1.5"
          >
            <Play className="w-4 h-4 fill-current" />
            Play All
          </button>
        )}
      </div>

      {!user ? (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-10 text-center space-y-3">
          <Clock className="w-7 h-7 text-[#71717a] mx-auto" />
          <p className="text-sm text-[#9898a2]">Sign in to track your recently played songs.</p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="px-4 py-2 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold"
          >
            Sign in with Google
          </button>
        </div>
      ) : recentSongs.length > 0 ? (
        <div className="divide-y divide-white/[0.04]">
          {recentSongs.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              contextSongs={recentSongs}
              onNavigateDetail={onNavigateDetail}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-10 text-center space-y-2">
          <Clock className="w-7 h-7 text-[#71717a] mx-auto" />
          <h3 className="text-base font-semibold text-[#f5f5f7]">Nothing played recently</h3>
          <p className="text-sm text-[#9898a2]">Start playing any track to build your history.</p>
        </div>
      )}
    </div>
  );
}

export function FavoritesView({ onNavigateDetail }: CollectionProps) {
  const { user, signIn } = useAuth();
  const { songs, favoriteSongIds } = useCatalog();
  const { playSong, shuffle, toggleShuffle } = usePlayer();

  const favoriteSongs = songs.filter((s) => favoriteSongIds.has(s.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f5f7]">
            Favorites
          </h1>
          <p className="text-sm text-[#9898a2] mt-1">
            {favoriteSongs.length} saved {favoriteSongs.length === 1 ? 'song' : 'songs'}
          </p>
        </div>
        {favoriteSongs.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playSong(favoriteSongs[0], favoriteSongs)}
              className="px-4 py-2 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold flex items-center gap-1.5"
            >
              <Play className="w-4 h-4 fill-current" />
              Play All
            </button>
            <button
              type="button"
              onClick={() => {
                if (!shuffle) toggleShuffle();
                playSong(favoriteSongs[0], favoriteSongs);
              }}
              className="px-4 py-2 rounded-xl bg-white/[0.08] text-[#f5f5f7] text-xs font-medium flex items-center gap-1.5"
            >
              <Shuffle className="w-4 h-4" />
              Shuffle
            </button>
          </div>
        )}
      </div>

      {!user ? (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-10 text-center space-y-3">
          <Heart className="w-7 h-7 text-[#71717a] mx-auto" />
          <p className="text-sm text-[#9898a2]">Sign in to access your favorite songs.</p>
          <button
            type="button"
            onClick={() => void signIn()}
            className="px-4 py-2 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold"
          >
            Sign in with Google
          </button>
        </div>
      ) : favoriteSongs.length > 0 ? (
        <div className="divide-y divide-white/[0.04]">
          {favoriteSongs.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              contextSongs={favoriteSongs}
              onNavigateDetail={onNavigateDetail}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-10 text-center space-y-2">
          <Heart className="w-7 h-7 text-[#71717a] mx-auto" />
          <h3 className="text-base font-semibold text-[#f5f5f7]">No favorites yet</h3>
          <p className="text-sm text-[#9898a2]">Tap the heart icon on any song to add it here.</p>
        </div>
      )}
    </div>
  );
}
