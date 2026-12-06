export type RepeatMode = 'off' | 'all' | 'one';

export type NavSection =
  | 'home'
  | 'explore'
  | 'search'
  | 'library'
  | 'playlists'
  | 'artists'
  | 'albums'
  | 'recently-played'
  | 'favorites'
  | 'admin';

export type DetailView =
  | { type: 'artist'; artistId: string }
  | { type: 'album'; albumId: string }
  | { type: 'playlist'; playlistId: string };

export interface Artist {
  id: string;
  name: string;
  bio?: string;
  imageUrl?: string;
  imageKey?: string;
  genre?: string;
  featured: boolean;
  followersCount: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ReleaseType = 'album' | 'single' | 'ep';

export interface Album {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  releaseType: ReleaseType;
  releaseDate?: string;
  coverUrl?: string;
  coverKey?: string;
  genre?: string;
  featured: boolean;
  totalDuration: number;
  trackCount: number;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Song {
  id: string;
  title: string;
  artistId: string;
  artistName: string;
  albumId?: string;
  albumTitle?: string;
  duration: number;
  audioKey: string;
  audioUrl?: string;
  coverUrl?: string;
  coverKey?: string;
  genre?: string;
  releaseDate?: string;
  trackNumber?: number;
  lyricsText?: string;
  featured: boolean;
  trending: boolean;
  playCount: number;
  fileSizeBytes: number;
  mimeType?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Playlist {
  id: string;
  title: string;
  description?: string;
  coverUrl?: string;
  coverKey?: string;
  ownerId: string;
  ownerName: string;
  isOfficial: boolean;
  isRecommended: boolean;
  isPublic: boolean;
  songIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HomepageConfig {
  heroTitle: string;
  heroSubtitle: string;
  heroFeaturedSongId?: string;
  featuredSongIds: string[];
  featuredArtistIds: string[];
  recommendedPlaylistIds: string[];
  updatedBy: string;
  updatedAt?: unknown;
}

export interface HistoryEntry {
  id: string;
  songId: string;
  userId: string;
  title: string;
  artistName: string;
  coverUrl?: string;
  duration: number;
  playedAtMs: number;
}

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  totalPlays: number;
}

export interface B2Status {
  configured: boolean;
  bucketName: string | null;
  endpointHost: string | null;
  region: string | null;
  missingVars: string[];
  corsInSync?: boolean;
  corsPermissionRequired?: boolean;
  corsError?: string | null;
  allowedOrigins?: string[];
}

export interface B2CorsStatus {
  configured: boolean;
  inSync: boolean;
  permissionError: boolean;
  expectedOrigins: string[];
  currentOrigins: string[];
  error?: string;
}

export interface B2UsageStats {
  configured: boolean;
  totalObjects: number;
  totalBytes: number;
  audioObjects: number;
  audioBytes: number;
  artworkObjects: number;
  artworkBytes: number;
}
