import React from "react";
import { Heart, ListPlus, Pause, Play, Plus } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatDuration } from "../services/catalogApi";
import type { Track } from "../types/music";

interface TrackRowProps {
  track: Track;
  queueContext?: Track[];
  indexLabel?: number;
  trailingAction?: React.ReactNode;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  queueContext,
  indexLabel,
  trailingAction,
}) => {
  const {
    currentTrack,
    isPlaying,
    playbackMode,
    musicKitStatus,
    playTrack,
    togglePlayPause,
    isFavorite,
    toggleFavorite,
    addToQueue,
    setPlaylistPickerTrack,
    openArtist,
  } = useApp();

  const isCurrent = currentTrack?.id === track.id;
  const fav = isFavorite(track.id);
  const fullMode =
    (isCurrent && playbackMode === "musickit") ||
    (musicKitStatus === "authorized" && track.source !== "deezer");

  const handlePlay = () => {
    if (isCurrent) {
      togglePlayPause();
    } else {
      void playTrack(track, queueContext);
    }
  };

  return (
    <div className={`track-row ${isCurrent ? "playing" : ""}`}>
      {typeof indexLabel === "number" && (
        <span
          style={{
            width: 22,
            textAlign: "center",
            fontSize: 12,
            color: isCurrent ? "var(--accent)" : "var(--text-tertiary)",
            fontWeight: 700,
          }}
        >
          {indexLabel}
        </span>
      )}

      <button
        type="button"
        className="track-cover-btn"
        onClick={handlePlay}
        aria-label={
          isCurrent && isPlaying
            ? `Pausar ${track.title}`
            : `Reproducir ${track.title}`
        }
      >
        {track.artworkUrl ? (
          <img src={track.artworkUrl} alt={track.title} loading="lazy" />
        ) : null}
        <span className="track-play-overlay">
          {isCurrent && isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </span>
      </button>

      <div className="track-info">
        <div className="track-title">
          <span
            style={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: isCurrent ? "var(--accent)" : "inherit",
            }}
          >
            {track.title}
          </span>
          {track.explicit && <span className="explicit-tag">E</span>}
        </div>
        <div className="track-artist">
          <button
            type="button"
            onClick={() => openArtist(track.artistName, track.artistId)}
            style={{
              background: "transparent",
              border: 0,
              padding: 0,
              color: "inherit",
              fontSize: "inherit",
            }}
          >
            {track.artistName}
          </button>
          {track.albumTitle ? ` · ${track.albumTitle}` : ""}
        </div>
      </div>

      <span className={`playback-badge ${fullMode ? "full" : "preview"}`}>
        {fullMode ? "Completa" : track.previewUrl ? "Preview 30s" : "Apple Music"}
      </span>

      <span className="track-duration">{formatDuration(track.durationSec)}</span>

      <div className="track-actions">
        <button
          type="button"
          className={`icon-btn ${fav ? "active" : ""}`}
          style={{ width: 32, height: 32 }}
          aria-label={fav ? "Quitar de favoritos" : "Guardar en favoritos"}
          onClick={() => toggleFavorite(track)}
        >
          <Heart size={14} fill={fav ? "currentColor" : "none"} />
        </button>
        <button
          type="button"
          className="icon-btn"
          style={{ width: 32, height: 32 }}
          aria-label="Añadir a una lista"
          onClick={() => setPlaylistPickerTrack(track)}
        >
          <Plus size={14} />
        </button>
        <button
          type="button"
          className="icon-btn"
          style={{ width: 32, height: 32 }}
          aria-label="Añadir a la cola"
          onClick={() => addToQueue(track)}
        >
          <ListPlus size={14} />
        </button>
        {trailingAction}
      </div>
    </div>
  );
};
