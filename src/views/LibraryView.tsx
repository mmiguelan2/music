import React, { useEffect, useState } from "react";
import {
  Bookmark,
  CheckCheck,
  Clock,
  Download,
  Heart,
  ListMusic,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Trash2,
  UserCheck,
} from "lucide-react";
import { AlbumCard } from "../components/AlbumCard";
import { ArtistCard } from "../components/ArtistCard";
import { TrackRow } from "../components/TrackRow";
import { useApp } from "../context/AppContext";
import {
  fetchArtistReleasesForRadar,
  formatReleaseDate,
  formatTimestamp,
} from "../services/catalogApi";
import type { RadarRelease } from "../types/music";

type LibrarySubTab =
  | "radar"
  | "favorites"
  | "artists"
  | "albums"
  | "playlists"
  | "offline"
  | "history";

export const LibraryView: React.FC = () => {
  const {
    library,
    user,
    firebaseConfigured,
    setAuthModalOpen,
    playTrack,
    createPlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    markRadarSeen,
    clearHistory,
    deleteOfflineTrack,
    setActiveTab,
  } = useApp();

  const [subTab, setSubTab] = useState<LibrarySubTab>("radar");
  const [radarItems, setRadarItems] = useState<RadarRelease[]>([]);
  const [radarLoading, setRadarLoading] = useState(false);
  const [radarUpdatedAt, setRadarUpdatedAt] = useState<string>("");
  const [radarFilter, setRadarFilter] = useState<"all" | "singles" | "albums">("all");
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [expandedPlaylistId, setExpandedPlaylistId] = useState<string | null>(
    library.playlists[0]?.id || null
  );

  const loadRadar = async (forceRefresh = false) => {
    setRadarLoading(true);
    try {
      const items = await fetchArtistReleasesForRadar(
        library.followedArtists,
        library.lastRadarSeenAt,
        forceRefresh
      );
      setRadarItems(items);
      setRadarUpdatedAt(new Date().toISOString());
    } finally {
      setRadarLoading(false);
    }
  };

  const followedArtistsKey = library.followedArtists
    .map((a) => a.name.toLowerCase())
    .join("|");

  useEffect(() => {
    void loadRadar(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followedArtistsKey]);

  const filteredRadar = radarItems.filter((item) => {
    if (radarFilter === "singles") return item.album.format !== "album";
    if (radarFilter === "albums") return item.album.format === "album";
    return true;
  });

  const unseenCount = radarItems.filter((r) => r.isUnseen).length;
  const offlineRecords = library.offlineTracks || [];

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const created = createPlaylist(newPlaylistName);
    setNewPlaylistName("");
    setExpandedPlaylistId(created.id);
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <p className="eyebrow">MI BIBLIOTECA Y RADAR</p>
            <h1 className="page-title">Tu colección privada.</h1>
            <p className="page-subtitle">
              Favoritos, artistas seguidos, álbumes guardados, listas, offline autorizado,
              historial y Radar Musical.
            </p>
          </div>
          {firebaseConfigured && !user && (
            <button
              type="button"
              className="pill-btn"
              onClick={() => setAuthModalOpen(true)}
            >
              Acceso por invitación (sincronizar nube)
            </button>
          )}
        </div>

        <div className="chips-row" style={{ marginTop: 14 }}>
          <button
            type="button"
            className={`chip ${subTab === "radar" ? "active" : ""}`}
            onClick={() => setSubTab("radar")}
          >
            <Radio size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
            Radar Musical {unseenCount > 0 ? `(${unseenCount})` : ""}
          </button>
          <button
            type="button"
            className={`chip ${subTab === "favorites" ? "active" : ""}`}
            onClick={() => setSubTab("favorites")}
          >
            <Heart size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
            Favoritos ({library.favorites.length})
          </button>
          <button
            type="button"
            className={`chip ${subTab === "artists" ? "active" : ""}`}
            onClick={() => setSubTab("artists")}
          >
            <UserCheck size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
            Artistas ({library.followedArtists.length})
          </button>
          <button
            type="button"
            className={`chip ${subTab === "albums" ? "active" : ""}`}
            onClick={() => setSubTab("albums")}
          >
            <Bookmark size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
            Álbumes ({library.savedAlbums.length})
          </button>
          <button
            type="button"
            className={`chip ${subTab === "playlists" ? "active" : ""}`}
            onClick={() => setSubTab("playlists")}
          >
            <ListMusic size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
            Listas ({library.playlists.length})
          </button>
          <button
            type="button"
            className={`chip ${subTab === "offline" ? "active" : ""}`}
            onClick={() => setSubTab("offline")}
          >
            <Download size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
            Offline ({offlineRecords.length})
          </button>
          <button
            type="button"
            className={`chip ${subTab === "history" ? "active" : ""}`}
            onClick={() => setSubTab("history")}
          >
            <Clock size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
            Historial ({library.history.length})
          </button>
        </div>
      </header>

      {/* RADAR MUSICAL */}
      {subTab === "radar" && (
        <section>
          <div className="panel" style={{ marginBottom: 20 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <p className="eyebrow">RADAR DE LANZAMIENTOS · FUENTE: ITUNES SEARCH</p>
                <h2 style={{ margin: 0, fontSize: 20 }}>
                  Siguiendo a {library.followedArtists.map((a) => a.name).join(", ")}
                </h2>
                {radarUpdatedAt && (
                  <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--text-secondary)" }}>
                    Actualizado: {formatTimestamp(radarUpdatedAt)}
                  </p>
                )}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => void loadRadar(true)}
                  disabled={radarLoading}
                >
                  <RefreshCw size={13} /> {radarLoading ? "Actualizando..." : "Comprobar ahora"}
                </button>
                {unseenCount > 0 && (
                  <button
                    type="button"
                    className="pill-btn primary"
                    onClick={markRadarSeen}
                  >
                    <CheckCheck size={13} /> Marcar vistos
                  </button>
                )}
              </div>
            </div>

            <div className="chips-row" style={{ marginTop: 10 }}>
              <button
                type="button"
                className={`chip ${radarFilter === "all" ? "active" : ""}`}
                onClick={() => setRadarFilter("all")}
              >
                Todos ({radarItems.length})
              </button>
              <button
                type="button"
                className={`chip ${radarFilter === "singles" ? "active" : ""}`}
                onClick={() => setRadarFilter("singles")}
              >
                Sencillos y EP
              </button>
              <button
                type="button"
                className={`chip ${radarFilter === "albums" ? "active" : ""}`}
                onClick={() => setRadarFilter("albums")}
              >
                Álbumes
              </button>
            </div>
          </div>

          {radarLoading && radarItems.length === 0 ? (
            <div className="album-grid">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="skeleton" style={{ aspectRatio: "1" }} />
              ))}
            </div>
          ) : filteredRadar.length > 0 ? (
            <div className="album-grid">
              {filteredRadar.map((item) => (
                <AlbumCard
                  key={item.id}
                  album={item.album}
                  badgeText={
                    item.isUnseen
                      ? "NUEVO"
                      : item.album.format === "ep"
                        ? "EP"
                        : item.album.format === "single"
                          ? "Sencillo"
                          : undefined
                  }
                />
              ))}
            </div>
          ) : (
            <p className="page-subtitle">
              Sigue artistas desde Buscar o Inicio para detectar automáticamente sus
              próximos lanzamientos.
            </p>
          )}
        </section>
      )}

      {/* FAVORITOS */}
      {subTab === "favorites" && (
        <section>
          <div className="section-header">
            <h2>Canciones favoritas</h2>
            {library.favorites.length > 0 && (
              <button
                type="button"
                className="pill-btn primary"
                onClick={() => void playTrack(library.favorites[0], library.favorites)}
              >
                <Play size={13} /> Reproducir todo
              </button>
            )}
          </div>
          {library.favorites.length > 0 ? (
            <div className="track-list">
              {library.favorites.map((track, idx) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  queueContext={library.favorites}
                  indexLabel={idx + 1}
                />
              ))}
            </div>
          ) : (
            <div className="panel">
              <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: 13.5 }}>
                Aún no tienes canciones en favoritos. Toca el corazón en cualquier canción
                para guardarla aquí.
              </p>
            </div>
          )}
        </section>
      )}

      {/* ARTISTAS SEGUIDOS */}
      {subTab === "artists" && (
        <section>
          <div className="section-header">
            <h2>Artistas seguidos</h2>
            <button
              type="button"
              className="pill-btn"
              onClick={() => setActiveTab("search")}
            >
              <Plus size={13} /> Seguir más artistas
            </button>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
              gap: 18,
            }}
          >
            {library.followedArtists.map((artist) => (
              <ArtistCard key={artist.name} artist={artist} />
            ))}
          </div>
        </section>
      )}

      {/* ÁLBUMES GUARDADOS */}
      {subTab === "albums" && (
        <section>
          <div className="section-header">
            <h2>Álbumes guardados</h2>
          </div>
          {library.savedAlbums.length > 0 ? (
            <div className="album-grid">
              {library.savedAlbums.map((album) => (
                <AlbumCard key={album.id} album={album} />
              ))}
            </div>
          ) : (
            <div className="panel">
              <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: 13.5 }}>
                Abre cualquier álbum o EP y pulsa “Guardar álbum” para tenerlo aquí.
              </p>
            </div>
          )}
        </section>
      )}

      {/* LISTAS PERSONALIZADAS */}
      {subTab === "playlists" && (
        <section>
          <form
            onSubmit={handleCreatePlaylist}
            style={{ display: "flex", gap: 8, marginBottom: 20, maxWidth: 480 }}
          >
            <input
              className="field-input"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Nombre de tu nueva lista..."
            />
            <button type="submit" className="pill-btn primary">
              <Plus size={14} /> Crear lista
            </button>
          </form>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {library.playlists.map((pl) => {
              const isOpen = expandedPlaylistId === pl.id;
              return (
                <div key={pl.id} className="panel">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedPlaylistId(isOpen ? null : pl.id)}
                      style={{
                        background: "transparent",
                        border: 0,
                        padding: 0,
                        color: "inherit",
                        textAlign: "left",
                      }}
                    >
                      <h3 style={{ margin: 0, fontSize: 17 }}>{pl.name}</h3>
                      <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {pl.tracks.length} canciones · Actualizada{" "}
                        {formatReleaseDate(pl.updatedAt)}
                      </span>
                    </button>

                    <div style={{ display: "flex", gap: 8 }}>
                      {pl.tracks.length > 0 && (
                        <button
                          type="button"
                          className="pill-btn primary"
                          onClick={() => void playTrack(pl.tracks[0], pl.tracks)}
                        >
                          <Play size={13} /> Reproducir
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Eliminar lista ${pl.name}`}
                        onClick={() => deletePlaylist(pl.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div style={{ marginTop: 14 }}>
                      {pl.tracks.length > 0 ? (
                        <div className="track-list">
                          {pl.tracks.map((track, idx) => (
                            <TrackRow
                              key={track.id}
                              track={track}
                              queueContext={pl.tracks}
                              indexLabel={idx + 1}
                              trailingAction={
                                <button
                                  type="button"
                                  className="icon-btn"
                                  style={{ width: 32, height: 32 }}
                                  aria-label="Quitar de la lista"
                                  onClick={() => removeTrackFromPlaylist(pl.id, track.id)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              }
                            />
                          ))}
                        </div>
                      ) : (
                        <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)" }}>
                          Lista vacía. Usa el botón “+” en cualquier canción para añadirla.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* OFFLINE AUTORIZADO */}
      {subTab === "offline" && (
        <section>
          <div className="section-header">
            <div>
              <h2>Offline autorizado (con licencia)</h2>
              <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-secondary)" }}>
                Solo se guardan localmente pistas cuyo proveedor y licencia permiten descarga
                expresa (Audius descargable o Jamendo Creative Commons). La app no extrae ni
                almacena audio protegido.
              </p>
            </div>
            {offlineRecords.length > 0 && (
              <button
                type="button"
                className="pill-btn primary"
                onClick={() =>
                  void playTrack(
                    offlineRecords[0].track,
                    offlineRecords.map((o) => o.track)
                  )
                }
              >
                <Play size={13} /> Reproducir offline
              </button>
            )}
          </div>

          {offlineRecords.length > 0 ? (
            <div className="track-list">
              {offlineRecords.map((rec, idx) => (
                <div key={rec.track.id}>
                  <TrackRow
                    track={rec.track}
                    queueContext={offlineRecords.map((o) => o.track)}
                    indexLabel={idx + 1}
                    trailingAction={
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ width: 32, height: 32 }}
                        aria-label="Eliminar de offline"
                        onClick={() => void deleteOfflineTrack(rec.track.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    }
                  />
                  <div
                    style={{
                      fontSize: 11,
                      color: "var(--text-tertiary)",
                      padding: "2px 12px 6px",
                    }}
                  >
                    {rec.attribution} · Licencia: {rec.licenseName}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="panel">
              <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: 13.5 }}>
                Aún no tienes pistas descargadas. Busca pistas con descarga habilitada en
                Audius o Jamendo y pulsa el ícono de descarga.
              </p>
            </div>
          )}
        </section>
      )}

      {/* HISTORIAL */}
      {subTab === "history" && (
        <section>
          <div className="section-header">
            <h2>Historial de reproducción</h2>
            {library.history.length > 0 && (
              <button type="button" className="pill-btn" onClick={clearHistory}>
                <Trash2 size={13} /> Limpiar historial
              </button>
            )}
          </div>
          {library.history.length > 0 ? (
            <div className="track-list">
              {library.history.map((entry, idx) => (
                <TrackRow
                  key={`${entry.track.id}-${entry.playedAt}`}
                  track={entry.track}
                  queueContext={library.history.map((h) => h.track)}
                  indexLabel={idx + 1}
                />
              ))}
            </div>
          ) : (
            <div className="panel">
              <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: 13.5 }}>
                Aquí aparecerán las canciones que reproduzcas.
              </p>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
