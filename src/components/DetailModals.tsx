import React, { useEffect, useState } from "react";
import {
  Bookmark,
  Check,
  ExternalLink,
  LogOut,
  Play,
  Plus,
  Shield,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import {
  fetchAlbumDetail,
  fetchArtistDetail,
  fetchArtistPhoto,
  formatReleaseDate,
} from "../services/catalogApi";
import {
  signInWithEmail,
  signInWithGoogle,
  signOutAccount,
  signUpWithEmail,
} from "../services/firebase";
import type { AlbumDetail, ArtistDetail } from "../types/music";
import { AlbumCard } from "./AlbumCard";
import { TrackRow } from "./TrackRow";

export const AlbumDetailModal: React.FC = () => {
  const {
    selectedAlbum,
    closeAlbum,
    playTrack,
    isAlbumSaved,
    toggleSaveAlbum,
    openArtist,
  } = useApp();
  const [detail, setDetail] = useState<AlbumDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedAlbum) {
      setDetail(null);
      return;
    }
    let active = true;
    setLoading(true);
    void fetchAlbumDetail(selectedAlbum.id, selectedAlbum)
      .then((res) => {
        if (active) setDetail(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedAlbum]);

  if (!selectedAlbum) return null;

  const album = detail?.album || selectedAlbum;
  const tracks = detail?.tracks || [];
  const saved = isAlbumSaved(album.id);

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAlbum();
      }}
    >
      <div className="modal-sheet" role="dialog" aria-label={`Álbum ${album.title}`}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
          <button type="button" className="icon-btn" onClick={closeAlbum} aria-label="Cerrar">
            <X size={17} />
          </button>
        </div>

        <div
          style={{
            display: "flex",
            gap: 18,
            flexWrap: "wrap",
            alignItems: "flex-end",
            marginBottom: 22,
          }}
        >
          <img
            src={album.artworkUrl}
            alt={album.title}
            style={{
              width: 148,
              height: 148,
              borderRadius: 14,
              objectFit: "cover",
              border: "1px solid var(--border-strong)",
            }}
          />
          <div style={{ flex: 1, minWidth: 220 }}>
            <p className="eyebrow">
              {album.format === "ep"
                ? "EP"
                : album.format === "single"
                  ? "Sencillo"
                  : "Álbum"}{" "}
              · {album.genre || "Catálogo real"}
            </p>
            <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: -0.6 }}>
              {album.title}
            </h2>
            <button
              type="button"
              onClick={() => openArtist(album.artistName, album.artistId)}
              style={{
                background: "transparent",
                border: 0,
                padding: 0,
                color: "var(--accent)",
                fontSize: 15,
                fontWeight: 650,
                marginTop: 4,
              }}
            >
              {album.artistName}
            </button>
            <p style={{ margin: "6px 0 14px", fontSize: 12, color: "var(--text-secondary)" }}>
              Lanzamiento: {formatReleaseDate(album.releaseDate)}
              {tracks.length ? ` · ${tracks.length} pistas` : ""}
            </p>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {tracks.length > 0 && (
                <button
                  type="button"
                  className="pill-btn primary"
                  onClick={() => void playTrack(tracks[0], tracks)}
                >
                  <Play size={14} /> Reproducir
                </button>
              )}
              <button
                type="button"
                className="pill-btn"
                onClick={() => toggleSaveAlbum(album)}
              >
                <Bookmark size={14} fill={saved ? "currentColor" : "none"} />
                {saved ? "Guardado" : "Guardar álbum"}
              </button>
              {album.appleMusicUrl && (
                <a
                  href={album.appleMusicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pill-btn"
                  style={{ textDecoration: "none" }}
                >
                  Apple Music <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton" style={{ height: 52 }} />
            ))}
          </div>
        ) : tracks.length > 0 ? (
          <div className="track-list">
            {tracks.map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                queueContext={tracks}
                indexLabel={track.trackNumber || idx + 1}
              />
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>
            No se encontraron pistas individuales para este lanzamiento en la vista actual.
          </p>
        )}
      </div>
    </div>
  );
};

export const ArtistDetailModal: React.FC = () => {
  const {
    selectedArtist,
    closeArtist,
    isArtistFollowed,
    toggleFollowArtist,
    playTrack,
  } = useApp();
  const [detail, setDetail] = useState<ArtistDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [modalPhoto, setModalPhoto] = useState<string | undefined>(
    selectedArtist?.seed?.photoUrl
  );

  useEffect(() => {
    if (!selectedArtist) {
      setDetail(null);
      setModalPhoto(undefined);
      return;
    }
    let active = true;
    setModalPhoto(selectedArtist.seed?.photoUrl);
    setLoading(true);
    void fetchArtistDetail(selectedArtist.name, selectedArtist.id)
      .then((res) => {
        if (active) {
          setDetail(res);
          setModalPhoto((prev) => prev || res.artist.photoUrl);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedArtist]);

  if (!selectedArtist) return null;

  const artist = detail?.artist || {
    id: selectedArtist.id || selectedArtist.name.toLowerCase(),
    name: selectedArtist.name,
    photoUrl: selectedArtist.seed?.photoUrl,
    genre: selectedArtist.seed?.genre,
    source: "itunes" as const,
  };
  const followed = isArtistFollowed(artist.name);

  const handleModalImageError = () => {
    void fetchArtistPhoto(artist.name, { skipDeezer: true }).then((fallback) => {
      setModalPhoto(fallback && fallback !== modalPhoto ? fallback : undefined);
    });
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeArtist();
      }}
    >
      <div className="modal-sheet" role="dialog" aria-label={`Artista ${artist.name}`}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 10 }}>
          <button type="button" className="icon-btn" onClick={closeArtist} aria-label="Cerrar">
            <X size={17} />
          </button>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            flexWrap: "wrap",
            marginBottom: 22,
          }}
        >
          <div className="artist-avatar" style={{ width: 112, height: 112, flexShrink: 0 }}>
            {modalPhoto ? (
              <img src={modalPhoto} alt={artist.name} onError={handleModalImageError} />
            ) : (
              <span className="artist-initials">
                {artist.name.slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <p className="eyebrow">ARTISTA · {artist.genre || "CATÁLOGO OFICIAL"}</p>
            <h2 style={{ margin: 0, fontSize: 28, fontWeight: 800, letterSpacing: -0.8 }}>
              {artist.name}
            </h2>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
              <button
                type="button"
                className={`pill-btn ${followed ? "" : "primary"}`}
                onClick={() => toggleFollowArtist(artist)}
              >
                {followed ? <UserCheck size={14} /> : <UserPlus size={14} />}
                {followed ? "Siguiendo (Radar activo)" : "Seguir artista"}
              </button>
              {detail?.topTracks && detail.topTracks.length > 0 && (
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => void playTrack(detail.topTracks[0], detail.topTracks)}
                >
                  <Play size={14} /> Escuchar top
                </button>
              )}
              {artist.appleMusicUrl && (
                <a
                  href={artist.appleMusicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pill-btn"
                  style={{ textDecoration: "none" }}
                >
                  Apple Music <ExternalLink size={12} />
                </a>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton" style={{ height: 52 }} />
            ))}
          </div>
        ) : detail ? (
          <>
            {detail.topTracks.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <p className="eyebrow">CANCIONES DESTACADAS</p>
                <div className="track-list">
                  {detail.topTracks.slice(0, 8).map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      queueContext={detail.topTracks}
                      indexLabel={idx + 1}
                    />
                  ))}
                </div>
              </div>
            )}

            {detail.albums.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <p className="eyebrow">ÁLBUMES</p>
                <div className="album-grid">
                  {detail.albums.slice(0, 8).map((alb) => (
                    <AlbumCard key={alb.id} album={alb} />
                  ))}
                </div>
              </div>
            )}

            {detail.epsAndSingles.length > 0 && (
              <div>
                <p className="eyebrow">EP Y SENCILLOS</p>
                <div className="album-grid">
                  {detail.epsAndSingles.slice(0, 8).map((alb) => (
                    <AlbumCard key={alb.id} album={alb} />
                  ))}
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
};

export const PlaylistPickerModal: React.FC = () => {
  const {
    playlistPickerTrack,
    setPlaylistPickerTrack,
    library,
    addTrackToPlaylist,
    createPlaylist,
  } = useApp();
  const [newName, setNewName] = useState("");

  if (!playlistPickerTrack) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createPlaylist(newName, playlistPickerTrack);
    setNewName("");
    setPlaylistPickerTrack(null);
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) setPlaylistPickerTrack(null);
      }}
    >
      <div className="modal-sheet" style={{ maxWidth: 440 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 18 }}>Añadir a lista</h3>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setPlaylistPickerTrack(null)}
            aria-label="Cerrar"
          >
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: "0 0 14px", fontSize: 13, color: "var(--text-secondary)" }}>
          {playlistPickerTrack.title} · {playlistPickerTrack.artistName}
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
          {library.playlists.map((pl) => {
            const exists = pl.tracks.some((t) => t.id === playlistPickerTrack.id);
            return (
              <button
                key={pl.id}
                type="button"
                className="track-row"
                style={{ justifyContent: "space-between", color: "inherit", width: "100%" }}
                onClick={() => {
                  addTrackToPlaylist(pl.id, playlistPickerTrack);
                  setPlaylistPickerTrack(null);
                }}
              >
                <span style={{ fontWeight: 600, fontSize: 14 }}>
                  {pl.name} ({pl.tracks.length})
                </span>
                {exists ? <Check size={16} color="var(--accent)" /> : <Plus size={16} />}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleCreate} style={{ display: "flex", gap: 8 }}>
          <input
            className="field-input"
            placeholder="Nueva lista personalizada..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button type="submit" className="pill-btn primary">
            Crear
          </button>
        </form>
      </div>
    </div>
  );
};

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    setAuthModalOpen,
    user,
    firebaseConfigured,
    musicKitStatus,
    connectAppleMusic,
    logoutAppleMusic,
    showToast,
  } = useApp();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "login") {
        await signInWithEmail(email, password);
        showToast("Sesión iniciada en MY MUSIC.");
      } else {
        await signUpWithEmail(name, email, password);
        showToast("Cuenta creada en MY MUSIC.");
      }
      setAuthModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Error al autenticar");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
      showToast("Conectado con Google");
      setAuthModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "No se pudo conectar con Google");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) setAuthModalOpen(false);
      }}
    >
      <div className="modal-sheet" style={{ maxWidth: 460 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 16,
          }}
        >
          <div>
            <p className="eyebrow">CUENTA Y REPRODUCCIÓN</p>
            <h3 style={{ margin: 0, fontSize: 20 }}>MY MUSIC. Perfil</h3>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Cerrar"
          >
            <X size={17} />
          </button>
        </div>

        {/* Apple MusicKit Status */}
        <div className="panel" style={{ marginBottom: 16, padding: 14 }}>
          <p className="eyebrow">REPRODUCTOR AUTORIZADO (MUSICKIT)</p>
          <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "var(--text-secondary)" }}>
            {musicKitStatus === "authorized"
              ? "Apple Music conectado: reproducción completa habilitada."
              : musicKitStatus === "needs_login"
                ? "MusicKit listo: inicia sesión con tu cuenta de Apple Music para pistas completas."
                : "Modo actual: vistas previas oficiales de 30s. Agrega VITE_MUSICKIT_DEVELOPER_TOKEN para activar reproducción completa."}
          </p>
          {musicKitStatus === "authorized" ? (
            <button
              type="button"
              className="pill-btn"
              onClick={() => void logoutAppleMusic()}
            >
              Desconectar Apple Music
            </button>
          ) : (
            <button
              type="button"
              className="pill-btn primary"
              onClick={() => void connectAppleMusic()}
            >
              Conectar Apple Music
            </button>
          )}
        </div>

        {/* Firebase Account */}
        {user ? (
          <div className="panel" style={{ padding: 16 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>
                  {user.displayName || user.email}
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  {user.email}
                </div>
              </div>
              {user.isAdmin && (
                <span className="playback-badge full">
                  <Shield size={11} /> Administrador
                </span>
              )}
            </div>
            <button
              type="button"
              className="pill-btn"
              onClick={() => void signOutAccount()}
            >
              <LogOut size={14} /> Cerrar sesión
            </button>
          </div>
        ) : firebaseConfigured ? (
          <form onSubmit={handleSubmit} className="panel" style={{ padding: 16 }}>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                className={`chip ${mode === "login" ? "active" : ""}`}
                onClick={() => setMode("login")}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                className={`chip ${mode === "signup" ? "active" : ""}`}
                onClick={() => setMode("signup")}
              >
                Crear cuenta
              </button>
            </div>

            {mode === "signup" && (
              <div style={{ marginBottom: 10 }}>
                <label className="field-label">Nombre</label>
                <input
                  className="field-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tu nombre"
                />
              </div>
            )}

            <div style={{ marginBottom: 10 }}>
              <label className="field-label">Correo</label>
              <input
                type="email"
                required
                className="field-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@ejemplo.com"
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="field-label">Contraseña</label>
              <input
                type="password"
                required
                minLength={6}
                className="field-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
              />
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="submit" className="pill-btn primary" disabled={busy}>
                {mode === "login" ? "Entrar" : "Registrarme"}
              </button>
              <button
                type="button"
                className="pill-btn"
                disabled={busy}
                onClick={handleGoogle}
              >
                Continuar con Google
              </button>
            </div>
          </form>
        ) : (
          <div className="panel" style={{ padding: 16 }}>
            <p className="eyebrow">SINCRONIZACIÓN EN LA NUBE</p>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.55 }}>
              Tu biblioteca, favoritos, listas e historial funcionan de inmediato en este
              dispositivo. Para sincronizar en la nube y activar el rol de administrador
              principal, configura las variables <code>VITE_FIREBASE_*</code> del proyecto
              Firebase independiente de MY MUSIC en tu archivo <code>.env</code> y en
              Cloudflare Pages.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
