import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Globe2, Play, Radio, RefreshCw, Sparkles } from "lucide-react";
import { AlbumCard } from "../components/AlbumCard";
import { ArtistCard } from "../components/ArtistCard";
import { CarouselSection } from "../components/CarouselSection";
import { TrackRow } from "../components/TrackRow";
import { useApp } from "../context/AppContext";
import { COUNTRIES, FEATURED_ARTIST_SEEDS } from "../data/taxonomy";
import {
  clearCatalogCache,
  dedupeById,
  enrichArtistsWithPhotos,
  fetchArtistReleasesForRadar,
  fetchAudiusTrending,
  fetchCountryCharts,
  formatReleaseDate,
  formatTimestamp,
  loadCatalogSnapshot,
  searchCatalog,
} from "../services/catalogApi";
import type { Album, Artist, Track } from "../types/music";

const PRIORITY_LATIN_COUNTRIES = COUNTRIES.filter((c) =>
  ["VE", "CO", "MX"].includes(c.code)
);

export const HomeView: React.FC = () => {
  const {
    library,
    openAlbum,
    playTrack,
    setActiveTab,
    openExploreCountry,
    showToast,
  } = useApp();

  const [featuredArtists, setFeaturedArtists] = useState<Artist[]>([]);
  const [recentAlbums, setRecentAlbums] = useState<Album[]>([]);
  const [popularAlbums, setPopularAlbums] = useState<Album[]>([]);
  const [popularTracks, setPopularTracks] = useState<Track[]>([]);
  const [emergingTracks, setEmergingTracks] = useState<Track[]>([]);
  const [recommendedAlbums, setRecommendedAlbums] = useState<Album[]>([]);
  const [radarNewCount, setRadarNewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const hydrateHome = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) {
        setRefreshing(true);
        clearCatalogCache();
      } else {
        setLoading(true);
      }

      const snapshot = await loadCatalogSnapshot(forceRefresh);
      if (snapshot && !forceRefresh) {
        setFeaturedArtists(snapshot.featuredArtists);
        setRecentAlbums(snapshot.newReleases);
        setPopularAlbums(snapshot.popularAlbums);
        setPopularTracks(snapshot.popularTracks);
        setUpdatedAt(snapshot.updatedAt);
        setLoading(false);
      }

      try {
        const [veCharts, coCharts, mxCharts, audiusRes, radarLive] = await Promise.all([
          fetchCountryCharts("VE", forceRefresh),
          fetchCountryCharts("CO", forceRefresh),
          fetchCountryCharts("MX", forceRefresh),
          fetchAudiusTrending(8, forceRefresh),
          fetchArtistReleasesForRadar(
            library.followedArtists.slice(0, 4),
            library.lastRadarSeenAt,
            forceRefresh
          ),
        ]);

        const mergedAlbums = dedupeById([
          ...veCharts.albums,
          ...coCharts.albums,
          ...mxCharts.albums,
          ...radarLive.map((r) => r.album),
        ]);

        const sortedRecent = [...mergedAlbums].sort((a, b) => {
          const ta = a.releaseDate ? new Date(a.releaseDate).getTime() : 0;
          const tb = b.releaseDate ? new Date(b.releaseDate).getTime() : 0;
          return tb - ta;
        });

        if (sortedRecent.length > 0) setRecentAlbums(sortedRecent.slice(0, 14));
        const latinPopularAlbums = dedupeById([
          ...coCharts.albums,
          ...mxCharts.albums,
          ...veCharts.albums,
        ]);
        if (latinPopularAlbums.length > 0) {
          setPopularAlbums(latinPopularAlbums.slice(0, 14));
        }

        const latinTracks = dedupeById([
          ...veCharts.tracks,
          ...coCharts.tracks,
          ...mxCharts.tracks,
        ]);
        if (latinTracks.length > 0) {
          setPopularTracks(latinTracks.slice(0, 10));
        }

        if (audiusRes.length > 0) {
          setEmergingTracks(audiusRes);
        }

        setRadarNewCount(radarLive.filter((r) => r.isUnseen).length);
        setUpdatedAt(new Date().toISOString());

        const seedName =
          library.favorites[0]?.artistName ||
          library.followedArtists[0]?.name ||
          "Rawayana";
        const recSearch = await searchCatalog(seedName, {
          limit: 12,
          forceRefresh,
        });
        const recCombined = dedupeById([
          ...recSearch.albums,
          ...recSearch.eps,
          ...coCharts.albums,
        ]).slice(0, 12);
        setRecommendedAlbums(recCombined);

        if (!snapshot?.featuredArtists?.length) {
          const seeds: Artist[] = FEATURED_ARTIST_SEEDS.slice(0, 14).map((name) => ({
            id: name.toLowerCase(),
            name,
            source: "curated",
          }));
          const enriched = await enrichArtistsWithPhotos(seeds);
          setFeaturedArtists(enriched);
        }

        if (forceRefresh) {
          showToast("Catálogo actualizado desde las APIs oficiales.");
        }
      } catch {
        if (!snapshot) {
          showToast("No pudimos actualizar el catálogo en vivo. Mostrando caché.");
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [library.followedArtists, library.favorites, library.lastRadarSeenAt, showToast]
  );

  useEffect(() => {
    void hydrateHome(false);
  }, [hydrateHome]);

  const heroPrimary = recentAlbums[0];
  const heroSecondary = popularAlbums[0] || recentAlbums[1];
  const heroTrack = useMemo(() => popularTracks[0], [popularTracks]);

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
            <p className="eyebrow">INICIO · MÚSICA LATINA Y GLOBAL</p>
            <h1 className="page-title">Novedades y esencia musical.</h1>
            <p className="page-subtitle">
              Prioridad editorial en Venezuela, Colombia y México junto al catálogo
              global. Actualizado: {formatTimestamp(updatedAt || undefined)} · Fuentes:
              Apple RSS, iTunes, Deezer y Audius.
            </p>
          </div>
          <button
            type="button"
            className="pill-btn"
            onClick={() => void hydrateHome(true)}
            disabled={refreshing}
          >
            <RefreshCw size={13} /> {refreshing ? "Actualizando..." : "Actualizar ahora"}
          </button>
        </div>
      </header>

      {/* Sección Principal: Música Latina (VE · CO · MX) */}
      <section className="section-block" style={{ marginTop: 18 }} aria-label="Música Latina">
        <div className="section-header">
          <div>
            <p className="eyebrow">SECCIÓN PRINCIPAL · MÚSICA LATINA</p>
            <h2>Venezuela, Colombia y México al frente</h2>
          </div>
          <button
            type="button"
            className="pill-btn"
            onClick={() => setActiveTab("explore")}
          >
            <Globe2 size={13} /> Ver los {COUNTRIES.length} países
          </button>
        </div>
        <div className="genre-grid">
          {PRIORITY_LATIN_COUNTRIES.map((country) => (
            <button
              key={country.code}
              type="button"
              className="genre-tile"
              style={{
                background:
                  country.code === "VE"
                    ? "linear-gradient(135deg, #33240f, #131325)"
                    : country.code === "CO"
                      ? "linear-gradient(135deg, #2d2310, #161826)"
                      : "linear-gradient(135deg, #132a1b, #141418)",
              }}
              onClick={() => openExploreCountry(country.code)}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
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
      </section>

      {/* Spotlight Hero */}
      <section aria-label="Novedades musicales">
        <div className="spotlight-grid">
          {heroPrimary ? (
            <div
              className="spotlight-card"
              onClick={() => openAlbum(heroPrimary)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") openAlbum(heroPrimary);
              }}
            >
              {heroPrimary.artworkUrl && (
                <img
                  className="spotlight-bg"
                  src={heroPrimary.artworkUrl}
                  alt={heroPrimary.title}
                />
              )}
              <div className="spotlight-scrim" />
              <div className="spotlight-content">
                <span className="spotlight-badge">NOVEDAD DESTACADA</span>
                <h2 className="spotlight-title">{heroPrimary.title}</h2>
                <p className="spotlight-meta">
                  {heroPrimary.artistName} · {formatReleaseDate(heroPrimary.releaseDate)}
                </p>
                <div className="spotlight-actions">
                  <button
                    type="button"
                    className="pill-btn primary"
                    onClick={(e) => {
                      e.stopPropagation();
                      openAlbum(heroPrimary);
                    }}
                  >
                    <Play size={14} /> Ver álbum
                  </button>
                  <button
                    type="button"
                    className="pill-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTab("library");
                    }}
                  >
                    <Radio size={14} /> Radar ({radarNewCount || library.followedArtists.length})
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="skeleton" style={{ height: 240 }} />
          )}

          {heroSecondary ? (
            <div
              className="spotlight-card"
              onClick={() =>
                heroTrack ? void playTrack(heroTrack, popularTracks) : openAlbum(heroSecondary)
              }
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") openAlbum(heroSecondary);
              }}
            >
              {(heroTrack?.artworkUrl || heroSecondary.artworkUrl) && (
                <img
                  className="spotlight-bg"
                  src={heroTrack?.artworkUrl || heroSecondary.artworkUrl}
                  alt={heroTrack?.title || heroSecondary.title}
                />
              )}
              <div className="spotlight-scrim" />
              <div className="spotlight-content">
                <span className="spotlight-badge">LANZAMIENTO POPULAR</span>
                <h2 className="spotlight-title">
                  {heroTrack ? heroTrack.title : heroSecondary.title}
                </h2>
                <p className="spotlight-meta">
                  {heroTrack ? heroTrack.artistName : heroSecondary.artistName}
                </p>
                <div className="spotlight-actions">
                  {heroTrack && (
                    <button
                      type="button"
                      className="pill-btn primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        void playTrack(heroTrack, popularTracks);
                      }}
                    >
                      <Play size={14} /> Escuchar vista previa
                    </button>
                  )}
                  <button
                    type="button"
                    className="pill-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveTab("dj");
                    }}
                  >
                    <Sparkles size={14} /> Abrir Mi DJ
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="skeleton" style={{ height: 240 }} />
          )}
        </div>
      </section>

      {/* Álbumes recientes */}
      <CarouselSection
        eyebrow="ESTRENOS"
        title="Álbumes recientes"
        actionLabel="Ver en Radar"
        onAction={() => setActiveTab("library")}
      >
        {loading && recentAlbums.length === 0
          ? [1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="carousel-item">
                <div className="skeleton" style={{ width: "100%", aspectRatio: "1" }} />
              </div>
            ))
          : recentAlbums.map((album) => (
              <div key={album.id} className="carousel-item">
                <AlbumCard album={album} />
              </div>
            ))}
      </CarouselSection>

      {/* Artistas destacados */}
      <CarouselSection
        eyebrow="FOTOGRAFÍAS REALES · VE · CO · MX · GLOBAL"
        title="Artistas destacados"
        actionLabel="Buscar artistas"
        onAction={() => setActiveTab("search")}
      >
        {featuredArtists.map((artist) => (
          <div key={artist.id} className="carousel-item artist-item">
            <ArtistCard artist={artist} />
          </div>
        ))}
      </CarouselSection>

      {/* Lanzamientos populares */}
      <section className="section-block">
        <div className="section-header">
          <div>
            <p className="eyebrow">TENDENCIAS LATINAS Y CHARTS</p>
            <h2>Lanzamientos populares</h2>
          </div>
          {popularTracks.length > 0 && (
            <button
              type="button"
              className="pill-btn"
              onClick={() => void playTrack(popularTracks[0], popularTracks)}
            >
              <Play size={13} /> Reproducir todo
            </button>
          )}
        </div>
        <div className="track-list">
          {popularTracks.slice(0, 8).map((track, idx) => (
            <TrackRow
              key={track.id}
              track={track}
              queueContext={popularTracks}
              indexLabel={idx + 1}
            />
          ))}
        </div>
      </section>

      {/* Artistas emergentes & independientes (Audius stream completo) */}
      {emergingTracks.length > 0 && (
        <section className="section-block">
          <div className="section-header">
            <div>
              <p className="eyebrow">INDEPENDIENTES Y EMERGENTES · STREAM AUTORIZADO AUDIUS</p>
              <h2>Descubrimiento independiente</h2>
            </div>
            <button
              type="button"
              className="pill-btn"
              onClick={() => void playTrack(emergingTracks[0], emergingTracks)}
            >
              <Play size={13} /> Reproducir streams
            </button>
          </div>
          <div className="track-list">
            {emergingTracks.slice(0, 6).map((track, idx) => (
              <TrackRow
                key={track.id}
                track={track}
                queueContext={emergingTracks}
                indexLabel={idx + 1}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recomendaciones */}
      {recommendedAlbums.length > 0 && (
        <CarouselSection
          eyebrow="PARA TI"
          title="Recomendaciones según tus gustos"
          actionLabel="Generar sesión DJ"
          onAction={() => setActiveTab("dj")}
        >
          {recommendedAlbums.map((album) => (
            <div key={album.id} className="carousel-item">
              <AlbumCard album={album} />
            </div>
          ))}
        </CarouselSection>
      )}
    </div>
  );
};
