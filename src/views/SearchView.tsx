import React, { useEffect, useState } from "react";
import { RefreshCw, Search as SearchIcon } from "lucide-react";
import { AlbumCard } from "../components/AlbumCard";
import { ArtistCard } from "../components/ArtistCard";
import { TrackRow } from "../components/TrackRow";
import { COUNTRIES, GENRES } from "../data/taxonomy";
import { formatTimestamp, searchCatalog } from "../services/catalogApi";
import type {
  Album,
  Artist,
  MusicSourceProvider,
  ProviderStatusEntry,
  Track,
} from "../types/music";

type SearchFilter = "all" | "artists" | "tracks" | "albums" | "eps" | "singles";
type ProviderFilter = "all" | Exclude<MusicSourceProvider, "apple-rss">;

const QUICK_ARTISTS = [
  "Rawayana",
  "Danny Ocean",
  "Feid",
  "Peso Pluma",
  "Bad Bunny",
  "Álvaro Díaz",
  "Fuerza Regida",
];

const PROVIDERS_UI: Array<{ id: ProviderFilter; label: string }> = [
  { id: "all", label: "Todos los proveedores" },
  { id: "itunes", label: "Apple / iTunes" },
  { id: "deezer", label: "Deezer" },
  { id: "audius", label: "Audius (streams completos)" },
  { id: "jamendo", label: "Jamendo (CC)" },
];

export const SearchView: React.FC = () => {
  const [query, setQuery] = useState("Bad Bunny");
  const [submittedQuery, setSubmittedQuery] = useState("Bad Bunny");
  const [filter, setFilter] = useState<SearchFilter>("all");
  const [providerFilter, setProviderFilter] = useState<ProviderFilter>("all");
  const [countryFilter, setCountryFilter] = useState<string>("VE");
  const [genreFilter, setGenreFilter] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string>("");
  const [providerStatus, setProviderStatus] = useState<
    Record<string, ProviderStatusEntry>
  >({});

  const [artists, setArtists] = useState<Artist[]>([]);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [eps, setEps] = useState<Album[]>([]);
  const [singles, setSingles] = useState<Album[]>([]);

  const executeSearch = async (forceRefresh = false) => {
    const baseTerm = submittedQuery.trim();
    if (!baseTerm) return;
    const effectiveTerm = genreFilter
      ? `${baseTerm} ${GENRES.find((g) => g.id === genreFilter)?.name || ""}`.trim()
      : baseTerm;

    const selectedCountry = COUNTRIES.find((c) => c.code === countryFilter);
    const storefront =
      !selectedCountry || selectedCountry.rssCode === "ve" || selectedCountry.rssCode === "cu"
        ? "us"
        : selectedCountry.rssCode;

    setLoading(true);
    try {
      const res = await searchCatalog(effectiveTerm, {
        country: storefront,
        limit: 24,
        provider: providerFilter,
        forceRefresh,
      });
      setArtists(res.artists);
      setTracks(res.tracks);
      setAlbums(res.albums);
      setEps(res.eps);
      setSingles(res.singles);
      setProviderStatus(res.providerStatus);
      setUpdatedAt(res.updatedAt);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void executeSearch(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submittedQuery, providerFilter, countryFilter, genreFilter]);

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
        <p className="eyebrow">BÚSQUEDA MULTIFUENTE · RESULTADOS UNIFICADOS</p>
        <h1 className="page-title">Encuentra cualquier lanzamiento.</h1>
        <p className="page-subtitle">
          Consulta simultánea en Apple/iTunes, Deezer, Audius y Jamendo (cuando está
          configurado). Ningún proveedor cubre el 100% de los artistas; cada pista
          muestra su fuente y disponibilidad real.
        </p>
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

      {/* Quick Seeds */}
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

      {/* Country, Genre & Refresh Filters */}
      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
          marginBottom: 10,
        }}
      >
        <select
          className="field-select"
          style={{ width: "auto", minWidth: 160 }}
          aria-label="Filtrar por país"
          value={countryFilter}
          onChange={(e) => setCountryFilter(e.target.value)}
        >
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              País / Storefront: {c.name}
            </option>
          ))}
        </select>

        <select
          className="field-select"
          style={{ width: "auto", minWidth: 180 }}
          aria-label="Filtrar por género"
          value={genreFilter}
          onChange={(e) => setGenreFilter(e.target.value)}
        >
          <option value="">Todos los géneros</option>
          {GENRES.map((g) => (
            <option key={g.id} value={g.id}>
              Género: {g.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="pill-btn"
          onClick={() => void executeSearch(true)}
          disabled={loading}
        >
          <RefreshCw size={13} /> Refrescar
        </button>

        {updatedAt && (
          <span style={{ fontSize: 11.5, color: "var(--text-tertiary)" }}>
            Actualizado: {formatTimestamp(updatedAt)}
          </span>
        )}
      </div>

      {/* Provider Filter */}
      <div className="chips-row" aria-label="Filtrar por proveedor">
        {PROVIDERS_UI.map((prov) => (
          <button
            key={prov.id}
            type="button"
            className={`chip ${providerFilter === prov.id ? "active" : ""}`}
            onClick={() => setProviderFilter(prov.id)}
          >
            {prov.label}
          </button>
        ))}
      </div>

      {/* Live Provider Status */}
      {Object.keys(providerStatus).length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {Object.entries(providerStatus).map(([name, st]) => (
            <span
              key={name}
              className={`playback-badge ${st.ok ? "full" : "preview"}`}
              title={st.note}
            >
              {name.toUpperCase()}: {st.ok ? `${st.count} res.` : "sin respuesta"}
              {st.note ? ` · ${st.note}` : ""}
            </span>
          ))}
        </div>
      )}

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
                {(filter === "all" ? tracks.slice(0, 10) : tracks).map((track, idx) => (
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
                No encontramos resultados para “{submittedQuery}”. Prueba otro artista o
                cambia el filtro de proveedor.
              </p>
            )}
        </>
      )}
    </div>
  );
};
