import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Album,
  Artist,
  HistoryEntry,
  HomepageConfig,
  Playlist,
  Song,
} from '../types/music';

function toMillis(val: unknown): number {
  if (!val) return 0;
  if (typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  return 0;
}

export async function verifyAdminWithBackend(user: User): Promise<boolean> {
  try {
    const idToken = await user.getIdToken();
    const res = await fetch('/api/admin/verify', {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { isAdmin?: boolean };
    return Boolean(data.isAdmin);
  } catch {
    return false;
  }
}

export async function syncUserProfile(user: User): Promise<void> {
  const publicRef = doc(db, 'users', user.uid);
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const existingPublic = await getDoc(publicRef);
    const displayName = (user.displayName || user.email?.split('@')[0] || 'Listener').slice(0, 120);
    const photoURL = user.photoURL ? user.photoURL.slice(0, 1000) : undefined;

    if (!existingPublic.exists()) {
      await setDoc(publicRef, {
        uid: user.uid,
        displayName,
        ...(photoURL ? { photoURL } : {}),
        totalPlays: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(publicRef, {
        displayName,
        ...(photoURL ? { photoURL } : {}),
        updatedAt: serverTimestamp(),
      });
    }

    if (user.email) {
      const existingPrivate = await getDoc(privateRef);
      if (!existingPrivate.exists()) {
        await setDoc(privateRef, {
          uid: user.uid,
          email: user.email.slice(0, 320),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privateRef, {
          email: user.email.slice(0, 320),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function fetchPublicCatalog(): Promise<{
  songs: Song[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  homepageConfig: HomepageConfig | null;
}> {
  try {
    const [songsSnap, artistsSnap, albumsSnap, playlistsSnap, configSnap] = await Promise.all([
      getDocs(query(collection(db, 'songs'), limit(100))),
      getDocs(query(collection(db, 'artists'), limit(100))),
      getDocs(query(collection(db, 'albums'), limit(100))),
      getDocs(
        query(
          collection(db, 'playlists'),
          where('isPublic', '==', true),
          limit(50),
        ),
      ),
      getDoc(doc(db, 'config', 'homepage')),
    ]);

    const songs = songsSnap.docs.map((d) => d.data() as Song);
    const artists = artistsSnap.docs.map((d) => d.data() as Artist);
    const albums = albumsSnap.docs.map((d) => d.data() as Album);
    const playlists = playlistsSnap.docs.map((d) => d.data() as Playlist);
    const homepageConfig = configSnap.exists() ? (configSnap.data() as HomepageConfig) : null;

    return { songs, artists, albums, playlists, homepageConfig };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'catalog');
  }
}

export async function fetchUserLibrary(uid: string): Promise<{
  favoriteSongIds: string[];
  savedAlbumIds: string[];
  followedArtistIds: string[];
  history: HistoryEntry[];
  userPlaylists: Playlist[];
}> {
  try {
    const [favSnap, albumSnap, artistSnap, historySnap, playlistSnap] = await Promise.all([
      getDocs(query(collection(db, 'users', uid, 'favorites'), limit(200))),
      getDocs(query(collection(db, 'users', uid, 'savedAlbums'), limit(200))),
      getDocs(query(collection(db, 'users', uid, 'followedArtists'), limit(200))),
      getDocs(
        query(
          collection(db, 'users', uid, 'history'),
          orderBy('playedAt', 'desc'),
          limit(50),
        ),
      ),
      getDocs(
        query(
          collection(db, 'playlists'),
          where('ownerId', '==', uid),
          limit(50),
        ),
      ),
    ]);

    return {
      favoriteSongIds: favSnap.docs.map((d) => d.id),
      savedAlbumIds: albumSnap.docs.map((d) => d.id),
      followedArtistIds: artistSnap.docs.map((d) => d.id),
      history: historySnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          songId: String(data.songId || ''),
          userId: String(data.userId || uid),
          title: String(data.title || ''),
          artistName: String(data.artistName || ''),
          coverUrl: typeof data.coverUrl === 'string' ? data.coverUrl : undefined,
          duration: Number(data.duration || 0),
          playedAtMs: toMillis(data.playedAt),
        };
      }),
      userPlaylists: playlistSnap.docs.map((d) => d.data() as Playlist),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/library`);
  }
}

export async function toggleFavoriteSong(uid: string, songId: string, isCurrentlyFav: boolean): Promise<void> {
  const path = `users/${uid}/favorites/${songId}`;
  try {
    const ref = doc(db, 'users', uid, 'favorites', songId);
    if (isCurrentlyFav) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        songId,
        userId: uid,
        addedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleSaveAlbum(uid: string, albumId: string, isCurrentlySaved: boolean): Promise<void> {
  const path = `users/${uid}/savedAlbums/${albumId}`;
  try {
    const ref = doc(db, 'users', uid, 'savedAlbums', albumId);
    if (isCurrentlySaved) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        albumId,
        userId: uid,
        addedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleFollowArtist(
  uid: string,
  artistId: string,
  isCurrentlyFollowed: boolean,
): Promise<void> {
  const followPath = `users/${uid}/followedArtists/${artistId}`;
  try {
    const followRef = doc(db, 'users', uid, 'followedArtists', artistId);
    const artistRef = doc(db, 'artists', artistId);
    if (isCurrentlyFollowed) {
      await deleteDoc(followRef);
      await updateDoc(artistRef, {
        followersCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(followRef, {
        artistId,
        userId: uid,
        addedAt: serverTimestamp(),
      });
      await updateDoc(artistRef, {
        followersCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, followPath);
  }
}

export async function recordPlaybackEvent(uid: string | null, song: Song): Promise<void> {
  if (!uid) return;
  try {
    const historyId = `${song.id}_${Date.now()}`;
    const historyRef = doc(db, 'users', uid, 'history', historyId);
    await setDoc(historyRef, {
      songId: song.id,
      userId: uid,
      title: song.title.slice(0, 200),
      artistName: song.artistName.slice(0, 160),
      ...(song.coverUrl ? { coverUrl: song.coverUrl.slice(0, 1500) } : {}),
      duration: Math.max(0, Number(song.duration || 0)),
      playedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'songs', song.id), {
      playCount: increment(1),
      updatedAt: serverTimestamp(),
    });

    await updateDoc(doc(db, 'users', uid), {
      totalPlays: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/history`);
  }
}

export async function createPlaylistDoc(params: {
  id: string;
  title: string;
  description?: string;
  ownerId: string;
  ownerName: string;
  isPublic: boolean;
  isOfficial?: boolean;
  isRecommended?: boolean;
  coverUrl?: string;
  coverKey?: string;
  songIds?: string[];
}): Promise<void> {
  const path = `playlists/${params.id}`;
  try {
    await setDoc(doc(db, 'playlists', params.id), {
      id: params.id,
      title: params.title.slice(0, 160),
      ...(params.description ? { description: params.description.slice(0, 1000) } : {}),
      ...(params.coverUrl ? { coverUrl: params.coverUrl.slice(0, 1500) } : {}),
      ...(params.coverKey ? { coverKey: params.coverKey.slice(0, 512) } : {}),
      ownerId: params.ownerId,
      ownerName: params.ownerName.slice(0, 120),
      isOfficial: Boolean(params.isOfficial),
      isRecommended: Boolean(params.isRecommended),
      isPublic: params.isPublic,
      songIds: (params.songIds || []).slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePlaylistSongsDoc(playlistId: string, songIds: string[]): Promise<void> {
  const path = `playlists/${playlistId}`;
  try {
    await updateDoc(doc(db, 'playlists', playlistId), {
      songIds: songIds.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePlaylistMetaDoc(
  playlistId: string,
  updates: {
    title?: string;
    description?: string;
    isPublic?: boolean;
    isOfficial?: boolean;
    isRecommended?: boolean;
    coverUrl?: string;
    coverKey?: string;
    songIds?: string[];
  },
): Promise<void> {
  const path = `playlists/${playlistId}`;
  try {
    await updateDoc(doc(db, 'playlists', playlistId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlaylistDoc(playlistId: string): Promise<void> {
  const path = `playlists/${playlistId}`;
  try {
    await deleteDoc(doc(db, 'playlists', playlistId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertArtistDoc(artist: Omit<Artist, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const path = `artists/${artist.id}`;
  try {
    const ref = doc(db, 'artists', artist.id);
    if (isNew) {
      await setDoc(ref, {
        ...artist,
        name: artist.name.slice(0, 160),
        ...(artist.bio ? { bio: artist.bio.slice(0, 4000) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: artist.name.slice(0, 160),
        ...(artist.bio !== undefined ? { bio: artist.bio.slice(0, 4000) } : {}),
        ...(artist.genre !== undefined ? { genre: artist.genre.slice(0, 80) } : {}),
        ...(artist.imageUrl !== undefined ? { imageUrl: artist.imageUrl.slice(0, 1500) } : {}),
        ...(artist.imageKey !== undefined ? { imageKey: artist.imageKey.slice(0, 512) } : {}),
        featured: artist.featured,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteArtistDoc(artistId: string): Promise<void> {
  const path = `artists/${artistId}`;
  try {
    await deleteDoc(doc(db, 'artists', artistId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertAlbumDoc(album: Omit<Album, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const path = `albums/${album.id}`;
  try {
    const ref = doc(db, 'albums', album.id);
    if (isNew) {
      await setDoc(ref, {
        ...album,
        title: album.title.slice(0, 200),
        artistName: album.artistName.slice(0, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: album.title.slice(0, 200),
        artistId: album.artistId,
        artistName: album.artistName.slice(0, 160),
        releaseType: album.releaseType,
        ...(album.releaseDate !== undefined ? { releaseDate: album.releaseDate.slice(0, 32) } : {}),
        ...(album.genre !== undefined ? { genre: album.genre.slice(0, 80) } : {}),
        ...(album.coverUrl !== undefined ? { coverUrl: album.coverUrl.slice(0, 1500) } : {}),
        ...(album.coverKey !== undefined ? { coverKey: album.coverKey.slice(0, 512) } : {}),
        featured: album.featured,
        totalDuration: album.totalDuration,
        trackCount: album.trackCount,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAlbumDoc(albumId: string): Promise<void> {
  const path = `albums/${albumId}`;
  try {
    await deleteDoc(doc(db, 'albums', albumId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertSongDoc(song: Omit<Song, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const path = `songs/${song.id}`;
  try {
    const ref = doc(db, 'songs', song.id);
    if (isNew) {
      await setDoc(ref, {
        ...song,
        title: song.title.slice(0, 200),
        artistName: song.artistName.slice(0, 160),
        ...(song.lyricsText ? { lyricsText: song.lyricsText.slice(0, 25000) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: song.title.slice(0, 200),
        artistId: song.artistId,
        artistName: song.artistName.slice(0, 160),
        ...(song.albumId !== undefined ? { albumId: song.albumId } : {}),
        ...(song.albumTitle !== undefined ? { albumTitle: song.albumTitle.slice(0, 200) } : {}),
        duration: song.duration,
        audioKey: song.audioKey,
        ...(song.audioUrl !== undefined ? { audioUrl: song.audioUrl.slice(0, 1500) } : {}),
        ...(song.coverUrl !== undefined ? { coverUrl: song.coverUrl.slice(0, 1500) } : {}),
        ...(song.coverKey !== undefined ? { coverKey: song.coverKey.slice(0, 512) } : {}),
        ...(song.genre !== undefined ? { genre: song.genre.slice(0, 80) } : {}),
        ...(song.releaseDate !== undefined ? { releaseDate: song.releaseDate.slice(0, 32) } : {}),
        ...(song.trackNumber !== undefined ? { trackNumber: song.trackNumber } : {}),
        ...(song.lyricsText !== undefined ? { lyricsText: song.lyricsText.slice(0, 25000) } : {}),
        featured: song.featured,
        trending: song.trending,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSongDoc(songId: string): Promise<void> {
  const path = `songs/${songId}`;
  try {
    await deleteDoc(doc(db, 'songs', songId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveHomepageConfigDoc(config: Omit<HomepageConfig, 'updatedAt'>): Promise<void> {
  const path = 'config/homepage';
  try {
    await setDoc(doc(db, 'config', 'homepage'), {
      ...config,
      heroTitle: config.heroTitle.slice(0, 160),
      heroSubtitle: config.heroSubtitle.slice(0, 400),
      featuredSongIds: config.featuredSongIds.slice(0, 20),
      featuredArtistIds: config.featuredArtistIds.slice(0, 20),
      recommendedPlaylistIds: config.recommendedPlaylistIds.slice(0, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdminAnalyticsCounts(): Promise<{
  totalUsers: number;
  totalSongs: number;
  totalArtists: number;
  totalAlbums: number;
}> {
  try {
    const [usersCount, songsCount, artistsCount, albumsCount] = await Promise.all([
      getCountFromServer(collection(db, 'users')),
      getCountFromServer(collection(db, 'songs')),
      getCountFromServer(collection(db, 'artists')),
      getCountFromServer(collection(db, 'albums')),
    ]);

    return {
      totalUsers: usersCount.data().count,
      totalSongs: songsCount.data().count,
      totalArtists: artistsCount.data().count,
      totalAlbums: albumsCount.data().count,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin/counts');
  }
}
