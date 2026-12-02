import React, { useEffect, useState } from "react";
import { useApp } from "../context/AppContext";
import { fetchArtistPhoto } from "../services/catalogApi";
import type { Artist } from "../types/music";

interface ArtistCardProps {
  artist: Artist;
}

export const ArtistCard: React.FC<ArtistCardProps> = ({ artist }) => {
  const { openArtist } = useApp();
  const [photo, setPhoto] = useState<string | undefined>(artist.photoUrl);
  const [triedFallback, setTriedFallback] = useState(false);

  useEffect(() => {
    let active = true;
    setPhoto(artist.photoUrl);
    setTriedFallback(false);
    if (!artist.photoUrl) {
      void fetchArtistPhoto(artist.name).then((resolved) => {
        if (active && resolved) setPhoto(resolved);
      });
    }
    return () => {
      active = false;
    };
  }, [artist.name, artist.photoUrl]);

  const handleImageError = () => {
    if (triedFallback) {
      setPhoto(undefined);
      return;
    }
    setTriedFallback(true);
    void fetchArtistPhoto(artist.name, { skipDeezer: true }).then((fallback) => {
      setPhoto(fallback && fallback !== photo ? fallback : undefined);
    });
  };

  const initials = artist.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  return (
    <button
      type="button"
      className="artist-card"
      onClick={() => openArtist(artist.name, artist.id, { ...artist, photoUrl: photo })}
      aria-label={`Abrir perfil de ${artist.name}`}
    >
      <div className="artist-avatar">
        {photo ? (
          <img src={photo} alt={artist.name} loading="lazy" onError={handleImageError} />
        ) : (
          <span className="artist-initials">{initials || "M"}</span>
        )}
      </div>
      <span className="artist-name">{artist.name}</span>
      {artist.genre && <span className="artist-genre">{artist.genre}</span>}
    </button>
  );
};
