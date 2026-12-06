import React, { useState } from 'react';
import { Clock, Disc3, Heart, ListMusic, LogIn, Mic2, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import type { DetailView } from '../types/music';
import { formatDuration } from '../utils/formatters';
import { ArtworkTile } from '../components/ArtworkTile';
import { SongRow } from '../components/SongRow';

interface LibraryViewProps {
  onNavigateDetail: (detail: DetailView) => void;
}

type LibraryTab = 'favorites' | 'albums' | 'artists' | 'playlists' | 'recent' | 'history';

export function LibraryView({ onNavigateDetail }: LibraryViewProps) {
  const { user, signIn } = useAuth();
  const {
    songs,
    albums,
    artists,
    favoriteSongIds,
    savedAlbumIds,
    followedArtistIds,
    userPlaylists,
    history,
    createPlaylist,
  } = useCatalog();

  const [tab, setTab] = useState<LibraryTab>('favorites');
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  if (!user) {
    return (
      <div className="rounded-3xl bg-[#111115] border border-white/[0.08] p-10 text-center max-w-xl mx-auto mt-8 space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#f5f5f7]">Your Personal Library</h1>
        <p className="text-sm text-[#9898a2]">
          Sign in with your Google account to save favorite songs, follow artists, build playlists,
          and sync your listening history across devices.
        </p>
        <button
          type="button"
          onClick={() => void signIn()}
          className="px-5 py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white transition-colors inline-flex items-center gap-2"
        >
          <LogIn className="w-4 h-4" />
          Sign in with Google
        </button>
      </div>
    );
  }

  const favoriteSongs = songs.filter((s) => favoriteSongIds.has(s.id));
  const savedAlbums = albums.filter((a) => savedAlbumIds.has(a.id));
  const followedArtists = artists.filter((a) => followedArtistIds.has(a.id));
  const songMap = new Map(songs.map((s) => [s.id, s]));

  const recentUniqueSongs = history
    .map((h) => songMap.get(h.songId))
    .filter((s, i, arr): s is NonNullable<typeof s> => Boolean(s) && arr.findIndex((x) => x?.id === s?.id) === i);

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await createPlaylist(newTitle, newDesc, false);
    setNewTitle('');
    setNewDesc('');
    setCreating(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f5f7]">Library</h1>
          <p className="text-sm text-[#9898a2] mt-1">
            {favoriteSongs.length} favorites · {savedAlbums.length} albums · {userPlaylists.length}{' '}
            playlists
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreating((prev) => !prev)}
          className="px-4 py-2 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold hover:bg-white transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New Playlist
        </button>
      </div>

      {creating && (
        <form
          onSubmit={(e) => void handleCreatePlaylist(e)}
          className="rounded-2xl bg-[#141418] border border-white/[0.08] p-5 space-y-3 max-w-lg"
        >
          <h2 className="text-sm font-semibold text-[#f5f5f7]">Create Playlist</h2>
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Playlist title"
            className="w-full h-10 px-3.5 rounded-xl bg-[#0b0b0e] border border-white/10 text-sm text-[#f5f5f7] placeholder:text-[#71717a] focus:outline-none focus:border-white/30"
          />
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Optional description"
            className="w-full h-10 px-3.5 rounded-xl bg-[#0b0b0e] border border-white/10 text-sm text-[#f5f5f7] placeholder:text-[#71717a] focus:outline-none focus:border-white/30"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#f5f5f7] text-[#08080a] text-xs font-semibold"
            >
              Create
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

      {/* Segmented Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'favorites', label: 'Favorite Songs' },
            { id: 'albums', label: 'Saved Albums' },
            { id: 'artists', label: 'Followed Artists' },
            { id: 'playlists', label: 'Your Playlists' },
            { id: 'recent', label: 'Recently Played' },
            { id: 'history', label: 'Listening History' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-[#f5f5f7] text-[#08080a]'
                : 'bg-white/[0.06] text-[#d4d4d8] hover:bg-white/[0.12]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'favorites' && (
        <div>
          {favoriteSongs.length > 0 ? (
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
            <EmptyLibraryCard
              icon={<Heart className="w-7 h-7 text-[#71717a]" />}
              title="No favorite songs yet"
              subtitle="Tap the heart icon on any track to save it here."
            />
          )}
        </div>
      )}

      {tab === 'albums' && (
        <div>
          {savedAlbums.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {savedAlbums.map((album) => (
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
                  <div className="text-xs text-[#9898a2] truncate">{album.artistName}</div>
                </button>
              ))}
            </div>
          ) : (
            <EmptyLibraryCard
              icon={<Disc3 className="w-7 h-7 text-[#71717a]" />}
              title="No saved albums yet"
              subtitle="Open any album and select Save to Library."
            />
          )}
        </div>
      )}

      {tab === 'artists' && (
        <div>
          {followedArtists.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
              {followedArtists.map((artist) => (
                <button
                  key={artist.id}
                  type="button"
                  onClick={() => onNavigateDetail({ type: 'artist', artistId: artist.id })}
                  className="text-center group"
                >
                  <ArtworkTile
                    src={artist.imageUrl}
                    alt={artist.name}
                    className="w-32 h-32 mx-auto group-hover:scale-[1.02] transition-transform"
                    rounded="rounded-full"
                    variant="artist"
                  />
                  <div className="mt-2.5 text-sm font-semibold text-[#f5f5f7] truncate">
                    {artist.name}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <EmptyLibraryCard
              icon={<Mic2 className="w-7 h-7 text-[#71717a]" />}
              title="No followed artists yet"
              subtitle="Follow artists to keep up with their discography."
            />
          )}
        </div>
      )}

      {tab === 'playlists' && (
        <div>
          {userPlaylists.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {userPlaylists.map((pl) => (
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
                  <div className="mt-2.5 text-sm font-semibold text-[#f5f5f7] truncate">
                    {pl.title}
                  </div>
                  <div className="text-xs text-[#9898a2] truncate">
                    {pl.songIds.length} tracks
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <EmptyLibraryCard
              icon={<ListMusic className="w-7 h-7 text-[#71717a]" />}
              title="No playlists created yet"
              subtitle="Use New Playlist above to start curating."
            />
          )}
        </div>
      )}

      {tab === 'recent' && (
        <div>
          {recentUniqueSongs.length > 0 ? (
            <div className="divide-y divide-white/[0.04]">
              {recentUniqueSongs.map((song, idx) => (
                <SongRow
                  key={song.id}
                  song={song}
                  index={idx}
                  contextSongs={recentUniqueSongs}
                  onNavigateDetail={onNavigateDetail}
                />
              ))}
            </div>
          ) : (
            <EmptyLibraryCard
              icon={<Clock className="w-7 h-7 text-[#71717a]" />}
              title="No recently played tracks"
              subtitle="Songs you play will appear here."
            />
          )}
        </div>
      )}

      {tab === 'history' && (
        <div>
          {history.length > 0 ? (
            <div className="divide-y divide-white/[0.06] rounded-2xl bg-[#111115] border border-white/[0.07]">
              {history.map((entry) => (
                <div key={entry.id} className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <ArtworkTile
                      src={entry.coverUrl}
                      alt={entry.title}
                      className="w-10 h-10"
                      rounded="rounded-lg"
                      variant="song"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#f5f5f7] truncate">
                        {entry.title}
                      </div>
                      <div className="text-xs text-[#9898a2] truncate">{entry.artistName}</div>
                    </div>
                  </div>
                  <div className="text-xs text-[#71717a] font-mono-nums shrink-0 text-right">
                    <div>{formatDuration(entry.duration)}</div>
                    <div>
                      {entry.playedAtMs
                        ? new Date(entry.playedAtMs).toLocaleDateString()
                        : 'Recent'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyLibraryCard
              icon={<Clock className="w-7 h-7 text-[#71717a]" />}
              title="Listening history is empty"
              subtitle="Your playback log is recorded as you listen."
            />
          )}
        </div>
      )}
    </div>
  );
}

function EmptyLibraryCard({
  icon,
  title,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-10 text-center space-y-2">
      <div className="flex justify-center">{icon}</div>
      <h3 className="text-base font-semibold text-[#f5f5f7]">{title}</h3>
      <p className="text-sm text-[#9898a2]">{subtitle}</p>
    </div>
  );
}
