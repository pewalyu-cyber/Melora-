import React, { useMemo, useState } from 'react';
import { Clock, Search as SearchIcon, X } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import type { DetailView } from '../types/music';
import { addRecentSearch, searchCatalog, type SearchCategory } from '../utils/searchLogic';
import { ArtworkTile } from '../components/ArtworkTile';
import { SongRow } from '../components/SongRow';

interface SearchViewProps {
  onNavigateDetail: (detail: DetailView) => void;
}

const RECENT_KEY = 'melora_recent_searches_v1';

const CATEGORIES: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'playlists', label: 'Playlists' },
];

export function SearchView({ onNavigateDetail }: SearchViewProps) {
  const { songs, artists, albums, allAccessiblePlaylists } = useCatalog();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      // ignore
    }
    return [];
  });

  const saveRecentTerm = (term: string) => {
    const next = addRecentSearch(recentSearches, term);
    setRecentSearches(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const clearRecent = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      // ignore
    }
  };

  const results = useMemo(
    () =>
      searchCatalog(query, category, {
        songs,
        artists,
        albums,
        playlists: allAccessiblePlaylists,
      }),
    [query, category, songs, artists, albums, allAccessiblePlaylists],
  );

  const suggestions = useMemo(() => {
    const terms = new Set<string>();
    for (const a of artists) terms.add(a.name);
    for (const s of songs) {
      if (s.genre) terms.add(s.genre);
    }
    return Array.from(terms).slice(0, 6);
  }, [artists, songs]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) saveRecentTerm(query.trim());
  };

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f5f7]">Search</h1>
        <p className="text-sm text-[#9898a2] mt-1">
          Find songs, artists, albums, and playlists instantly.
        </p>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSubmit} className="relative max-w-2xl">
        <label htmlFor="melora-search-input" className="sr-only">
          Search MELORA catalog
        </label>
        <SearchIcon className="w-4 h-4 text-[#9898a2] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id="melora-search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Artists, songs, albums, or genres"
          className="w-full h-12 pl-11 pr-11 rounded-2xl bg-[#141418] border border-white/[0.09] text-sm text-[#f5f5f7] placeholder:text-[#71717a] focus:outline-none focus:border-white/30 transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search query"
            className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full text-[#9898a2] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </form>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              category === cat.id
                ? 'bg-[#f5f5f7] text-[#08080a]'
                : 'bg-white/[0.06] text-[#d4d4d8] hover:bg-white/[0.12]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Empty Query: Recent Searches & Suggestions */}
      {!query.trim() ? (
        <div className="space-y-8">
          {recentSearches.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between max-w-2xl">
                <h2 className="text-sm font-semibold text-[#d4d4d8]">Recent Searches</h2>
                <button
                  type="button"
                  onClick={clearRecent}
                  className="text-xs text-[#9898a2] hover:text-white"
                >
                  Clear All
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-[#e4e4e7] flex items-center gap-2 transition-colors"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#9898a2]" />
                    {term}
                  </button>
                ))}
              </div>
            </section>
          )}

          {suggestions.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#d4d4d8]">Suggested</h2>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      saveRecentTerm(term);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#141418] border border-white/[0.08] hover:border-white/20 text-xs font-medium text-[#d4d4d8] transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-8 text-center max-w-2xl">
              <SearchIcon className="w-7 h-7 text-[#71717a] mx-auto mb-2" />
              <p className="text-sm text-[#9898a2]">
                Start typing above to search songs, artists, albums, and playlists.
              </p>
            </div>
          )}
        </div>
      ) : results.totalCount === 0 ? (
        <div className="rounded-2xl bg-[#111115] border border-white/[0.07] p-10 text-center max-w-2xl">
          <h3 className="text-base font-semibold text-[#f5f5f7]">No results for &ldquo;{query}&rdquo;</h3>
          <p className="text-sm text-[#9898a2] mt-1">
            Try checking the spelling or switching the category filter above.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {results.songs.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[#f5f5f7]">Songs</h2>
              <div className="divide-y divide-white/[0.04]">
                {results.songs.map((song, idx) => (
                  <SongRow
                    key={song.id}
                    song={song}
                    index={idx}
                    contextSongs={results.songs}
                    onNavigateDetail={onNavigateDetail}
                  />
                ))}
              </div>
            </section>
          )}

          {results.artists.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[#f5f5f7]">Artists</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {results.artists.map((artist) => (
                  <button
                    key={artist.id}
                    type="button"
                    onClick={() => {
                      saveRecentTerm(query);
                      onNavigateDetail({ type: 'artist', artistId: artist.id });
                    }}
                    className="text-center group"
                  >
                    <ArtworkTile
                      src={artist.imageUrl}
                      alt={artist.name}
                      className="w-28 h-28 mx-auto group-hover:scale-[1.03] transition-transform"
                      rounded="rounded-full"
                      variant="artist"
                    />
                    <div className="mt-2.5 text-sm font-semibold text-[#f5f5f7] truncate">
                      {artist.name}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.albums.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[#f5f5f7]">Albums</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4">
                {results.albums.map((album) => (
                  <button
                    key={album.id}
                    type="button"
                    onClick={() => {
                      saveRecentTerm(query);
                      onNavigateDetail({ type: 'album', albumId: album.id });
                    }}
                    className="text-left group"
                  >
                    <ArtworkTile
                      src={album.coverUrl}
                      alt={album.title}
                      className="w-full aspect-square group-hover:scale-[1.02] transition-transform"
                      rounded="rounded-2xl"
                      variant="album"
                    />
                    <div className="mt-2 text-sm font-semibold text-[#f5f5f7] truncate">
                      {album.title}
                    </div>
                    <div className="text-xs text-[#9898a2] truncate">{album.artistName}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {results.playlists.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold text-[#f5f5f7]">Playlists</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4">
                {results.playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      saveRecentTerm(query);
                      onNavigateDetail({ type: 'playlist', playlistId: pl.id });
                    }}
                    className="text-left group"
                  >
                    <ArtworkTile
                      src={pl.coverUrl}
                      alt={pl.title}
                      className="w-full aspect-square group-hover:scale-[1.02] transition-transform"
                      rounded="rounded-2xl"
                      variant="playlist"
                    />
                    <div className="mt-2 text-sm font-semibold text-[#f5f5f7] truncate">
                      {pl.title}
                    </div>
                    <div className="text-xs text-[#9898a2] truncate">{pl.ownerName}</div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
