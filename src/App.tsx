import React from "react";
import {
  Compass,
  Disc3,
  Home,
  Library,
  RefreshCw,
  Search,
  User,
} from "lucide-react";
import {
  AlbumDetailModal,
  ArtistDetailModal,
  AuthModal,
  PlaylistPickerModal,
} from "./components/DetailModals";
import { PlayerBar } from "./components/PlayerBar";
import { AppProvider, useApp, type NavTab } from "./context/AppContext";
import { DjView } from "./views/DjView";
import { ExploreView } from "./views/ExploreView";
import { HomeView } from "./views/HomeView";
import { LibraryView } from "./views/LibraryView";
import { SearchView } from "./views/SearchView";

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}> = [
  { id: "home", label: "Inicio", icon: Home },
  { id: "explore", label: "Explorar", icon: Compass },
  { id: "search", label: "Buscar", icon: Search },
  { id: "library", label: "Biblioteca", icon: Library },
  { id: "dj", label: "Mi DJ", icon: Disc3 },
];

const AppShell: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    user,
    musicKitStatus,
    setAuthModalOpen,
    toastMessage,
    swUpdateReady,
    applySwUpdate,
  } = useApp();

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Navegación lateral">
        <div>
          <a
            href="#inicio"
            className="wordmark"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("home");
            }}
          >
            MY MUSIC<span>.</span>
          </a>

          <nav className="sidebar-nav">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`sidebar-link ${activeTab === item.id ? "active" : ""}`}
                  onClick={() => setActiveTab(item.id)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="panel" style={{ padding: 14 }}>
          <p className="eyebrow">MODO DE AUDIO</p>
          <p style={{ margin: "0 0 10px", fontSize: 12, color: "var(--text-secondary)" }}>
            {musicKitStatus === "authorized"
              ? "Apple MusicKit activo (pistas completas)"
              : "Vistas previas legales de 30s"}
          </p>
          <button
            type="button"
            className="pill-btn"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() => setAuthModalOpen(true)}
          >
            <User size={13} />
            {user ? user.displayName || "Mi cuenta" : "Cuenta y Apple Music"}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="main-column">
        <header className="topbar">
          <a
            href="#inicio"
            className="wordmark"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("home");
            }}
          >
            MY MUSIC<span>.</span>
          </a>

          <div />

          <div className="topbar-actions">
            {swUpdateReady && (
              <button
                type="button"
                className="pill-btn primary"
                onClick={applySwUpdate}
              >
                <RefreshCw size={13} /> Actualizar app
              </button>
            )}
            <button
              type="button"
              className="pill-btn"
              onClick={() => setAuthModalOpen(true)}
              aria-label="Perfil y reproducción"
            >
              <User size={14} />
              <span>
                {user
                  ? user.displayName || "Cuenta"
                  : musicKitStatus === "authorized"
                    ? "Apple Music"
                    : "Cuenta"}
              </span>
            </button>
          </div>
        </header>

        <main>
          {activeTab === "home" && <HomeView />}
          {activeTab === "explore" && <ExploreView />}
          {activeTab === "search" && <SearchView />}
          {activeTab === "library" && <LibraryView />}
          {activeTab === "dj" && <DjView />}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav className="tabbar" aria-label="Navegación principal">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`tab-btn ${activeTab === item.id ? "active" : ""}`}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mini Player & Now Playing */}
      <PlayerBar />

      {/* Modals */}
      <AlbumDetailModal />
      <ArtistDetailModal />
      <PlaylistPickerModal />
      <AuthModal />

      {/* Toast */}
      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => (
  <AppProvider>
    <AppShell />
  </AppProvider>
);

export default App;
