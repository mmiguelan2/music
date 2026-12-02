import React, { useEffect, useMemo, useState } from "react";
import { Play, Radio, Sparkles } from "lucide-react";
import { AlbumCard } from "../components/AlbumCard";
import { ArtistCard } from "../components/ArtistCard";
import { CarouselSection } from "../components/CarouselSection";
import { TrackRow } from "../components/TrackRow";
import { useApp } from "../context/AppContext";
import { FEATURED_ARTIST_SEEDS } from "../data/taxonomy";
import {
  dedupeById,
  enrichArtistsWithPhotos,
  fetchArtistReleasesForRadar,
  fetchCountryCharts,
  formatReleaseDate,
  loadCatalogSnapshot,
  searchCatalog,
} from "../services/catalogApi";
import type { Album, Artist, Track } from "../types/music";

export const HomeView: React.FC = () => {
  const {
    library,
    openAlbum,
    playTrack,
    setActiveTab,
    showToast,
  } = useApp();

  const [featuredArtists, setFeaturedArtists] = useState<Artist[]>([]);
  const [recentAlbums, setRecentAlbums] = useState<Album[]>([]);
  const [popularAlbums, setPopularAlbums] = useState<Album[]>([]);
  const [popularTracks, setPopularTracks] = useState<Track[]>([]);
  const [recommendedAlbums, setRecommendedAlbums] = useState<Album[]>([]);
  const [radarNewCount, setRadarNewCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [snapshotDate, setSnapshotDate] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function hydrateHome() {
      setLoading(true);
      const snapshot = await loadCatalogSnapshot();
      if (snapshot && active) {
        setFeaturedArtists(snapshot.featuredArtists);
        setRecentAlbums(snapshot.newReleases);
        setPopularAlbums(snapshot.popularAlbums);
        setPopularTracks(snapshot.popularTracks);
        setSnapshotDate(snapshot.updatedAt);
        setLoading(false);
      }

      // Live enrichment from real APIs
      try {
        const [usCharts, prCharts, radarLive] = await Promise.all([
          fetchCountryCharts("US"),
          fetchCountryCharts("PR"),
          fetchArtistReleasesForRadar(
            library.followedArtists.slice(0, 4),
            library.lastRadarSeenAt
          ),
        ]);

        if (!active) return;

        const mergedAlbums = dedupeById([
          ...radarLive.map((r) => r.album),
          ...prCharts.albums,
          ...usCharts.albums,
        ]);

        const sortedRecent = [...mergedAlbums].sort((a, b) => {
          const ta = a.releaseDate ? new Date(a.releaseDate).getTime() : 0;
          const tb = b.releaseDate ? new Date(b.releaseDate).getTime() : 0;
          return tb - ta;
        });

        if (sortedRecent.length > 0) setRecentAlbums(sortedRecent.slice(0, 14));
        if (usCharts.albums.length > 0) setPopularAlbums(usCharts.albums.slice(0, 14));
        if (prCharts.tracks.length > 0 || usCharts.tracks.length > 0) {
          setPopularTracks(dedupeById([...prCharts.tracks, ...usCharts.tracks]).slice(0, 10));
        }

        setRadarNewCount(radarLive.filter((r) => r.isUnseen).length);

        // Personal recommendations from user's favorite artist or top followed artist
        const seedName =
          library.favorites[0]?.artistName ||
          library.followedArtists[0]?.name ||
          "Bad Bunny";
        const recSearch = await searchCatalog(seedName, { limit: 14 });
        if (active) {
          const recCombined = dedupeById([
            ...recSearch.albums,
            ...recSearch.eps,
            ...prCharts.albums,
          ]).slice(0, 12);
          setRecommendedAlbums(recCombined);
        }

        // Ensure featured artists all have real photos
        if (!snapshot?.featuredArtists?.length) {
          const seeds: Artist[] = FEATURED_ARTIST_SEEDS.map((name) => ({
            id: name.toLowerCase(),
            name,
            source: "curated",
          }));
          const enriched = await enrichArtistsWithPhotos(seeds);
          if (active) setFeaturedArtists(enriched);
        }
      } catch {
        if (active && !snapshot) {
          showToast("No pudimos actualizar el catálogo en vivo. Mostrando caché.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void hydrateHome();
    return () => {
      active = false;
    };
  }, [library.followedArtists, library.favorites, library.lastRadarSeenAt, showToast]);

  const heroPrimary = recentAlbums[0];
  const heroSecondary = popularAlbums[0] || recentAlbums[1];
  const heroTrack = useMemo(() => popularTracks[0], [popularTracks]);

  return (
    <div className="page-container">
      <header className="page-header">
        <p className="eyebrow">INICIO · CATÁLOGO REAL</p>
        <h1 className="page-title">Novedades y esencia musical.</h1>
        <p className="page-subtitle">
          Lanzamientos recientes, artistas reales y listas por país y género.
          {snapshotDate
            ? ` Última sincronización: ${formatReleaseDate(snapshotDate)}.`
            : ""}
        </p>
      </header>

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
        eyebrow="FOTOGRAFÍAS REALES"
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

      {/* Lanzamientos populares (Canciones reproducibles) */}
      <section className="section-block">
        <div className="section-header">
          <div>
            <p className="eyebrow">TENDENCIAS EN CHARTS</p>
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
