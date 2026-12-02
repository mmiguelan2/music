import React, { useState } from "react";
import { Disc3, ListPlus, Play, Sparkles } from "lucide-react";
import { TrackRow } from "../components/TrackRow";
import { useApp } from "../context/AppContext";
import { COUNTRIES, DJ_MOODS, GENRES } from "../data/taxonomy";
import { generateDjSession } from "../services/djEngine";
import type { DjMoodId, DjSession } from "../types/music";

export const DjView: React.FC = () => {
  const {
    library,
    playTrack,
    createPlaylist,
    addTrackToPlaylist,
    showToast,
  } = useApp();

  const [genreId, setGenreId] = useState(GENRES[0].id);
  const [countryCode, setCountryCode] = useState(COUNTRIES[0].code);
  const [artistQuery, setArtistQuery] = useState("");
  const [mood, setMood] = useState<DjMoodId>("party");
  const [durationMinutes, setDurationMinutes] = useState<15 | 30 | 45 | 60>(30);
  const [generating, setGenerating] = useState(false);
  const [session, setSession] = useState<DjSession | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const built = await generateDjSession(
        {
          genreId,
          countryCode,
          artistQuery,
          mood,
          durationMinutes,
        },
        library
      );
      setSession(built);
      if (built.items.length === 0) {
        showToast("No hubo suficientes pistas para esa combinación. Prueba otra selección.");
      } else {
        showToast(`Sesión DJ lista (${built.items.length} pistas)`);
      }
    } catch {
      showToast("Error al consultar el catálogo para la sesión DJ.");
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveSessionAsPlaylist = () => {
    if (!session || session.items.length === 0) return;
    const tracks = session.items.map((i) => i.track);
    const playlist = createPlaylist(session.title, tracks[0]);
    for (const t of tracks.slice(1)) {
      addTrackToPlaylist(playlist.id, t);
    }
    showToast(`Sesión guardada en Mi Biblioteca: ${playlist.name}`);
  };

  return (
    <div className="page-container">
      <header className="page-header">
        <p className="eyebrow">MI DJ INTELIGENTE</p>
        <h1 className="page-title">Diseña tu sesión musical.</h1>
        <p className="page-subtitle">
          Curaduría automática en tres actos (Apertura, Clímax y Cierre) con
          canciones reales del catálogo según género, país, artista, ambiente y
          duración.
        </p>
      </header>

      <form onSubmit={handleGenerate} className="panel">
        <div className="dj-grid">
          <div>
            <label className="field-label" htmlFor="dj-genre">
              Género principal
            </label>
            <select
              id="dj-genre"
              className="field-select"
              value={genreId}
              onChange={(e) => setGenreId(e.target.value)}
            >
              {GENRES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label" htmlFor="dj-country">
              País o escena
            </label>
            <select
              id="dj-country"
              className="field-select"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label" htmlFor="dj-artist">
              Artista semilla (opcional)
            </label>
            <input
              id="dj-artist"
              className="field-input"
              value={artistQuery}
              onChange={(e) => setArtistQuery(e.target.value)}
              placeholder="Ej. Bad Bunny, Álvaro Díaz, Fuerza Regida..."
            />
            <div className="chips-row" style={{ paddingTop: 8 }}>
              {library.followedArtists.slice(0, 5).map((a) => (
                <button
                  key={a.name}
                  type="button"
                  className={`chip ${
                    artistQuery.toLowerCase() === a.name.toLowerCase() ? "active" : ""
                  }`}
                  onClick={() =>
                    setArtistQuery((prev) =>
                      prev.toLowerCase() === a.name.toLowerCase() ? "" : a.name
                    )
                  }
                >
                  {a.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label">Duración de la sesión</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {([15, 30, 45, 60] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  className={`chip ${durationMinutes === mins ? "active" : ""}`}
                  onClick={() => setDurationMinutes(mins)}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <label className="field-label">Ambiente / Energía</label>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {DJ_MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`chip ${mood === m.id ? "active" : ""}`}
                onClick={() => setMood(m.id)}
                title={m.hint}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginTop: 22, display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="submit" className="pill-btn primary" disabled={generating}>
            <Sparkles size={15} />
            {generating ? "Mezclando catálogo..." : "Generar sesión DJ"}
          </button>
        </div>
      </form>

      {session && session.items.length > 0 && (
        <section className="section-block">
          <div className="panel" style={{ marginBottom: 16 }}>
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
                <p className="eyebrow">SETLIST GENERADO</p>
                <h2 style={{ margin: 0, fontSize: 22 }}>{session.title}</h2>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-secondary)" }}>
                  {session.subtitle} · {session.items.length} pistas · Duración estimada{" "}
                  {session.actualMinutes} min
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="pill-btn primary"
                  onClick={() =>
                    void playTrack(
                      session.items[0].track,
                      session.items.map((i) => i.track)
                    )
                  }
                >
                  <Play size={14} /> Iniciar sesión DJ
                </button>
                <button
                  type="button"
                  className="pill-btn"
                  onClick={handleSaveSessionAsPlaylist}
                >
                  <ListPlus size={14} /> Guardar como Lista
                </button>
              </div>
            </div>
          </div>

          <div className="track-list">
            {session.items.map((item, idx) => (
              <div key={`${item.track.id}-${idx}`}>
                {(idx === 0 || session.items[idx - 1].phase !== item.phase) && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "12px 6px 6px",
                      fontSize: 11,
                      fontWeight: 700,
                      letterSpacing: 1.4,
                      textTransform: "uppercase",
                      color: "var(--accent)",
                    }}
                  >
                    <Disc3 size={13} />
                    {item.phase} — {item.cueNote}
                  </div>
                )}
                <TrackRow
                  track={item.track}
                  queueContext={session.items.map((i) => i.track)}
                  indexLabel={idx + 1}
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
