import type { Album, Artist, Playlist, Song } from '../types/music';

export type SearchCategory = 'all' | 'songs' | 'artists' | 'albums' | 'playlists';

export interface SearchResults {
  songs: Song[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  totalCount: number;
}

export function searchCatalog(
  query: string,
  category: SearchCategory,
  catalog: {
    songs: Song[];
    artists: Artist[];
    albums: Album[];
    playlists: Playlist[];
  },
): SearchResults {
  const q = query.trim().toLowerCase();
  if (!q) {
    return { songs: [], artists: [], albums: [], playlists: [], totalCount: 0 };
  }

  const songs =
    category === 'all' || category === 'songs'
      ? catalog.songs.filter(
          (s) =>
            s.title.toLowerCase().includes(q) ||
            s.artistName.toLowerCase().includes(q) ||
            (s.albumTitle && s.albumTitle.toLowerCase().includes(q)) ||
            (s.genre && s.genre.toLowerCase().includes(q)),
        )
      : [];

  const artists =
    category === 'all' || category === 'artists'
      ? catalog.artists.filter(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            (a.genre && a.genre.toLowerCase().includes(q)),
        )
      : [];

  const albums =
    category === 'all' || category === 'albums'
      ? catalog.albums.filter(
          (al) =>
            al.title.toLowerCase().includes(q) ||
            al.artistName.toLowerCase().includes(q) ||
            (al.genre && al.genre.toLowerCase().includes(q)),
        )
      : [];

  const playlists =
    category === 'all' || category === 'playlists'
      ? catalog.playlists.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            (p.description && p.description.toLowerCase().includes(q)) ||
            p.ownerName.toLowerCase().includes(q),
        )
      : [];

  return {
    songs,
    artists,
    albums,
    playlists,
    totalCount: songs.length + artists.length + albums.length + playlists.length,
  };
}

export function addRecentSearch(existing: string[], term: string, maxItems = 8): string[] {
  const cleaned = term.trim();
  if (!cleaned) return existing;
  const filtered = existing.filter((item) => item.toLowerCase() !== cleaned.toLowerCase());
  return [cleaned, ...filtered].slice(0, maxItems);
}
