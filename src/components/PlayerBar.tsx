import React from "react";
import {
  ChevronDown,
  ExternalLink,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatDuration } from "../services/catalogApi";

export const PlayerBar: React.FC = () => {
  const {
    currentTrack,
    queue,
    isPlaying,
    currentTime,
    duration,
    playbackMode,
    musicKitStatus,
    shuffle,
    repeatMode,
    nowPlayingOpen,
    setNowPlayingOpen,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    isFavorite,
    toggleFavorite,
    connectAppleMusic,
    playTrack,
    openArtist,
  } = useApp();

  if (!currentTrack) return null;

  const progressPct =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const fav = isFavorite(currentTrack.id);
  const isFullMode =
    playbackMode === "musickit" || playbackMode === "authorized-stream";
  const officialUrl =
    currentTrack.externalUrl ||
    currentTrack.appleMusicUrl ||
    currentTrack.deezerUrl;

  return (
    <>
      {/* Floating Mini Player */}
      <div
        className="mini-player"
        role="region"
        aria-label="Reproductor actual"
      >
        <button
          type="button"
          onClick={() => setNowPlayingOpen(true)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 11,
            flex: 1,
            minWidth: 0,
            background: "transparent",
            border: 0,
            padding: 0,
            color: "inherit",
            textAlign: "left",
          }}
        >
          <img
            src={currentTrack.artworkUrl}
            alt={currentTrack.title}
            style={{
              width: 44,
              height: 44,
              borderRadius: 9,
              objectFit: "cover",
              flexShrink: 0,
            }}
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 13.5,
                fontWeight: 650,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {currentTrack.title}
            </div>
            <div
              style={{
                fontSize: 11.5,
                color: "var(--text-secondary)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <span>{currentTrack.artistName}</span>
              <span
                className={`playback-badge ${isFullMode ? "full" : "preview"}`}
                style={{ padding: "1px 6px", fontSize: 9 }}
              >
                {playbackMode === "musickit"
                  ? "Completa"
                  : playbackMode === "authorized-stream"
                    ? `Stream · ${currentTrack.source.toUpperCase()}`
                    : "Preview 30s"}
              </span>
            </div>
          </div>
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            className={`icon-btn ${fav ? "active" : ""}`}
            style={{ width: 34, height: 34 }}
            aria-label="Favorito"
            onClick={() => toggleFavorite(currentTrack)}
          >
            <Heart size={15} fill={fav ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            className="icon-btn"
            style={{
              width: 38,
              height: 38,
              background: "var(--text-primary)",
              color: "#09090b",
            }}
            aria-label={isPlaying ? "Pausar" : "Reproducir"}
            onClick={togglePlayPause}
          >
            {isPlaying ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 34, height: 34 }}
            aria-label="Siguiente pista"
            onClick={playNext}
          >
            <SkipForward size={15} />
          </button>
        </div>

        <div className="mini-progress">
          <div className="mini-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Full-Screen Now Playing Sheet */}
      {nowPlayingOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNowPlayingOpen(false);
          }}
        >
          <div className="now-playing-sheet" role="dialog" aria-label="Ahora suena">
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 18,
              }}
            >
              <button
                type="button"
                className="icon-btn"
                aria-label="Cerrar reproductor"
                onClick={() => setNowPlayingOpen(false)}
              >
                <ChevronDown size={18} />
              </button>
              <span
                className={`playback-badge ${isFullMode ? "full" : "preview"}`}
              >
                {playbackMode === "musickit"
                  ? "Completa · Apple MusicKit"
                  : playbackMode === "authorized-stream"
                    ? `Stream autorizado · ${currentTrack.source.toUpperCase()}`
                    : "Vista previa legal · 30s"}
              </span>
              <button
                type="button"
                className={`icon-btn ${fav ? "active" : ""}`}
                aria-label="Guardar en favoritos"
                onClick={() => toggleFavorite(currentTrack)}
              >
                <Heart size={16} fill={fav ? "currentColor" : "none"} />
              </button>
            </div>

            <div
              style={{
                width: "100%",
                maxWidth: 320,
                aspectRatio: "1",
                margin: "0 auto 22px",
                borderRadius: 18,
                overflow: "hidden",
                boxShadow: "0 24px 55px rgba(0,0,0,0.65)",
                border: "1px solid var(--border-strong)",
              }}
            >
              <img
                src={currentTrack.artworkUrl}
                alt={currentTrack.title}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: 22,
                  fontWeight: 800,
                  letterSpacing: -0.5,
                }}
              >
                {currentTrack.title}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setNowPlayingOpen(false);
                  openArtist(currentTrack.artistName, currentTrack.artistId);
                }}
                style={{
                  background: "transparent",
                  border: 0,
                  padding: 0,
                  color: "var(--accent)",
                  fontSize: 15,
                  fontWeight: 600,
                  marginTop: 4,
                }}
              >
                {currentTrack.artistName}
              </button>
            </div>

            {/* Scrubber */}
            <div style={{ marginBottom: 16 }}>
              <input
                type="range"
                className="range-slider"
                min={0}
                max={Math.max(1, Math.floor(duration))}
                value={Math.floor(currentTime)}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Progreso de reproducción"
              />
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: 11,
                  color: "var(--text-secondary)",
                  marginTop: 4,
                }}
              >
                <span>{formatDuration(currentTime)}</span>
                <span>{formatDuration(duration)}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                maxWidth: 300,
                margin: "0 auto 20px",
              }}
            >
              <button
                type="button"
                className={`icon-btn ${shuffle ? "active" : ""}`}
                aria-label="Aleatorio"
                onClick={toggleShuffle}
              >
                <Shuffle size={17} />
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 46, height: 46 }}
                aria-label="Anterior"
                onClick={playPrevious}
              >
                <SkipBack size={20} />
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{
                  width: 62,
                  height: 62,
                  background: "var(--text-primary)",
                  color: "#09090b",
                }}
                aria-label={isPlaying ? "Pausar" : "Reproducir"}
                onClick={togglePlayPause}
              >
                {isPlaying ? <Pause size={26} /> : <Play size={26} />}
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 46, height: 46 }}
                aria-label="Siguiente"
                onClick={playNext}
              >
                <SkipForward size={20} />
              </button>
              <button
                type="button"
                className={`icon-btn ${repeatMode !== "off" ? "active" : ""}`}
                aria-label="Repetir"
                onClick={cycleRepeatMode}
              >
                {repeatMode === "one" ? (
                  <Repeat1 size={17} />
                ) : (
                  <Repeat size={17} />
                )}
              </button>
            </div>

            {/* Legal Full-Playback Upgrade Panel */}
            <div
              style={{
                borderRadius: 14,
                padding: 13,
                background: "rgba(255,255,255,0.04)",
                border: "1px solid var(--border-subtle)",
                marginBottom: 16,
                fontSize: 12,
                color: "var(--text-secondary)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <ShieldCheck size={15} color="var(--accent)" />
                  {playbackMode === "musickit"
                    ? "Reproduciendo pista completa autorizada"
                    : playbackMode === "authorized-stream"
                      ? currentTrack.licenseName || "Stream autorizado por el proveedor oficial"
                      : "Reproducción legal: vista previa oficial de 30 s"}
                </span>
                <div style={{ display: "flex", gap: 8 }}>
                  {musicKitStatus === "needs_login" && (
                    <button
                      type="button"
                      className="pill-btn primary"
                      onClick={() => void connectAppleMusic()}
                    >
                      Conectar Apple Music
                    </button>
                  )}
                  {officialUrl && (
                    <a
                      href={officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pill-btn"
                      style={{ textDecoration: "none" }}
                    >
                      Abrir fuente <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Queue Preview */}
            {queue.length > 1 && (
              <div>
                <p
                  className="eyebrow"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <ListMusic size={13} /> Cola ({queue.length})
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {queue.slice(0, 8).map((qTrack) => (
                    <button
                      key={qTrack.id}
                      type="button"
                      onClick={() => void playTrack(qTrack, queue)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "7px 9px",
                        borderRadius: 10,
                        border: "1px solid var(--border-subtle)",
                        background:
                          qTrack.id === currentTrack.id
                            ? "var(--accent-soft)"
                            : "rgba(255,255,255,0.02)",
                        color: "inherit",
                        textAlign: "left",
                      }}
                    >
                      <img
                        src={qTrack.artworkUrl}
                        alt={qTrack.title}
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 6,
                          objectFit: "cover",
                        }}
                      />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {qTrack.title}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                          {qTrack.artistName}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
