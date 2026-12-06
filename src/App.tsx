import React, { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { CatalogProvider } from './context/CatalogContext';
import { PlayerProvider } from './context/PlayerContext';
import { DesktopPlayerBar } from './components/DesktopPlayerBar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FullPlayerModal } from './components/FullPlayerModal';
import { MobileMiniPlayer } from './components/MobileMiniPlayer';
import { NavigationShell } from './components/NavigationShell';
import type { DetailView, NavSection } from './types/music';
import { AdminDashboard } from './views/AdminDashboard';
import {
  AlbumsView,
  ArtistsView,
  FavoritesView,
  PlaylistsView,
  RecentlyPlayedView,
} from './views/CollectionViews';
import { DetailViewPage } from './views/DetailViews';
import { ExploreView } from './views/ExploreView';
import { HomeView } from './views/HomeView';
import { LibraryView } from './views/LibraryView';
import { SearchView } from './views/SearchView';

function MeloraShell() {
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [detailView, setDetailView] = useState<DetailView | null>(null);

  const handleSelectSection = (section: NavSection) => {
    setActiveSection(section);
    setDetailView(null);
  };

  const handleNavigateDetail = (detail: DetailView) => {
    setDetailView(detail);
  };

  return (
    <div className="h-screen w-full flex flex-col bg-[#08080a] text-[#f5f5f7] overflow-hidden">
      <NavigationShell
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
      >
        {detailView ? (
          <DetailViewPage
            detail={detailView}
            onBack={() => setDetailView(null)}
            onNavigateDetail={handleNavigateDetail}
          />
        ) : (
          <>
            {activeSection === 'home' && (
              <HomeView
                onNavigateSection={handleSelectSection}
                onNavigateDetail={handleNavigateDetail}
              />
            )}
            {activeSection === 'explore' && (
              <ExploreView onNavigateDetail={handleNavigateDetail} />
            )}
            {activeSection === 'search' && (
              <SearchView onNavigateDetail={handleNavigateDetail} />
            )}
            {activeSection === 'library' && (
              <LibraryView onNavigateDetail={handleNavigateDetail} />
            )}
            {activeSection === 'playlists' && (
              <PlaylistsView onNavigateDetail={handleNavigateDetail} />
            )}
            {activeSection === 'artists' && (
              <ArtistsView onNavigateDetail={handleNavigateDetail} />
            )}
            {activeSection === 'albums' && (
              <AlbumsView onNavigateDetail={handleNavigateDetail} />
            )}
            {activeSection === 'recently-played' && (
              <RecentlyPlayedView onNavigateDetail={handleNavigateDetail} />
            )}
            {activeSection === 'favorites' && (
              <FavoritesView onNavigateDetail={handleNavigateDetail} />
            )}
            {activeSection === 'admin' && <AdminDashboard />}
          </>
        )}
      </NavigationShell>

      <DesktopPlayerBar onNavigateDetail={handleNavigateDetail} />
      <MobileMiniPlayer />
      <FullPlayerModal onNavigateDetail={handleNavigateDetail} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CatalogProvider>
          <PlayerProvider>
            <MeloraShell />
          </PlayerProvider>
        </CatalogProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
