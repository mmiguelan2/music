import React, { useCallback, useEffect, useState } from "react";
import { Globe2, Music2, Play, RefreshCw } from "lucide-react";
import { AlbumCard } from "../components/AlbumCard";
import { ArtistCard } from "../components/ArtistCard";
import { TrackRow } from "../components/TrackRow";
import { useApp } from "../context/AppContext";
import { COUNTRIES, GENRES } from "../data/taxonomy";
import {
  clearCatalogCache,
  fetchCountryCharts,
  fetchGenreCatalog,
  formatTimestamp,
  loadCatalogSnapshot,
} from "../services/catalogApi";
import type { Album, Artist, Track } from "../types/music";

export const ExploreView: React.FC = () => {
  const {
    playTrack,
    requestedCountryCode,
    clearRequestedCountry,
    showToast,
  } = useApp();
  const [section, setSection] = useState<"genres" | "countries">("genres");
  const [selectedGenreId, setSelectedGenreId] = useState(GENRES[0].id);
  const [selectedCountryCode, setSelectedCountryCode] = useState(COUNTRIES[0].code);

  const [albums, setAlbums] = useState<Album[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [providerLabel, setProviderLabel] = useState("iTunes / Deezer / Audius");
  const [isOfficialChart, setIsOfficialChart] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string>("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (requestedCountryCode) {
      setSection("countries");
      setSelectedCountryCode(requestedCountryCode);
      clearRequestedCountry();
    }
  }, [requestedCountryCode, clearRequestedCountry]);

  const activeGenre = GENRES.find((g) => g.id === selectedGenreId) || GENRES[0];
  const activeCountry =
    COUNTRIES.find((c) => c.code === selectedCountryCode) || COUNTRIES[0];

  const loadExploreData = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) clearCatalogCache();
      setLoading(true);
      try {
        if (section === "genres") {
          const res = await fetchGenreCatalog(selectedGenreId, forceRefresh);
          setAlbums(res.albums);
          setTracks(res.tracks);
          setArtists(res.artists);
          setProviderLabel("Búsqueda multifuente (iTunes · Deezer · Audius)");
          setIsOfficialChart(false);
          setUpdatedAt(res.updatedAt);
        } else {
          setArtists([]);
          if (!forceRefresh) {
            const snap = await loadCatalogSnapshot();
            const preloaded = snap?.countryHighlights?.[selectedCountryCode];
            if (preloaded && (preloaded.albums.length || preloaded.tracks.length)) {
              setAlbums(preloaded.albums);
              setTracks(preloaded.tracks);
              setProviderLabel(
                preloaded.providerLabel || "Apple Marketing Tools RSS + iTunes"
              );
              setIsOfficialChart(Boolean(preloaded.isOfficialChart));
              setUpdatedAt(snap?.updatedAt || "");
              setLoading(false);
            }
          }
          const res = await fetchCountryCharts(selectedCountryCode, forceRefresh);
          if (res.albums.length) setAlbums(res.albums);
          if (res.tracks.length) setTracks(res.tracks);
          setProviderLabel(res.providerLabel);
          setIsOfficialChart(res.isOfficialChart);
          setUpdatedAt(res.updatedAt);
        }
        if (forceRefresh) showToast("Explorador actualizado.");
      } finally {
        setLoading(false);
      }
    },
    [section, selectedGenreId, selectedCountryCode, showToast]
  );

  useEffect(() => {
    void loadExploreData(false);
  }, [loadExploreData]);

  return (
    <div className="page-container">
      <header className="page-header">
        <p className="eyebrow">EXPLORAR · MÚSICA LATINA Y GLOBAL</p>
        <h1 className="page-title">Géneros y países</h1>
        <p className="page-subtitle">
          Prioridad para Venezuela, Colombia y México, escenas latinas y rankings
          oficiales verificables por territorio.
        </p>

        <div className="chips-row" style={{ marginTop: 14 }}>
          <button
            type="button"
            className={`chip ${section === "genres" ? "active" : ""}`}
            onClick={() => setSection("genres")}
          >
            <Music2 size={13} style={{ verticalAlign: "-2px", marginRight: 6 }} />
            Géneros ({GENRES.length})
          </button>
          <button
            type="button"
            className={`chip ${section === "countries" ? "active" : ""}`}
            onClick={() => setSection("countries")}
          >
            <Globe2 size={13} style={{ verticalAlign: "-2px", marginRight: 6 }} />
            Países ({COUNTRIES.length})
          </button>
        </div>
      </header>

      {section === "genres" ? (
        <div className="genre-grid">
          {GENRES.map((genre) => (
            <button
              key={genre.id}
              type="button"
              className={`genre-tile ${selectedGenreId === genre.id ? "active" : ""}`}
              style={{
                background: `linear-gradient(135deg, ${genre.accentFrom}, ${genre.accentTo})`,
              }}
              onClick={() => setSelectedGenreId(genre.id)}
            >
              <h3>{genre.name}</h3>
              <p>{genre.subtitle}</p>
            </button>
          ))}
        </div>
      ) : (
        <div className="genre-grid">
          {COUNTRIES.map((country) => (
            <button
              key={country.code}
              type="button"
              className={`genre-tile ${
                selectedCountryCode === country.code ? "active" : ""
              }`}
              style={{
                background:
                  selectedCountryCode === country.code
                    ? "linear-gradient(135deg, #32121e, #121217)"
                    : country.priorityLatin
                      ? "linear-gradient(135deg, #211a26, #111116)"
                      : "linear-gradient(135deg, #1b1b22, #101015)",
              }}
              onClick={() => setSelectedCountryCode(country.code)}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3>{country.name}</h3>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: "var(--accent)",
                    letterSpacing: 1,
                  }}
                >
                  {country.code}
                </span>
              </div>
              <p>{country.regionLabel}</p>
            </button>
          ))}
        </div>
      )}

      {/* Results for selected Genre or Country */}
      <section className="section-block">
        <div className="section-header">
          <div>
            <p className="eyebrow">
              {section === "genres"
                ? "SELECCIÓN DE GÉNERO"
                : isOfficialChart
                  ? "RANKING OFICIAL DEL TERRITORIO"
                  : "DESCUBRIMIENTO POR ESCENA (SIN CHART RSS OFICIAL)"}
            </p>
            <h2>
              {section === "genres" ? activeGenre.name : activeCountry.name}
            </h2>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: "var(--text-secondary)" }}>
              Fuente: {providerLabel} · Actualizado: {formatTimestamp(updatedAt)}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="pill-btn"
              onClick={() => void loadExploreData(true)}
              disabled={loading}
            >
              <RefreshCw size={13} /> Actualizar
            </button>
            {tracks.length > 0 && (
              <button
                type="button"
                className="pill-btn primary"
                onClick={() => void playTrack(tracks[0], tracks)}
              >
                <Play size={13} /> Reproducir lista
              </button>
            )}
          </div>
        </div>

        {loading && albums.length === 0 && tracks.length === 0 ? (
          <div className="album-grid">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton" style={{ aspectRatio: "1" }} />
            ))}
          </div>
        ) : (
          <>
            {artists.length > 0 && (
              <div style={{ marginBottom: 28 }}>
                <p className="eyebrow">ARTISTAS DEL GÉNERO</p>
                <div className="carousel-track">
                  {artists.map((artist) => (
                    <div key={artist.id} className="carousel-item artist-item">
                      <ArtistCard artist={artist} />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tracks.length > 0 && (
              <div style={{ marginBottom: 30 }}>
                <p className="eyebrow">CANCIONES DESTACADAS</p>
                <div className="track-list">
                  {tracks.slice(0, 12).map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      queueContext={tracks}
                      indexLabel={idx + 1}
                    />
                  ))}
                </div>
              </div>
            )}

            {albums.length > 0 && (
              <div>
                <p className="eyebrow">ÁLBUMES Y LANZAMIENTOS</p>
                <div className="album-grid">
                  {albums.slice(0, 14).map((album) => (
                    <AlbumCard key={album.id} album={album} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
