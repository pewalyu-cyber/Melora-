import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Disc3,
  Edit3,
  HardDrive,
  Home,
  ListMusic,
  Mic2,
  Music2,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import {
  createPlaylistDoc,
  deleteAlbumDoc,
  deleteArtistDoc,
  deletePlaylistDoc,
  deleteSongDoc,
  fetchAdminAnalyticsCounts,
  saveHomepageConfigDoc,
  updatePlaylistMetaDoc,
  upsertAlbumDoc,
  upsertArtistDoc,
  upsertSongDoc,
} from '../lib/firestoreService';
import type {
  Album,
  Artist,
  Playlist,
  R2Status,
  R2UsageStats,
  ReleaseType,
  Song,
} from '../types/music';
import { formatBytes, formatDuration, sanitizeId } from '../utils/formatters';
import { ArtworkTile } from '../components/ArtworkTile';

type AdminTab = 'overview' | 'songs' | 'artists' | 'albums' | 'playlists' | 'homepage';

async function detectAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
      URL.revokeObjectURL(objectUrl);
      resolve(dur);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(0);
    };
    audio.src = objectUrl;
  });
}

export function AdminDashboard() {
  const { user, isAdmin } = useAuth();
  const { songs, artists, albums, allAccessiblePlaylists, homepageConfig, refreshCatalog } =
    useCatalog();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [r2Status, setR2Status] = useState<R2Status | null>(null);
  const [r2Usage, setR2Usage] = useState<R2UsageStats | null>(null);
  const [counts, setCounts] = useState({ totalUsers: 0, totalSongs: 0, totalArtists: 0, totalAlbums: 0 });
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  // Song form state
  const [editingSongId, setEditingSongId] = useState<string | null>(null);
  const [songTitle, setSongTitle] = useState('');
  const [songArtistId, setSongArtistId] = useState('');
  const [songAlbumId, setSongAlbumId] = useState('');
  const [songGenre, setSongGenre] = useState('');
  const [songReleaseDate, setSongReleaseDate] = useState('');
  const [songTrackNumber, setSongTrackNumber] = useState('1');
  const [songDuration, setSongDuration] = useState('0');
  const [songLyrics, setSongLyrics] = useState('');
  const [songFeatured, setSongFeatured] = useState(false);
  const [songTrending, setSongTrending] = useState(false);
  const [songAudioKey, setSongAudioKey] = useState('');
  const [songAudioUrl, setSongAudioUrl] = useState('');
  const [songFileSize, setSongFileSize] = useState(0);
  const [songMimeType, setSongMimeType] = useState('');
  const [songCoverUrl, setSongCoverUrl] = useState('');
  const [songCoverKey, setSongCoverKey] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [songCoverFile, setSongCoverFile] = useState<File | null>(null);

  // Artist form state
  const [editingArtistId, setEditingArtistId] = useState<string | null>(null);
  const [artistName, setArtistName] = useState('');
  const [artistGenre, setArtistGenre] = useState('');
  const [artistBio, setArtistBio] = useState('');
  const [artistImageUrl, setArtistImageUrl] = useState('');
  const [artistImageKey, setArtistImageKey] = useState('');
  const [artistFeatured, setArtistFeatured] = useState(false);
  const [artistImageFile, setArtistImageFile] = useState<File | null>(null);

  // Album form state
  const [editingAlbumId, setEditingAlbumId] = useState<string | null>(null);
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumArtistId, setAlbumArtistId] = useState('');
  const [albumType, setAlbumType] = useState<ReleaseType>('album');
  const [albumReleaseDate, setAlbumReleaseDate] = useState('');
  const [albumGenre, setAlbumGenre] = useState('');
  const [albumCoverUrl, setAlbumCoverUrl] = useState('');
  const [albumCoverKey, setAlbumCoverKey] = useState('');
  const [albumFeatured, setAlbumFeatured] = useState(false);
  const [albumCoverFile, setAlbumCoverFile] = useState<File | null>(null);

  // Playlist form state
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [plTitle, setPlTitle] = useState('');
  const [plDesc, setPlDesc] = useState('');
  const [plCoverUrl, setPlCoverUrl] = useState('');
  const [plOfficial, setPlOfficial] = useState(true);
  const [plRecommended, setPlRecommended] = useState(true);
  const [plPublic, setPlPublic] = useState(true);
  const [plSongIds, setPlSongIds] = useState<string[]>([]);

  // Homepage config state
  const [heroTitle, setHeroTitle] = useState(homepageConfig?.heroTitle || '');
  const [heroSubtitle, setHeroSubtitle] = useState(homepageConfig?.heroSubtitle || '');
  const [heroFeaturedSongId, setHeroFeaturedSongId] = useState(
    homepageConfig?.heroFeaturedSongId || '',
  );
  const [featuredSongIds, setFeaturedSongIds] = useState<string[]>(
    homepageConfig?.featuredSongIds || [],
  );
  const [featuredArtistIds, setFeaturedArtistIds] = useState<string[]>(
    homepageConfig?.featuredArtistIds || [],
  );
  const [recommendedPlaylistIds, setRecommendedPlaylistIds] = useState<string[]>(
    homepageConfig?.recommendedPlaylistIds || [],
  );

  useEffect(() => {
    if (homepageConfig) {
      setHeroTitle(homepageConfig.heroTitle);
      setHeroSubtitle(homepageConfig.heroSubtitle);
      setHeroFeaturedSongId(homepageConfig.heroFeaturedSongId || '');
      setFeaturedSongIds(homepageConfig.featuredSongIds || []);
      setFeaturedArtistIds(homepageConfig.featuredArtistIds || []);
      setRecommendedPlaylistIds(homepageConfig.recommendedPlaylistIds || []);
    }
  }, [homepageConfig]);

  const loadAdminMetrics = useCallback(async () => {
    if (!user || !isAdmin) return;
    try {
      const idToken = await user.getIdToken();
      const [statusResult, usageResult, countsResult] = await Promise.allSettled([
        fetch('/api/r2/status', { headers: { Authorization: `Bearer ${idToken}` } }),
        fetch('/api/r2/usage', { headers: { Authorization: `Bearer ${idToken}` } }),
        fetchAdminAnalyticsCounts(),
      ]);

      if (statusResult.status === 'fulfilled' && statusResult.value.ok) {
        setR2Status((await statusResult.value.json()) as R2Status);
      }
      if (usageResult.status === 'fulfilled' && usageResult.value.ok) {
        setR2Usage((await usageResult.value.json()) as R2UsageStats);
      }
      if (countsResult.status === 'fulfilled') {
        setCounts(countsResult.value);
      } else {
        setCounts({
          totalUsers: 0,
          totalSongs: songs.length,
          totalArtists: artists.length,
          totalAlbums: albums.length,
        });
        console.error('Failed to load admin metrics:', countsResult.reason);
      }
    } catch (err) {
      console.error('Failed to load admin metrics:', err);
    }
  }, [user, isAdmin, songs.length, artists.length, albums.length]);

  useEffect(() => {
    void loadAdminMetrics();
  }, [loadAdminMetrics]);

  const totalPlays = useMemo(
    () => songs.reduce((sum, s) => sum + (s.playCount || 0), 0),
    [songs],
  );

  const topSongs = useMemo(
    () => [...songs].sort((a, b) => b.playCount - a.playCount).slice(0, 8),
    [songs],
  );

  if (!user || !isAdmin) {
    return (
      <div className="rounded-3xl bg-[#111115] border border-white/[0.08] p-10 text-center max-w-lg mx-auto mt-10 space-y-3">
        <AlertCircle className="w-8 h-8 text-[#a1a1aa] mx-auto" />
        <h1 className="font-display text-xl font-bold text-[#f5f5f7]">Administrator Access Only</h1>
        <p className="text-sm text-[#9898a2]">
          Your account is not verified as the configured MELORA administrator on the server.
        </p>
      </div>
    );
  }

  const uploadToR2 = async (
    file: File,
    kind: 'audio' | 'artwork' | 'artist',
  ): Promise<{ key: string; url: string; sizeBytes: number; mimeType: string }> => {
    const idToken = await user.getIdToken();
    const formData = new FormData();
    formData.append('kind', kind);
    formData.append('file', file);

    const res = await fetch('/api/r2/upload', {
      method: 'POST',
      headers: { Authorization: `Bearer ${idToken}` },
      body: formData,
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body?.error || 'Upload to Cloudflare R2 failed.');
    }
    return body;
  };

  const deleteFromR2 = async (key?: string) => {
    if (!key) return;
    try {
      const idToken = await user.getIdToken();
      await fetch('/api/r2/object', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${idToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ key }),
      });
    } catch {
      // ignore cleanup failures when R2 is unconfigured
    }
  };

  // --- ARTIST HANDLERS ---
  const resetArtistForm = () => {
    setEditingArtistId(null);
    setArtistName('');
    setArtistGenre('');
    setArtistBio('');
    setArtistImageUrl('');
    setArtistImageKey('');
    setArtistFeatured(false);
    setArtistImageFile(null);
  };

  const handleSaveArtist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!artistName.trim()) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      let imageUrl = artistImageUrl.trim();
      let imageKey = artistImageKey;
      if (artistImageFile) {
        const uploaded = await uploadToR2(artistImageFile, 'artist');
        imageUrl = uploaded.url;
        imageKey = uploaded.key;
      }

      const id = editingArtistId || `${sanitizeId(artistName)}-${Date.now().toString(36)}`;
      const existingArtist = artists.find((a) => a.id === id);

      await upsertArtistDoc(
        {
          id,
          name: artistName.trim(),
          ...(artistBio.trim() ? { bio: artistBio.trim() } : {}),
          ...(artistGenre.trim() ? { genre: artistGenre.trim() } : {}),
          ...(imageUrl ? { imageUrl } : {}),
          ...(imageKey ? { imageKey } : {}),
          featured: artistFeatured,
          followersCount: existingArtist?.followersCount ?? 0,
          createdBy: existingArtist?.createdBy || user.uid,
        },
        !editingArtistId,
      );

      resetArtistForm();
      await refreshCatalog();
      await loadAdminMetrics();
      setStatusMessage({ type: 'ok', text: 'Artist saved.' });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save artist.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleEditArtist = (artist: Artist) => {
    setEditingArtistId(artist.id);
    setArtistName(artist.name);
    setArtistGenre(artist.genre || '');
    setArtistBio(artist.bio || '');
    setArtistImageUrl(artist.imageUrl || '');
    setArtistImageKey(artist.imageKey || '');
    setArtistFeatured(artist.featured);
    setArtistImageFile(null);
    setTab('artists');
  };

  const handleDeleteArtist = async (artist: Artist) => {
    setBusy(true);
    try {
      await deleteArtistDoc(artist.id);
      if (artist.imageKey) await deleteFromR2(artist.imageKey);
      await refreshCatalog();
      await loadAdminMetrics();
      setStatusMessage({ type: 'ok', text: `Deleted artist "${artist.name}".` });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete artist.',
      });
    } finally {
      setBusy(false);
    }
  };

  // --- ALBUM HANDLERS ---
  const resetAlbumForm = () => {
    setEditingAlbumId(null);
    setAlbumTitle('');
    setAlbumArtistId('');
    setAlbumType('album');
    setAlbumReleaseDate('');
    setAlbumGenre('');
    setAlbumCoverUrl('');
    setAlbumCoverKey('');
    setAlbumFeatured(false);
    setAlbumCoverFile(null);
  };

  const handleSaveAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    const artist = artists.find((a) => a.id === albumArtistId);
    if (!albumTitle.trim() || !artist) {
      setStatusMessage({ type: 'err', text: 'Please select an artist and enter an album title.' });
      return;
    }
    setBusy(true);
    setStatusMessage(null);
    try {
      let coverUrl = albumCoverUrl.trim();
      let coverKey = albumCoverKey;
      if (albumCoverFile) {
        const uploaded = await uploadToR2(albumCoverFile, 'artwork');
        coverUrl = uploaded.url;
        coverKey = uploaded.key;
      }

      const id = editingAlbumId || `${sanitizeId(albumTitle)}-${Date.now().toString(36)}`;
      const existingAlbum = albums.find((a) => a.id === id);

      await upsertAlbumDoc(
        {
          id,
          title: albumTitle.trim(),
          artistId: artist.id,
          artistName: artist.name,
          releaseType: albumType,
          ...(albumReleaseDate.trim() ? { releaseDate: albumReleaseDate.trim() } : {}),
          ...(albumGenre.trim() ? { genre: albumGenre.trim() } : {}),
          ...(coverUrl ? { coverUrl } : {}),
          ...(coverKey ? { coverKey } : {}),
          featured: albumFeatured,
          totalDuration: existingAlbum?.totalDuration ?? 0,
          trackCount: existingAlbum?.trackCount ?? 0,
          createdBy: existingAlbum?.createdBy || user.uid,
        },
        !editingAlbumId,
      );

      resetAlbumForm();
      await refreshCatalog();
      await loadAdminMetrics();
      setStatusMessage({ type: 'ok', text: 'Album saved.' });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save album.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleEditAlbum = (album: Album) => {
    setEditingAlbumId(album.id);
    setAlbumTitle(album.title);
    setAlbumArtistId(album.artistId);
    setAlbumType(album.releaseType);
    setAlbumReleaseDate(album.releaseDate || '');
    setAlbumGenre(album.genre || '');
    setAlbumCoverUrl(album.coverUrl || '');
    setAlbumCoverKey(album.coverKey || '');
    setAlbumFeatured(album.featured);
    setAlbumCoverFile(null);
    setTab('albums');
  };

  const handleDeleteAlbum = async (album: Album) => {
    setBusy(true);
    try {
      await deleteAlbumDoc(album.id);
      if (album.coverKey) await deleteFromR2(album.coverKey);
      await refreshCatalog();
      await loadAdminMetrics();
      setStatusMessage({ type: 'ok', text: `Deleted album "${album.title}".` });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete album.',
      });
    } finally {
      setBusy(false);
    }
  };

  // --- SONG HANDLERS ---
  const resetSongForm = () => {
    setEditingSongId(null);
    setSongTitle('');
    setSongArtistId('');
    setSongAlbumId('');
    setSongGenre('');
    setSongReleaseDate('');
    setSongTrackNumber('1');
    setSongDuration('0');
    setSongLyrics('');
    setSongFeatured(false);
    setSongTrending(false);
    setSongAudioKey('');
    setSongAudioUrl('');
    setSongFileSize(0);
    setSongMimeType('');
    setSongCoverUrl('');
    setSongCoverKey('');
    setAudioFile(null);
    setSongCoverFile(null);
  };

  const handleSaveSong = async (e: React.FormEvent) => {
    e.preventDefault();
    const artist = artists.find((a) => a.id === songArtistId);
    if (!songTitle.trim() || !artist) {
      setStatusMessage({ type: 'err', text: 'Select an artist and enter a song title.' });
      return;
    }
    if (!editingSongId && !audioFile) {
      setStatusMessage({ type: 'err', text: 'Select an audio file to upload to Cloudflare R2.' });
      return;
    }

    setBusy(true);
    setStatusMessage(null);

    try {
      let audioKey = songAudioKey;
      let audioUrl = songAudioUrl;
      let fileSizeBytes = songFileSize;
      let mimeType = songMimeType;
      let durationNum = Number(songDuration) || 0;

      if (audioFile) {
        if (durationNum <= 0) {
          durationNum = await detectAudioDuration(audioFile);
        }
        const uploadedAudio = await uploadToR2(audioFile, 'audio');
        audioKey = uploadedAudio.key;
        audioUrl = uploadedAudio.url;
        fileSizeBytes = uploadedAudio.sizeBytes;
        mimeType = uploadedAudio.mimeType;
      }

      const album = albums.find((a) => a.id === songAlbumId);
      let coverUrl = songCoverUrl.trim() || album?.coverUrl || '';
      let coverKey = songCoverKey || album?.coverKey || '';
      if (songCoverFile) {
        const uploadedCover = await uploadToR2(songCoverFile, 'artwork');
        coverUrl = uploadedCover.url;
        coverKey = uploadedCover.key;
      }

      const id = editingSongId || `${sanitizeId(songTitle)}-${Date.now().toString(36)}`;
      const existingSong = songs.find((s) => s.id === id);

      await upsertSongDoc(
        {
          id,
          title: songTitle.trim(),
          artistId: artist.id,
          artistName: artist.name,
          ...(album ? { albumId: album.id, albumTitle: album.title } : {}),
          duration: Math.max(0, durationNum),
          audioKey,
          ...(audioUrl ? { audioUrl } : {}),
          ...(coverUrl ? { coverUrl } : {}),
          ...(coverKey ? { coverKey } : {}),
          ...(songGenre.trim() ? { genre: songGenre.trim() } : {}),
          ...(songReleaseDate.trim() ? { releaseDate: songReleaseDate.trim() } : {}),
          trackNumber: Math.max(0, Number(songTrackNumber) || 1),
          ...(songLyrics.trim() ? { lyricsText: songLyrics.trim() } : {}),
          featured: songFeatured,
          trending: songTrending,
          playCount: existingSong?.playCount ?? 0,
          fileSizeBytes,
          ...(mimeType ? { mimeType } : {}),
          createdBy: existingSong?.createdBy || user.uid,
        },
        !editingSongId,
      );

      resetSongForm();
      await refreshCatalog();
      await loadAdminMetrics();
      setStatusMessage({ type: 'ok', text: 'Song published to catalog.' });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to publish song.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleEditSong = (song: Song) => {
    setEditingSongId(song.id);
    setSongTitle(song.title);
    setSongArtistId(song.artistId);
    setSongAlbumId(song.albumId || '');
    setSongGenre(song.genre || '');
    setSongReleaseDate(song.releaseDate || '');
    setSongTrackNumber(String(song.trackNumber || 1));
    setSongDuration(String(song.duration || 0));
    setSongLyrics(song.lyricsText || '');
    setSongFeatured(song.featured);
    setSongTrending(song.trending);
    setSongAudioKey(song.audioKey);
    setSongAudioUrl(song.audioUrl || '');
    setSongFileSize(song.fileSizeBytes);
    setSongMimeType(song.mimeType || '');
    setSongCoverUrl(song.coverUrl || '');
    setSongCoverKey(song.coverKey || '');
    setAudioFile(null);
    setSongCoverFile(null);
    setTab('songs');
  };

  const handleDeleteSong = async (song: Song) => {
    setBusy(true);
    try {
      await deleteSongDoc(song.id);
      if (song.audioKey) await deleteFromR2(song.audioKey);
      await refreshCatalog();
      await loadAdminMetrics();
      setStatusMessage({ type: 'ok', text: `Deleted "${song.title}".` });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete song.',
      });
    } finally {
      setBusy(false);
    }
  };

  // --- PLAYLIST HANDLERS ---
  const resetPlaylistForm = () => {
    setEditingPlaylistId(null);
    setPlTitle('');
    setPlDesc('');
    setPlCoverUrl('');
    setPlOfficial(true);
    setPlRecommended(true);
    setPlPublic(true);
    setPlSongIds([]);
  };

  const handleSavePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plTitle.trim()) return;
    setBusy(true);
    setStatusMessage(null);
    try {
      if (editingPlaylistId) {
        await updatePlaylistMetaDoc(editingPlaylistId, {
          title: plTitle.trim(),
          description: plDesc.trim(),
          coverUrl: plCoverUrl.trim(),
          isOfficial: plOfficial,
          isRecommended: plRecommended,
          isPublic: plPublic,
          songIds: plSongIds,
        });
      } else {
        const id = `${sanitizeId(plTitle)}-${Date.now().toString(36)}`;
        await createPlaylistDoc({
          id,
          title: plTitle.trim(),
          description: plDesc.trim() || undefined,
          coverUrl: plCoverUrl.trim() || undefined,
          ownerId: user.uid,
          ownerName: 'MELORA Editorial',
          isOfficial: plOfficial,
          isRecommended: plRecommended,
          isPublic: plPublic,
          songIds: plSongIds,
        });
      }
      resetPlaylistForm();
      await refreshCatalog();
      setStatusMessage({ type: 'ok', text: 'Playlist saved.' });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save playlist.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleEditPlaylist = (pl: Playlist) => {
    setEditingPlaylistId(pl.id);
    setPlTitle(pl.title);
    setPlDesc(pl.description || '');
    setPlCoverUrl(pl.coverUrl || '');
    setPlOfficial(pl.isOfficial);
    setPlRecommended(pl.isRecommended);
    setPlPublic(pl.isPublic);
    setPlSongIds(pl.songIds);
    setTab('playlists');
  };

  const handleDeletePlaylist = async (pl: Playlist) => {
    setBusy(true);
    try {
      await deletePlaylistDoc(pl.id);
      await refreshCatalog();
      setStatusMessage({ type: 'ok', text: `Deleted playlist "${pl.title}".` });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete playlist.',
      });
    } finally {
      setBusy(false);
    }
  };

  // --- HOMEPAGE CONFIG HANDLER ---
  const handleSaveHomepage = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMessage(null);
    try {
      await saveHomepageConfigDoc({
        heroTitle: heroTitle.trim() || 'Feel Every Beat in Pure Clarity',
        heroSubtitle:
          heroSubtitle.trim() || 'Curated high-resolution soundscapes across MELORA.',
        ...(heroFeaturedSongId ? { heroFeaturedSongId } : {}),
        featuredSongIds,
        featuredArtistIds,
        recommendedPlaylistIds,
        updatedBy: user.uid,
      });
      await refreshCatalog();
      setStatusMessage({ type: 'ok', text: 'Homepage curation updated.' });
    } catch (err) {
      setStatusMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update homepage.',
      });
    } finally {
      setBusy(false);
    }
  };

  const toggleIdInList = (list: string[], id: string, setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f5f7]">
            MELORA Studio Admin
          </h1>
          <p className="text-sm text-[#9898a2] mt-1">
            Manage audio uploads, artists, albums, playlists, homepage curation, and storage.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void refreshCatalog();
            void loadAdminMetrics();
          }}
          className="px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium text-[#f5f5f7] flex items-center gap-2 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh Stats
        </button>
      </div>

      {statusMessage && (
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-sm ${
            statusMessage.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-red-500/10 border-red-500/25 text-red-300'
          }`}
        >
          {statusMessage.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            { id: 'overview', label: 'Overview', icon: TrendingUp },
            { id: 'songs', label: 'Songs & Upload', icon: Music2 },
            { id: 'artists', label: 'Artists', icon: Mic2 },
            { id: 'albums', label: 'Albums', icon: Disc3 },
            { id: 'playlists', label: 'Playlists', icon: ListMusic },
            { id: 'homepage', label: 'Homepage', icon: Home },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-[#f5f5f7] text-[#08080a]'
                  : 'bg-white/[0.06] text-[#d4d4d8] hover:bg-white/[0.12]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard
              icon={<Music2 className="w-4 h-4 text-[#a1a1aa]" />}
              label="Total Songs"
              value={String(counts.totalSongs || songs.length)}
              sub={`${counts.totalAlbums || albums.length} albums · ${counts.totalArtists || artists.length} artists`}
            />
            <MetricCard
              icon={<Users className="w-4 h-4 text-[#a1a1aa]" />}
              label="Total Users"
              value={String(counts.totalUsers)}
              sub="Verified Firebase profiles"
            />
            <MetricCard
              icon={<TrendingUp className="w-4 h-4 text-[#a1a1aa]" />}
              label="Total Plays"
              value={totalPlays.toLocaleString()}
              sub="Across all catalog tracks"
            />
            <MetricCard
              icon={<HardDrive className="w-4 h-4 text-[#a1a1aa]" />}
              label="R2 Storage Used"
              value={r2Usage?.configured ? formatBytes(r2Usage.totalBytes) : 'Not Linked'}
              sub={
                r2Usage?.configured
                  ? `${r2Usage.totalObjects} objects (${r2Usage.audioObjects} audio)`
                  : 'Configure R2 secrets'
              }
            />
          </div>

          {/* Cloudflare R2 Status Card */}
          <div className="rounded-2xl bg-[#111115] border border-white/[0.08] p-6 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Database className="w-4 h-4 text-[#d4d4d8]" />
                <h2 className="text-base font-semibold text-[#f5f5f7]">
                  Cloudflare R2 & Firebase Integration
                </h2>
              </div>
              <span
                className={`text-xs font-medium ${
                  r2Status?.configured ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {r2Status?.configured ? `Connected (${r2Status.bucketName})` : 'Setup Required'}
              </span>
            </div>

            {r2Status && !r2Status.configured ? (
              <div className="text-xs text-[#a1a1aa] space-y-2">
                <p>
                  Audio uploads and HTTP Range streaming require Cloudflare R2 credentials in
                  server environment secrets (never exposed to frontend):
                </p>
                <div className="font-mono-nums text-[#e4e4e7] bg-[#08080a] p-3 rounded-xl border border-white/[0.07]">
                  Missing: {r2Status.missingVars.join(', ')} (optional: R2_PUBLIC_URL)
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#9898a2]">
                R2 storage is active with server-side upload signing and HTTP Range audio streaming
                at <span className="font-mono-nums text-[#d4d4d8]">/api/stream/*</span>.
              </p>
            )}
          </div>

          {/* Listening Statistics */}
          <div className="rounded-2xl bg-[#111115] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.07]">
              <h2 className="text-base font-semibold text-[#f5f5f7]">Top Played Tracks</h2>
            </div>
            {topSongs.length > 0 ? (
              <div className="divide-y divide-white/[0.05]">
                {topSongs.map((s) => (
                  <div key={s.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <ArtworkTile
                        src={s.coverUrl}
                        alt={s.title}
                        className="w-9 h-9"
                        rounded="rounded-lg"
                        variant="song"
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-[#f5f5f7] truncate">{s.title}</div>
                        <div className="text-xs text-[#9898a2] truncate">{s.artistName}</div>
                      </div>
                    </div>
                    <div className="font-mono-nums text-xs text-[#d4d4d8] shrink-0">
                      {s.playCount.toLocaleString()} plays
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-[#9898a2]">
                No listening statistics recorded yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* SONGS TAB */}
      {tab === 'songs' && (
        <div className="grid lg:grid-cols-[420px_1fr] gap-6 items-start">
          <form
            onSubmit={(e) => void handleSaveSong(e)}
            className="rounded-2xl bg-[#111115] border border-white/[0.08] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {editingSongId ? 'Edit Song' : 'Upload & Publish Song'}
              </h2>
              {editingSongId && (
                <button
                  type="button"
                  onClick={resetSongForm}
                  className="text-xs text-[#9898a2] hover:text-white"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {artists.length === 0 && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-200">
                Create an Artist first before publishing songs.
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#9898a2] mb-1">Song Title *</label>
                <input
                  type="text"
                  required
                  value={songTitle}
                  onChange={(e) => setSongTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9898a2] mb-1">Artist *</label>
                <select
                  required
                  value={songArtistId}
                  onChange={(e) => setSongArtistId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                >
                  <option value="">Select Artist</option>
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#9898a2] mb-1">Album (optional)</label>
                <select
                  value={songAlbumId}
                  onChange={(e) => setSongAlbumId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                >
                  <option value="">Standalone Single</option>
                  {albums
                    .filter((al) => !songArtistId || al.artistId === songArtistId)
                    .map((al) => (
                      <option key={al.id} value={al.id}>
                        {al.title}
                      </option>
                    ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9898a2] mb-1">Genre</label>
                  <input
                    type="text"
                    value={songGenre}
                    onChange={(e) => setSongGenre(e.target.value)}
                    placeholder="Electronic"
                    className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9898a2] mb-1">Duration (sec)</label>
                  <input
                    type="number"
                    min={0}
                    value={songDuration}
                    onChange={(e) => setSongDuration(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm font-mono-nums text-[#f5f5f7]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#9898a2] mb-1">Release Date</label>
                  <input
                    type="date"
                    value={songReleaseDate}
                    onChange={(e) => setSongReleaseDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#9898a2] mb-1">Track #</label>
                  <input
                    type="number"
                    min={1}
                    value={songTrackNumber}
                    onChange={(e) => setSongTrackNumber(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm font-mono-nums text-[#f5f5f7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#9898a2] mb-1">
                  Audio File (R2) {editingSongId ? '(optional replacement)' : '*'}
                </label>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0] || null;
                    setAudioFile(f);
                    if (f) {
                      const d = await detectAudioDuration(f);
                      if (d > 0) setSongDuration(String(d));
                    }
                  }}
                  className="w-full text-xs text-[#d4d4d8] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-xs file:font-medium file:text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9898a2] mb-1">
                  Cover Artwork File (R2) or URL
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSongCoverFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#d4d4d8] mb-2 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-xs file:font-medium file:text-white"
                />
                <input
                  type="url"
                  value={songCoverUrl}
                  onChange={(e) => setSongCoverUrl(e.target.value)}
                  placeholder="https://... (optional if album has artwork)"
                  className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#9898a2] mb-1">
                  Lyrics (LRC timestamps or plain text)
                </label>
                <textarea
                  rows={4}
                  value={songLyrics}
                  onChange={(e) => setSongLyrics(e.target.value)}
                  placeholder="[00:12.00] First line..."
                  className="w-full p-3 rounded-xl bg-[#08080a] border border-white/10 text-xs font-mono-nums text-[#f5f5f7]"
                />
              </div>

              <div className="flex items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs text-[#d4d4d8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={songFeatured}
                    onChange={(e) => setSongFeatured(e.target.checked)}
                  />
                  Featured
                </label>
                <label className="flex items-center gap-2 text-xs text-[#d4d4d8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={songTrending}
                    onChange={(e) => setSongTrending(e.target.checked)}
                  />
                  Trending
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || artists.length === 0}
              className="w-full py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4" />
              {busy ? 'Uploading...' : editingSongId ? 'Save Changes' : 'Upload & Publish'}
            </button>
          </form>

          {/* Song List */}
          <div className="rounded-2xl bg-[#111115] border border-white/[0.08] overflow-hidden">
            <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between">
              <h2 className="text-base font-semibold">Catalog Songs ({songs.length})</h2>
            </div>
            {songs.length > 0 ? (
              <div className="divide-y divide-white/[0.05]">
                {songs.map((song) => (
                  <div key={song.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <ArtworkTile
                        src={song.coverUrl}
                        alt={song.title}
                        className="w-10 h-10"
                        rounded="rounded-lg"
                        variant="song"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#f5f5f7] truncate">
                          {song.title}
                        </div>
                        <div className="text-xs text-[#9898a2] truncate">
                          {song.artistName} · {formatDuration(song.duration)}
                          {song.featured ? ' · Featured' : ''}
                          {song.trending ? ' · Trending' : ''}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditSong(song)}
                        aria-label={`Edit ${song.title}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-white hover:bg-white/[0.06]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSong(song)}
                        aria-label={`Delete ${song.title}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-red-300 hover:bg-white/[0.06]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-[#9898a2]">
                No songs uploaded yet. Use the form on the left to publish your first track.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ARTISTS TAB */}
      {tab === 'artists' && (
        <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
          <form
            onSubmit={(e) => void handleSaveArtist(e)}
            className="rounded-2xl bg-[#111115] border border-white/[0.08] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {editingArtistId ? 'Edit Artist' : 'Add Artist'}
              </h2>
              {editingArtistId && (
                <button
                  type="button"
                  onClick={resetArtistForm}
                  className="text-xs text-[#9898a2] hover:text-white"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                value={artistName}
                onChange={(e) => setArtistName(e.target.value)}
                placeholder="Artist name *"
                className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              />
              <input
                type="text"
                value={artistGenre}
                onChange={(e) => setArtistGenre(e.target.value)}
                placeholder="Primary genre"
                className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              />
              <textarea
                rows={3}
                value={artistBio}
                onChange={(e) => setArtistBio(e.target.value)}
                placeholder="Biography"
                className="w-full p-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              />
              <div>
                <label className="block text-xs text-[#9898a2] mb-1">Portrait Upload (R2)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setArtistImageFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#d4d4d8] mb-2 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-xs file:text-white"
                />
                <input
                  type="url"
                  value={artistImageUrl}
                  onChange={(e) => setArtistImageUrl(e.target.value)}
                  placeholder="Or portrait image URL"
                  className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#d4d4d8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={artistFeatured}
                  onChange={(e) => setArtistFeatured(e.target.checked)}
                />
                Feature artist on Home
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white disabled:opacity-50"
            >
              {busy ? 'Saving...' : editingArtistId ? 'Update Artist' : 'Add Artist'}
            </button>
          </form>

          <div className="rounded-2xl bg-[#111115] border border-white/[0.08] divide-y divide-white/[0.05]">
            <div className="px-5 py-4">
              <h2 className="text-base font-semibold">Artists ({artists.length})</h2>
            </div>
            {artists.length > 0 ? (
              artists.map((artist) => (
                <div key={artist.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <ArtworkTile
                      src={artist.imageUrl}
                      alt={artist.name}
                      className="w-10 h-10"
                      rounded="rounded-full"
                      variant="artist"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#f5f5f7] truncate">
                        {artist.name}
                      </div>
                      <div className="text-xs text-[#9898a2]">
                        {artist.genre || 'Artist'}
                        {artist.featured ? ' · Featured' : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditArtist(artist)}
                      aria-label={`Edit ${artist.name}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-white"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteArtist(artist)}
                      aria-label={`Delete ${artist.name}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-red-300"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-sm text-[#9898a2]">No artists added yet.</div>
            )}
          </div>
        </div>
      )}

      {/* ALBUMS TAB */}
      {tab === 'albums' && (
        <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
          <form
            onSubmit={(e) => void handleSaveAlbum(e)}
            className="rounded-2xl bg-[#111115] border border-white/[0.08] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {editingAlbumId ? 'Edit Album' : 'Add Album / EP / Single'}
              </h2>
              {editingAlbumId && (
                <button
                  type="button"
                  onClick={resetAlbumForm}
                  className="text-xs text-[#9898a2] hover:text-white"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                value={albumTitle}
                onChange={(e) => setAlbumTitle(e.target.value)}
                placeholder="Release title *"
                className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              />
              <select
                required
                value={albumArtistId}
                onChange={(e) => setAlbumArtistId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              >
                <option value="">Select Artist *</option>
                {artists.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={albumType}
                  onChange={(e) => setAlbumType(e.target.value as ReleaseType)}
                  className="h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                >
                  <option value="album">Album</option>
                  <option value="ep">EP</option>
                  <option value="single">Single</option>
                </select>
                <input
                  type="date"
                  value={albumReleaseDate}
                  onChange={(e) => setAlbumReleaseDate(e.target.value)}
                  className="h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                />
              </div>
              <input
                type="text"
                value={albumGenre}
                onChange={(e) => setAlbumGenre(e.target.value)}
                placeholder="Genre"
                className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              />
              <div>
                <label className="block text-xs text-[#9898a2] mb-1">Album Artwork (R2)</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAlbumCoverFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#d4d4d8] mb-2 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-xs file:text-white"
                />
                <input
                  type="url"
                  value={albumCoverUrl}
                  onChange={(e) => setAlbumCoverUrl(e.target.value)}
                  placeholder="Or artwork URL"
                  className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#d4d4d8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={albumFeatured}
                  onChange={(e) => setAlbumFeatured(e.target.checked)}
                />
                Feature in Popular Albums
              </label>
            </div>

            <button
              type="submit"
              disabled={busy || artists.length === 0}
              className="w-full py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white disabled:opacity-50"
            >
              {busy ? 'Saving...' : editingAlbumId ? 'Update Album' : 'Add Album'}
            </button>
          </form>

          <div className="rounded-2xl bg-[#111115] border border-white/[0.08] divide-y divide-white/[0.05]">
            <div className="px-5 py-4">
              <h2 className="text-base font-semibold">Albums ({albums.length})</h2>
            </div>
            {albums.length > 0 ? (
              albums.map((album) => (
                <div key={album.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <ArtworkTile
                      src={album.coverUrl}
                      alt={album.title}
                      className="w-10 h-10"
                      rounded="rounded-lg"
                      variant="album"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#f5f5f7] truncate">
                        {album.title}
                      </div>
                      <div className="text-xs text-[#9898a2] truncate">
                        {album.artistName} · {album.releaseType.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditAlbum(album)}
                      aria-label={`Edit ${album.title}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-white"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAlbum(album)}
                      aria-label={`Delete ${album.title}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-red-300"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-sm text-[#9898a2]">No albums added yet.</div>
            )}
          </div>
        </div>
      )}

      {/* PLAYLISTS TAB */}
      {tab === 'playlists' && (
        <div className="grid lg:grid-cols-[400px_1fr] gap-6 items-start">
          <form
            onSubmit={(e) => void handleSavePlaylist(e)}
            className="rounded-2xl bg-[#111115] border border-white/[0.08] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {editingPlaylistId ? 'Edit Playlist' : 'Create Curated Playlist'}
              </h2>
              {editingPlaylistId && (
                <button
                  type="button"
                  onClick={resetPlaylistForm}
                  className="text-xs text-[#9898a2] hover:text-white"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                value={plTitle}
                onChange={(e) => setPlTitle(e.target.value)}
                placeholder="Playlist title *"
                className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              />
              <textarea
                rows={2}
                value={plDesc}
                onChange={(e) => setPlDesc(e.target.value)}
                placeholder="Description"
                className="w-full p-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              />
              <input
                type="url"
                value={plCoverUrl}
                onChange={(e) => setPlCoverUrl(e.target.value)}
                placeholder="Cover URL (optional)"
                className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              />

              <div className="flex flex-wrap gap-4 text-xs text-[#d4d4d8]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plOfficial}
                    onChange={(e) => setPlOfficial(e.target.checked)}
                  />
                  Official
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plRecommended}
                    onChange={(e) => setPlRecommended(e.target.checked)}
                  />
                  Recommended
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plPublic}
                    onChange={(e) => setPlPublic(e.target.checked)}
                  />
                  Public
                </label>
              </div>

              {songs.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs text-[#9898a2]">Include Songs ({plSongIds.length})</div>
                  <div className="max-h-44 overflow-y-auto melora-scroll rounded-xl bg-[#08080a] border border-white/10 p-2 space-y-1">
                    {songs.map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.04] text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={plSongIds.includes(s.id)}
                          onChange={() => toggleIdInList(plSongIds, s.id, setPlSongIds)}
                        />
                        <span className="truncate flex-1">{s.title}</span>
                        <span className="text-[#71717a] truncate max-w-[100px]">
                          {s.artistName}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {busy ? 'Saving...' : editingPlaylistId ? 'Update Playlist' : 'Create Playlist'}
            </button>
          </form>

          <div className="rounded-2xl bg-[#111115] border border-white/[0.08] divide-y divide-white/[0.05]">
            <div className="px-5 py-4">
              <h2 className="text-base font-semibold">
                All Playlists ({allAccessiblePlaylists.length})
              </h2>
            </div>
            {allAccessiblePlaylists.length > 0 ? (
              allAccessiblePlaylists.map((pl) => (
                <div key={pl.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#f5f5f7] truncate">{pl.title}</div>
                    <div className="text-xs text-[#9898a2]">
                      {pl.songIds.length} tracks · {pl.isOfficial ? 'Official' : pl.ownerName}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEditPlaylist(pl)}
                      aria-label={`Edit ${pl.title}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-white"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePlaylist(pl)}
                      aria-label={`Delete ${pl.title}`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-red-300"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-sm text-[#9898a2]">No playlists yet.</div>
            )}
          </div>
        </div>
      )}

      {/* HOMEPAGE CURATION TAB */}
      {tab === 'homepage' && (
        <form
          onSubmit={(e) => void handleSaveHomepage(e)}
          className="rounded-2xl bg-[#111115] border border-white/[0.08] p-6 space-y-6 max-w-3xl"
        >
          <div>
            <h2 className="text-base font-semibold">Homepage Sections & Banner</h2>
            <p className="text-xs text-[#9898a2] mt-0.5">
              Customize the featured banner and curated picks shown on the Home screen.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#9898a2] mb-1">Hero Banner Title</label>
              <input
                type="text"
                value={heroTitle}
                onChange={(e) => setHeroTitle(e.target.value)}
                placeholder="Feel Every Beat in Pure Clarity"
                className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9898a2] mb-1">Featured Hero Track</label>
              <select
                value={heroFeaturedSongId}
                onChange={(e) => setHeroFeaturedSongId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
              >
                <option value="">Automatic (First Featured Track)</option>
                {songs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} — {s.artistName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#9898a2] mb-1">Hero Subtitle</label>
            <input
              type="text"
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              placeholder="Stream curated releases and spatial soundscapes."
              className="w-full h-10 px-3 rounded-xl bg-[#08080a] border border-white/10 text-sm text-[#f5f5f7]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-6">
            <div>
              <div className="text-xs font-medium text-[#d4d4d8] mb-2 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5" /> Featured Songs ({featuredSongIds.length})
              </div>
              <div className="max-h-48 overflow-y-auto melora-scroll rounded-xl bg-[#08080a] border border-white/10 p-2 space-y-1">
                {songs.length > 0 ? (
                  songs.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.04] text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={featuredSongIds.includes(s.id)}
                        onChange={() =>
                          toggleIdInList(featuredSongIds, s.id, setFeaturedSongIds)
                        }
                      />
                      <span className="truncate">{s.title}</span>
                    </label>
                  ))
                ) : (
                  <div className="p-3 text-xs text-[#71717a]">No songs published yet.</div>
                )}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-[#d4d4d8] mb-2">
                Featured Artists ({featuredArtistIds.length})
              </div>
              <div className="max-h-48 overflow-y-auto melora-scroll rounded-xl bg-[#08080a] border border-white/10 p-2 space-y-1">
                {artists.length > 0 ? (
                  artists.map((a) => (
                    <label
                      key={a.id}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-white/[0.04] text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={featuredArtistIds.includes(a.id)}
                        onChange={() =>
                          toggleIdInList(featuredArtistIds, a.id, setFeaturedArtistIds)
                        }
                      />
                      <span className="truncate">{a.name}</span>
                    </label>
                  ))
                ) : (
                  <div className="p-3 text-xs text-[#71717a]">No artists published yet.</div>
                )}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white disabled:opacity-50"
          >
            {busy ? 'Saving...' : 'Save Homepage Curation'}
          </button>
        </form>
      )}
    </div>
  );
}

function MetricCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-2xl bg-[#111115] border border-white/[0.08] p-5 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[#9898a2]">{label}</span>
        {icon}
      </div>
      <div className="font-mono-nums text-2xl font-bold text-[#f5f5f7]">{value}</div>
      <div className="text-xs text-[#71717a] truncate">{sub}</div>
    </div>
  );
}
