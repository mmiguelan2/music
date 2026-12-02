import React from "react";
import {
  Compass,
  Disc3,
  Home,
  Library,
  Lock,
  LogOut,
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
import { signOutAccount } from "./services/firebase";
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

const BrandLogo: React.FC = () => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
    <img
      src="/assets/logo-ve.png"
      alt="Logo VE MY MUSIC"
      style={{
        width: 30,
        height: 30,
        borderRadius: 8,
        objectFit: "cover",
        border: "1px solid var(--border-strong)",
      }}
    />
    <span>
      MY MUSIC<span>.</span>
    </span>
  </span>
);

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

  // Invite-only gate: authenticated users not authorized in members/{uid} or invites/{email} are blocked
  if (user && !user.isInvited) {
    return (
      <div
        className="app-shell"
        style={{
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <div className="panel" style={{ maxWidth: 460, width: "100%", padding: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
            <img
              src="/assets/logo-ve.png"
              alt="Logo VE MY MUSIC"
              style={{ width: 40, height: 40, borderRadius: 10 }}
            />
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>
                MY MUSIC · PRIVADO
              </p>
              <h1 style={{ margin: 0, fontSize: 22 }}>Acceso solo por invitación</h1>
            </div>
          </div>
          <p style={{ color: "var(--text-secondary)", fontSize: 13.5, lineHeight: 1.6 }}>
            Tu cuenta (<strong>{user.email || user.uid}</strong>) inició sesión en Firebase,
            pero aún no figura en la lista de invitados aprobados por el administrador.
          </p>
          <p style={{ color: "var(--text-tertiary)", fontSize: 12, lineHeight: 1.5 }}>
            Solicita al administrador que autorice tu correo o UID (<code>{user.uid}</code>)
            para habilitar tu biblioteca privada y funciones completas.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
            <button
              type="button"
              className="pill-btn primary"
              onClick={() => void signOutAccount()}
            >
              <LogOut size={14} /> Cerrar sesión
            </button>
            <span className="playback-badge preview" style={{ alignSelf: "center" }}>
              <Lock size={12} /> Invitación requerida
            </span>
          </div>
        </div>
      </div>
    );
  }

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
            <BrandLogo />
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
              : "Previews 30s + Streams autorizados (Audius/Jamendo)"}
          </p>
          <button
            type="button"
            className="pill-btn"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() => setAuthModalOpen(true)}
          >
            <User size={13} />
            {user ? user.displayName || user.email || "Mi cuenta" : "Acceso e invitaciones"}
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
            <BrandLogo />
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
                  ? user.displayName || "Invitado"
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
