import React from "react";
import { Disc3 } from "lucide-react";
import { useApp } from "../context/AppContext";
import { formatReleaseDate } from "../services/catalogApi";
import type { Album } from "../types/music";

interface AlbumCardProps {
  album: Album;
  badgeText?: string;
}

export const AlbumCard: React.FC<AlbumCardProps> = ({ album, badgeText }) => {
  const { openAlbum, openArtist } = useApp();
  const formatBadge =
    badgeText ||
    (album.format === "ep"
      ? "EP"
      : album.format === "single"
        ? "Sencillo"
        : undefined);

  return (
    <article className="album-card">
      <button
        type="button"
        onClick={() => openAlbum(album)}
        aria-label={`Abrir ${album.title} de ${album.artistName}`}
        style={{
          background: "transparent",
          border: 0,
          padding: 0,
          color: "inherit",
          textAlign: "left",
          width: "100%",
        }}
      >
        <div className="artwork-wrap">
          {album.artworkUrl ? (
            <img src={album.artworkUrl} alt={`Portada de ${album.title}`} loading="lazy" />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "var(--text-tertiary)",
              }}
            >
              <Disc3 size={34} />
            </div>
          )}
          {formatBadge && <span className="format-tag">{formatBadge}</span>}
        </div>
        <p className="card-title">{album.title}</p>
      </button>
      <button
        type="button"
        className="card-subtitle"
        onClick={() => openArtist(album.artistName, album.artistId)}
        style={{
          background: "transparent",
          border: 0,
          padding: 0,
          textAlign: "left",
        }}
      >
        {album.artistName}
      </button>
      <span className="card-meta">{formatReleaseDate(album.releaseDate)}</span>
    </article>
  );
};
