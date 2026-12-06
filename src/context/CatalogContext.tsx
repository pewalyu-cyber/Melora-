import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createPlaylistDoc,
  deletePlaylistDoc,
  fetchPublicCatalog,
  fetchUserLibrary,
  recordPlaybackEvent,
  toggleFavoriteSong,
  toggleFollowArtist,
  toggleSaveAlbum,
  updatePlaylistSongsDoc,
} from '../lib/firestoreService';
import type { Album, Artist, HistoryEntry, HomepageConfig, Playlist, Song } from '../types/music';
import { sanitizeId } from '../utils/formatters';
import { useAuth } from './AuthContext';

interface CatalogContextValue {
  songs: Song[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  homepageConfig: HomepageConfig | null;
  loading: boolean;
  error: string | null;
  favoriteSongIds: Set<string>;
  savedAlbumIds: Set<string>;
  followedArtistIds: Set<string>;
  history: HistoryEntry[];
  userPlaylists: Playlist[];
  allAccessiblePlaylists: Playlist[];
  refreshCatalog: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  toggleFavorite: (songId: string) => Promise<void>;
  toggleSavedAlbum: (albumId: string) => Promise<void>;
  toggleFollowedArtist: (artistId: string) => Promise<void>;
  recordPlay: (song: Song) => Promise<void>;
  createPlaylist: (title: string, description: string, isPublic: boolean) => Promise<Playlist | null>;
  addSongToPlaylist: (playlistId: string, songId: string) => Promise<void>;
  removeSongFromPlaylist: (playlistId: string, songId: string) => Promise<void>;
  deletePlaylist: (playlistId: string) => Promise<void>;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  const [songs, setSongs] = useState<Song[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [publicPlaylists, setPublicPlaylists] = useState<Playlist[]>([]);
  const [homepageConfig, setHomepageConfig] = useState<HomepageConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [savedAlbumIdsList, setSavedAlbumIdsList] = useState<string[]>([]);
  const [followedArtistIdsList, setFollowedArtistIdsList] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [userPlaylists, setUserPlaylists] = useState<Playlist[]>([]);

  const refreshCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchPublicCatalog();
      setSongs(data.songs);
      setArtists(data.artists);
      setAlbums(data.albums);
      setPublicPlaylists(data.playlists);
      setHomepageConfig(data.homepageConfig);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshLibrary = useCallback(async () => {
    if (!user) {
      setFavoriteIds([]);
      setSavedAlbumIdsList([]);
      setFollowedArtistIdsList([]);
      setHistory([]);
      setUserPlaylists([]);
      return;
    }
    try {
      const lib = await fetchUserLibrary(user.uid);
      setFavoriteIds(lib.favoriteSongIds);
      setSavedAlbumIdsList(lib.savedAlbumIds);
      setFollowedArtistIdsList(lib.followedArtistIds);
      setHistory(lib.history);
      setUserPlaylists(lib.userPlaylists);
    } catch (err) {
      console.error('Failed to refresh user library:', err);
    }
  }, [user]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    if (!authReady) return;
    void refreshLibrary();
  }, [authReady, refreshLibrary]);

  const favoriteSongIds = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const savedAlbumIds = useMemo(() => new Set(savedAlbumIdsList), [savedAlbumIdsList]);
  const followedArtistIds = useMemo(() => new Set(followedArtistIdsList), [followedArtistIdsList]);

  const allAccessiblePlaylists = useMemo(() => {
    const map = new Map<string, Playlist>();
    for (const p of publicPlaylists) map.set(p.id, p);
    for (const p of userPlaylists) map.set(p.id, p);
    return Array.from(map.values());
  }, [publicPlaylists, userPlaylists]);

  const toggleFavorite = useCallback(
    async (songId: string) => {
      if (!user) return;
      const isFav = favoriteSongIds.has(songId);
      setFavoriteIds((prev) => (isFav ? prev.filter((id) => id !== songId) : [...prev, songId]));
      await toggleFavoriteSong(user.uid, songId, isFav);
    },
    [user, favoriteSongIds],
  );

  const toggleSavedAlbum = useCallback(
    async (albumId: string) => {
      if (!user) return;
      const isSaved = savedAlbumIds.has(albumId);
      setSavedAlbumIdsList((prev) =>
        isSaved ? prev.filter((id) => id !== albumId) : [...prev, albumId],
      );
      await toggleSaveAlbum(user.uid, albumId, isSaved);
    },
    [user, savedAlbumIds],
  );

  const toggleFollowedArtist = useCallback(
    async (artistId: string) => {
      if (!user) return;
      const isFollowed = followedArtistIds.has(artistId);
      setFollowedArtistIdsList((prev) =>
        isFollowed ? prev.filter((id) => id !== artistId) : [...prev, artistId],
      );
      setArtists((prev) =>
        prev.map((a) =>
          a.id === artistId
            ? { ...a, followersCount: Math.max(0, a.followersCount + (isFollowed ? -1 : 1)) }
            : a,
        ),
      );
      await toggleFollowArtist(user.uid, artistId, isFollowed);
    },
    [user, followedArtistIds],
  );

  const recordPlay = useCallback(
    async (song: Song) => {
      if (!user) return;
      const entry: HistoryEntry = {
        id: `${song.id}_${Date.now()}`,
        songId: song.id,
        userId: user.uid,
        title: song.title,
        artistName: song.artistName,
        coverUrl: song.coverUrl,
        duration: song.duration,
        playedAtMs: Date.now(),
      };
      setHistory((prev) => [entry, ...prev].slice(0, 50));
      setSongs((prev) =>
        prev.map((s) => (s.id === song.id ? { ...s, playCount: s.playCount + 1 } : s)),
      );
      await recordPlaybackEvent(user.uid, song);
    },
    [user],
  );

  const createPlaylist = useCallback(
    async (title: string, description: string, isPublic: boolean): Promise<Playlist | null> => {
      if (!user || !title.trim()) return null;
      const id = `${sanitizeId(title)}-${Date.now().toString(36)}`;
      const ownerName = user.displayName || user.email?.split('@')[0] || 'Listener';
      await createPlaylistDoc({
        id,
        title: title.trim(),
        description: description.trim() || undefined,
        ownerId: user.uid,
        ownerName,
        isPublic,
        isOfficial: false,
        isRecommended: false,
        songIds: [],
      });
      const created: Playlist = {
        id,
        title: title.trim(),
        description: description.trim() || undefined,
        ownerId: user.uid,
        ownerName,
        isOfficial: false,
        isRecommended: false,
        isPublic,
        songIds: [],
      };
      setUserPlaylists((prev) => [created, ...prev]);
      if (isPublic) setPublicPlaylists((prev) => [created, ...prev]);
      return created;
    },
    [user],
  );

  const addSongToPlaylist = useCallback(
    async (playlistId: string, songId: string) => {
      const target = allAccessiblePlaylists.find((p) => p.id === playlistId);
      if (!target) return;
      if (target.songIds.includes(songId)) return;
      const nextIds = [...target.songIds, songId].slice(0, 200);
      await updatePlaylistSongsDoc(playlistId, nextIds);
      setUserPlaylists((prev) =>
        prev.map((p) => (p.id === playlistId ? { ...p, songIds: nextIds } : p)),
      );
      setPublicPlaylists((prev) =>
        prev.map((p) => (p.id === playlistId ? { ...p, songIds: nextIds } : p)),
      );
    },
    [allAccessiblePlaylists],
  );

  const removeSongFromPlaylist = useCallback(
    async (playlistId: string, songId: string) => {
      const target = allAccessiblePlaylists.find((p) => p.id === playlistId);
      if (!target) return;
      const nextIds = target.songIds.filter((id) => id !== songId);
      await updatePlaylistSongsDoc(playlistId, nextIds);
      setUserPlaylists((prev) =>
        prev.map((p) => (p.id === playlistId ? { ...p, songIds: nextIds } : p)),
      );
      setPublicPlaylists((prev) =>
        prev.map((p) => (p.id === playlistId ? { ...p, songIds: nextIds } : p)),
      );
    },
    [allAccessiblePlaylists],
  );

  const deletePlaylist = useCallback(async (playlistId: string) => {
    await deletePlaylistDoc(playlistId);
    setUserPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    setPublicPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
  }, []);

  return (
    <CatalogContext.Provider
      value={{
        songs,
        artists,
        albums,
        playlists: publicPlaylists,
        homepageConfig,
        loading,
        error,
        favoriteSongIds,
        savedAlbumIds,
        followedArtistIds,
        history,
        userPlaylists,
        allAccessiblePlaylists,
        refreshCatalog,
        refreshLibrary,
        toggleFavorite,
        toggleSavedAlbum,
        toggleFollowedArtist,
        recordPlay,
        createPlaylist,
        addSongToPlaylist,
        removeSongFromPlaylist,
        deletePlaylist,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
