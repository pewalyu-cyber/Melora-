import React from 'react';
import {
  ArrowLeft,
  Check,
  Play,
  Plus,
  Shuffle,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { usePlayer } from '../context/PlayerContext';
import type { DetailView } from '../types/music';
import { formatTotalDuration } from '../utils/formatters';
import { ArtworkTile } from '../components/ArtworkTile';
import { SongRow } from '../components/SongRow';

interface DetailProps {
  detail: DetailView;
  onBack: () => void;
  onNavigateDetail: (detail: DetailView) => void;
}

export function DetailViewPage({ detail, onBack, onNavigateDetail }: DetailProps) {
  if (detail.type === 'artist') {
    return (
      <ArtistDetailView
        artistId={detail.artistId}
        onBack={onBack}
        onNavigateDetail={onNavigateDetail}
      />
    );
  }
  if (detail.type === 'album') {
    return (
      <AlbumDetailView
        albumId={detail.albumId}
        onBack={onBack}
        onNavigateDetail={onNavigateDetail}
      />
    );
  }
  return (
    <PlaylistDetailView
      playlistId={detail.playlistId}
      onBack={onBack}
      onNavigateDetail={onNavigateDetail}
    />
  );
}

function ArtistDetailView({
  artistId,
  onBack,
  onNavigateDetail,
}: {
  artistId: string;
  onBack: () => void;
  onNavigateDetail: (detail: DetailView) => void;
}) {
  const { user, signIn } = useAuth();
  const { artists, songs, albums, followedArtistIds, toggleFollowedArtist } = useCatalog();
  const { playSong } = usePlayer();

  const artist = artists.find((a) => a.id === artistId);
  if (!artist) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#a1a1aa] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="rounded-2xl bg-[#111115] border border-white/[0.08] p-8 text-center">
          Artist not found.
        </div>
      </div>
    );
  }

  const artistSongs = songs
    .filter((s) => s.artistId === artist.id)
    .sort((a, b) => b.playCount - a.playCount);
  const artistAlbums = albums.filter((al) => al.artistId === artist.id);
  const studioAlbums = artistAlbums.filter((al) => al.releaseType === 'album');
  const eps = artistAlbums.filter((al) => al.releaseType === 'ep');
  const singles = artistAlbums.filter((al) => al.releaseType === 'single');
  const isFollowing = followedArtistIds.has(artist.id);

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#a1a1aa] hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      {/* Artist Hero */}
      <div className="relative overflow-hidden rounded-3xl bg-[#111115] border border-white/[0.08] p-6 sm:p-10 flex flex-col sm:flex-row items-center sm:items-end gap-6">
        {artist.imageUrl ? (
          <img
            src={artist.imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover grayscale opacity-25 blur-2xl scale-110"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(228,228,231,0.14),transparent_55%),linear-gradient(135deg,#18181e_0%,#08080a_100%)]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#08080a] via-[#08080a]/75 to-transparent" />

        <div className="relative z-10">
          <ArtworkTile
            src={artist.imageUrl}
            alt={artist.name}
            className="w-36 h-36 sm:w-44 sm:h-44 shadow-2xl"
            rounded="rounded-full"
            variant="artist"
          />
        </div>

        <div className="relative z-10 flex-1 text-center sm:text-left space-y-2">
          <div className="text-xs font-medium tracking-[0.14em] uppercase text-[#a1a1aa]">
            {artist.genre || 'Artist'}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#f5f5f7]">
            {artist.name}
          </h1>
          {artist.bio && (
            <p className="text-sm text-[#d4d4d8]/85 max-w-2xl line-clamp-2">{artist.bio}</p>
          )}
          <div className="pt-2 flex flex-wrap items-center justify-center sm:justify-start gap-3">
            {artistSongs.length > 0 && (
              <button
                type="button"
                onClick={() => playSong(artistSongs[0], artistSongs)}
                className="px-5 py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white transition-colors flex items-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                Play Top Songs
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  void signIn();
                  return;
                }
                void toggleFollowedArtist(artist.id);
              }}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors ${
                isFollowing
                  ? 'bg-white/15 text-white'
                  : 'bg-white/[0.07] text-[#e4e4e7] hover:bg-white/[0.12]'
              }`}
            >
              {isFollowing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {isFollowing ? 'Following' : 'Follow'} · {artist.followersCount.toLocaleString()}
            </button>
          </div>
        </div>
      </div>

      {/* Popular Songs */}
      {artistSongs.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold tracking-tight">Popular Songs</h2>
          <div className="divide-y divide-white/[0.04]">
            {artistSongs.slice(0, 10).map((song, idx) => (
              <SongRow
                key={song.id}
                song={song}
                index={idx}
                contextSongs={artistSongs}
                onNavigateDetail={onNavigateDetail}
              />
            ))}
          </div>
        </section>
      )}

      {/* Discography */}
      {[
        { title: 'Albums', items: studioAlbums },
        { title: 'EPs', items: eps },
        { title: 'Singles', items: singles },
      ]
        .filter((grp) => grp.items.length > 0)
        .map((grp) => (
          <section key={grp.title} className="space-y-4">
            <h2 className="font-display text-xl font-bold tracking-tight">{grp.title}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {grp.items.map((album) => (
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
                    {album.releaseDate || album.releaseType.toUpperCase()}
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}

function AlbumDetailView({
  albumId,
  onBack,
  onNavigateDetail,
}: {
  albumId: string;
  onBack: () => void;
  onNavigateDetail: (detail: DetailView) => void;
}) {
  const { user, signIn } = useAuth();
  const { albums, songs, savedAlbumIds, toggleSavedAlbum } = useCatalog();
  const { playSong, shuffle, toggleShuffle } = usePlayer();

  const album = albums.find((a) => a.id === albumId);
  if (!album) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#a1a1aa] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="rounded-2xl bg-[#111115] border border-white/[0.08] p-8 text-center">
          Album not found.
        </div>
      </div>
    );
  }

  const albumTracks = songs
    .filter((s) => s.albumId === album.id)
    .sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0));

  const computedTotalDuration =
    albumTracks.reduce((sum, s) => sum + (s.duration || 0), 0) || album.totalDuration;
  const isSaved = savedAlbumIds.has(album.id);

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#a1a1aa] hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 sm:gap-8">
        <ArtworkTile
          src={album.coverUrl}
          alt={album.title}
          className="w-52 h-52 sm:w-60 sm:h-60 shadow-2xl"
          rounded="rounded-3xl"
          variant="album"
        />

        <div className="flex-1 text-center sm:text-left space-y-2.5">
          <div className="text-xs font-medium tracking-[0.14em] uppercase text-[#a1a1aa]">
            {album.releaseType}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#f5f5f7]">
            {album.title}
          </h1>
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-sm text-[#d4d4d8]">
            <button
              type="button"
              onClick={() => onNavigateDetail({ type: 'artist', artistId: album.artistId })}
              className="font-semibold hover:underline"
            >
              {album.artistName}
            </button>
            {album.releaseDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#9898a2]">{album.releaseDate}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="text-[#9898a2]">
              {albumTracks.length} {albumTracks.length === 1 ? 'song' : 'songs'},{' '}
              {formatTotalDuration(computedTotalDuration)}
            </span>
          </div>

          <div className="pt-3 flex flex-wrap items-center justify-center sm:justify-start gap-3">
            {albumTracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => playSong(albumTracks[0], albumTracks)}
                  className="px-5 py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white transition-colors flex items-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!shuffle) toggleShuffle();
                    playSong(albumTracks[0], albumTracks);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-white/[0.08] text-[#f5f5f7] text-sm font-medium hover:bg-white/[0.14] transition-colors flex items-center gap-2"
                >
                  <Shuffle className="w-4 h-4" />
                  Shuffle
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                if (!user) {
                  void signIn();
                  return;
                }
                void toggleSavedAlbum(album.id);
              }}
              className={`px-4 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors ${
                isSaved
                  ? 'bg-white/15 text-white'
                  : 'bg-white/[0.06] text-[#d4d4d8] hover:bg-white/[0.12]'
              }`}
            >
              {isSaved ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {isSaved ? 'In Library' : 'Save Album'}
            </button>
          </div>
        </div>
      </div>

      {/* Track List */}
      {albumTracks.length > 0 ? (
        <div className="divide-y divide-white/[0.04] pt-2 border-t border-white/[0.07]">
          {albumTracks.map((song, idx) => (
            <SongRow
              key={song.id}
              song={song}
              index={idx}
              contextSongs={albumTracks}
              onNavigateDetail={onNavigateDetail}
              showAlbum={false}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-8 text-center text-sm text-[#9898a2]">
          No tracks linked to this album yet.
        </div>
      )}
    </div>
  );
}

function PlaylistDetailView({
  playlistId,
  onBack,
  onNavigateDetail,
}: {
  playlistId: string;
  onBack: () => void;
  onNavigateDetail: (detail: DetailView) => void;
}) {
  const { user, isAdmin } = useAuth();
  const {
    allAccessiblePlaylists,
    songs,
    removeSongFromPlaylist,
    deletePlaylist,
  } = useCatalog();
  const { playSong, shuffle, toggleShuffle } = usePlayer();

  const playlist = allAccessiblePlaylists.find((p) => p.id === playlistId);
  if (!playlist) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-[#a1a1aa] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="rounded-2xl bg-[#111115] border border-white/[0.08] p-8 text-center">
          Playlist not found.
        </div>
      </div>
    );
  }

  const songMap = new Map(songs.map((s) => [s.id, s]));
  const playlistTracks = playlist.songIds
    .map((id) => songMap.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s));

  const totalSec = playlistTracks.reduce((sum, s) => sum + (s.duration || 0), 0);
  const canEdit = Boolean(user && (playlist.ownerId === user.uid || isAdmin));

  return (
    <div className="space-y-8">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#a1a1aa] hover:text-white transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>

      <div className="flex flex-col sm:flex-row items-center sm:items-end gap-6 sm:gap-8">
        <ArtworkTile
          src={playlist.coverUrl}
          alt={playlist.title}
          className="w-52 h-52 sm:w-60 sm:h-60 shadow-2xl"
          rounded="rounded-3xl"
          variant="playlist"
        />

        <div className="flex-1 text-center sm:text-left space-y-2.5">
          <div className="text-xs font-medium tracking-[0.14em] uppercase text-[#a1a1aa]">
            {playlist.isOfficial ? 'MELORA Editorial Playlist' : 'Playlist'}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#f5f5f7]">
            {playlist.title}
          </h1>
          {playlist.description && (
            <p className="text-sm text-[#d4d4d8]/85 max-w-xl">{playlist.description}</p>
          )}
          <div className="text-sm text-[#9898a2]">
            {playlist.ownerName} · {playlistTracks.length}{' '}
            {playlistTracks.length === 1 ? 'song' : 'songs'}
            {totalSec > 0 ? ` · ${formatTotalDuration(totalSec)}` : ''}
          </div>

          <div className="pt-3 flex flex-wrap items-center justify-center sm:justify-start gap-3">
            {playlistTracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => playSong(playlistTracks[0], playlistTracks)}
                  className="px-5 py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white transition-colors flex items-center gap-2"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!shuffle) toggleShuffle();
                    playSong(playlistTracks[0], playlistTracks);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-white/[0.08] text-[#f5f5f7] text-sm font-medium hover:bg-white/[0.14] transition-colors flex items-center gap-2"
                >
                  <Shuffle className="w-4 h-4" />
                  Shuffle
                </button>
              </>
            )}

            {canEdit && !playlist.isOfficial && (
              <button
                type="button"
                onClick={() => {
                  void deletePlaylist(playlist.id).then(onBack);
                }}
                className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-red-500/20 text-[#d4d4d8] hover:text-red-300 text-sm font-medium flex items-center gap-2 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Playlist
              </button>
            )}
          </div>
        </div>
      </div>

      {playlistTracks.length > 0 ? (
        <div className="divide-y divide-white/[0.04] pt-2 border-t border-white/[0.07]">
          {playlistTracks.map((song, idx) => (
            <div key={song.id} className="flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <SongRow
                  song={song}
                  index={idx}
                  contextSongs={playlistTracks}
                  onNavigateDetail={onNavigateDetail}
                />
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => void removeSongFromPlaylist(playlist.id, song.id)}
                  aria-label={`Remove ${song.title} from playlist`}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#71717a] hover:text-red-300"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-8 text-center text-sm text-[#9898a2]">
          This playlist has no tracks yet. Use the menu on any song to add tracks here.
        </div>
      )}
    </div>
  );
}
