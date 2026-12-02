import React, { useEffect, useState } from "react";
import { Search as SearchIcon } from "lucide-react";
import { AlbumCard } from "../components/AlbumCard";
import { ArtistCard } from "../components/ArtistCard";
import { TrackRow } from "../components/TrackRow";
import { searchCatalog } from "../services/catalogApi";
import type { Album, Artist, Track } from "../types/music";

type SearchFilter = "all" | "artists" | "tracks" | "albums" | "eps" | "singles";

const QUICK_ARTISTS = ["Bad Bunny", "Álvaro Díaz", "Fuerza Regida", "Rauw Alejandro", "Feid"];

export const SearchView: React.FC = () => {
  const [query, setQuery] = useState("Bad Bunny");
  const [submittedQuery, setSubmittedQuery] = useState("Bad Bunny");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [loading, setLoading] = useState(false);

  const [artists, setArtists] = useState<Artist[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [eps, setEps] = useState<Album[]>([]);
  const [singles, setSingles] = useState<Album[]>([]);

  useEffect(() => {
    let active = true;
    const term = submittedQuery.trim();
    if (!term) return;
    setLoading(true);
    void searchCatalog(term, { limit: 24 })
      .then((res) => {
        if (!active) return;
        setArtists(res.artists);
        setTracks(res.tracks);
        setAlbums(res.albums);
        setEps(res.eps);
        setSingles(res.singles);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [submittedQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) setSubmittedQuery(query.trim());
  };

  const tabs: Array<{ id: SearchFilter; label: string; count: number }> = [
    {
      id: "all",
      label: "Todo",
      count: artists.length + tracks.length + albums.length + eps.length + singles.length,
    },
    { id: "artists", label: "Artistas", count: artists.length },
    { id: "tracks", label: "Canciones", count: tracks.length },
    { id: "albums", label: "Álbumes", count: albums.length },
    { id: "eps", label: "EP", count: eps.length },
    { id: "singles", label: "Sencillos", count: singles.length },
  ];

  return (
    <div className="page-container">
      <header className="page-header">
        <p className="eyebrow">BUSCAR EN EL CATÁLOGO</p>
        <h1 className="page-title">Encuentra cualquier lanzamiento.</h1>
      </header>

      <form onSubmit={handleSubmit} className="search-box">
        <SearchIcon size={18} color="var(--text-secondary)" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Artistas, canciones, álbumes, EP o sencillos"
          aria-label="Buscar música"
        />
        <button type="submit" className="pill-btn primary">
          Buscar
        </button>
      </form>

      {/* Quick Filters preserved from initial ZIP + expanded */}
      <div className="chips-row" aria-label="Búsquedas rápidas">
        {QUICK_ARTISTS.map((name) => (
          <button
            key={name}
            type="button"
            className={`chip ${submittedQuery.toLowerCase() === name.toLowerCase() ? "active" : ""}`}
            onClick={() => {
              setQuery(name);
              setSubmittedQuery(name);
            }}
          >
            {name}
          </button>
        ))}
      </div>

      {/* Category Filter Tabs */}
      <div className="chips-row" role="tablist" aria-label="Tipo de resultado">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filter === tab.id}
            className={`chip ${filter === tab.id ? "active" : ""}`}
            onClick={() => setFilter(tab.id)}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {loading ? (
        <div className="section-block album-grid">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="skeleton" style={{ aspectRatio: "1" }} />
          ))}
        </div>
      ) : (
        <>
          {(filter === "all" || filter === "artists") && artists.length > 0 && (
            <section className="section-block">
              <div className="section-header">
                <h2>Artistas</h2>
              </div>
              <div className="carousel-track">
                {artists.map((artist) => (
                  <div key={artist.id} className="carousel-item artist-item">
                    <ArtistCard artist={artist} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {(filter === "all" || filter === "tracks") && tracks.length > 0 && (
            <section className="section-block">
              <div className="section-header">
                <h2>Canciones</h2>
              </div>
              <div className="track-list">
                {(filter === "all" ? tracks.slice(0, 8) : tracks).map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    queueContext={tracks}
                    indexLabel={idx + 1}
                  />
                ))}
              </div>
            </section>
          )}

          {(filter === "all" || filter === "albums") && albums.length > 0 && (
            <section className="section-block">
              <div className="section-header">
                <h2>Álbumes</h2>
              </div>
              <div className="album-grid">
                {albums.map((album) => (
                  <AlbumCard key={album.id} album={album} />
                ))}
              </div>
            </section>
          )}

          {(filter === "all" || filter === "eps") && eps.length > 0 && (
            <section className="section-block">
              <div className="section-header">
                <h2>EP</h2>
              </div>
              <div className="album-grid">
                {eps.map((album) => (
                  <AlbumCard key={album.id} album={album} badgeText="EP" />
                ))}
              </div>
            </section>
          )}

          {(filter === "all" || filter === "singles") && singles.length > 0 && (
            <section className="section-block">
              <div className="section-header">
                <h2>Sencillos</h2>
              </div>
              <div className="album-grid">
                {singles.map((album) => (
                  <AlbumCard key={album.id} album={album} badgeText="Sencillo" />
                ))}
              </div>
            </section>
          )}

          {artists.length === 0 &&
            tracks.length === 0 &&
            albums.length === 0 &&
            eps.length === 0 &&
            singles.length === 0 && (
              <p className="page-subtitle" style={{ marginTop: 28 }}>
                No encontramos resultados para “{submittedQuery}”. Prueba otro artista o título.
              </p>
            )}
        </>
      )}
    </div>
  );
};
