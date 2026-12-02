import { COUNTRIES, DJ_MOODS, GENRES } from "../data/taxonomy";
import type {
  DjPhaseTrack,
  DjRequest,
  DjSession,
  LibraryState,
  Track,
} from "../types/music";
import {
  dedupeById,
  fetchCountryCharts,
  fetchGenreCatalog,
  searchCatalog,
} from "./catalogApi";

function normalizeKey(track: Track): string {
  return `${track.title.toLowerCase().trim()}::${track.artistName.toLowerCase().trim()}`;
}

function shuffleBalanced(tracks: Track[], preferArtist?: string): Track[] {
  const result: Track[] = [];
  const pool = [...tracks];
  let lastArtist = "";

  // Light shuffle for variety while preserving top relevance near start
  for (let i = pool.length - 1; i > 0; i--) {
    const windowSize = Math.min(4, i + 1);
    const j = Math.max(0, i - Math.floor(Math.random() * windowSize));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  while (pool.length > 0) {
    const idx = pool.findIndex(
      (t) => t.artistName.toLowerCase() !== lastArtist.toLowerCase()
    );
    const pickIdx = idx >= 0 ? idx : 0;
    const [picked] = pool.splice(pickIdx, 1);
    lastArtist = picked.artistName;
    result.push(picked);
  }

  if (preferArtist) {
    const lower = preferArtist.toLowerCase();
    result.sort((a, b) => {
      const am = a.artistName.toLowerCase().includes(lower) ? 1 : 0;
      const bm = b.artistName.toLowerCase().includes(lower) ? 1 : 0;
      return bm - am;
    });
    // Spread preferred artist tracks cleanly rather than bunching all at index 0
    const preferred = result.filter((t) =>
      t.artistName.toLowerCase().includes(lower)
    );
    const others = result.filter(
      (t) => !t.artistName.toLowerCase().includes(lower)
    );
    const interleaved: Track[] = [];
    let pi = 0;
    let oi = 0;
    while (pi < preferred.length || oi < others.length) {
      if (pi < preferred.length) interleaved.push(preferred[pi++]);
      if (oi < others.length) interleaved.push(others[oi++]);
      if (oi < others.length) interleaved.push(others[oi++]);
    }
    return interleaved;
  }

  return result;
}

/**
 * Generates an intelligent DJ session built exclusively from real catalog tracks.
 * Balances genre, country charts, seed artist, mood, and real target duration.
 */
export async function generateDjSession(
  request: DjRequest,
  library: LibraryState
): Promise<DjSession> {
  const genre = GENRES.find((g) => g.id === request.genreId);
  const country = COUNTRIES.find((c) => c.code === request.countryCode);
  const moodObj =
    DJ_MOODS.find((m) => m.id === request.mood) || DJ_MOODS[0];

  const tasks: Array<Promise<Track[]>> = [];

  if (genre) {
    tasks.push(fetchGenreCatalog(genre.id).then((res) => res.tracks));
  }

  if (country) {
    tasks.push(fetchCountryCharts(country.code).then((res) => res.tracks));
  }

  if (request.artistQuery.trim()) {
    tasks.push(
      searchCatalog(request.artistQuery.trim(), {
        country: country?.rssCode || "us",
        limit: 20,
      }).then((res) => res.tracks)
    );
  }

  const moodQuery = [
    genre?.name || "",
    country?.name || "",
    moodObj.queryBoost,
  ]
    .filter(Boolean)
    .join(" ");
  if (moodQuery) {
    tasks.push(
      searchCatalog(moodQuery, {
        country: country?.rssCode || "us",
        limit: 20,
      }).then((res) => res.tracks)
    );
  }

  const settled = await Promise.allSettled(tasks);
  const collected: Track[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") {
      collected.push(...res.value);
    }
  }

  // Blend in matching favorites from user's library for personalization
  if (library.favorites.length > 0 && !request.artistQuery.trim()) {
    collected.push(...library.favorites.slice(0, 6));
  }

  const seenKeys = new Set<string>();
  const uniqueTracks: Track[] = [];
  for (const track of dedupeById(collected)) {
    const key = normalizeKey(track);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      uniqueTracks.push(track);
    }
  }

  // Prefer tracks with real audio previews so the DJ session plays smoothly
  const playableFirst = [
    ...uniqueTracks.filter((t) => Boolean(t.previewUrl)),
    ...uniqueTracks.filter((t) => !t.previewUrl),
  ];

  const ordered = shuffleBalanced(playableFirst, request.artistQuery.trim());

  const targetSeconds = request.durationMinutes * 60;
  const chosen: Track[] = [];
  let accumulatedSec = 0;

  for (const track of ordered) {
    if (chosen.length >= 24) break;
    const dur = track.durationSec > 30 ? track.durationSec : 195;
    if (accumulatedSec >= targetSeconds && chosen.length >= 5) break;
    chosen.push(track);
    accumulatedSec += dur;
  }

  const total = chosen.length;
  const items: DjPhaseTrack[] = chosen.map((track, idx) => {
    const ratio = total > 1 ? idx / (total - 1) : 0;
    if (ratio < 0.28) {
      return {
        track,
        phase: "Apertura",
        cueNote: `Entrada progresiva · ${moodObj.label}`,
      };
    }
    if (ratio < 0.75) {
      return {
        track,
        phase: "Clímax",
        cueNote:
          genre && country
            ? `Pulso principal · ${genre.name} · ${country.name}`
            : `Momento central · ${moodObj.label}`,
      };
    }
    return {
      track,
      phase: "Cierre",
      cueNote: "Transición de cierre · Atmósfera sostenida",
    };
  });

  const parts = [
    genre?.name || "Mix abierto",
    country?.name || "Global",
    request.artistQuery.trim() || null,
  ].filter(Boolean);

  return {
    id: `dj-${Date.now()}`,
    title: `${moodObj.label} · ${parts[0]}`,
    subtitle: `${parts.join(" · ")} · ${request.durationMinutes} min`,
    createdAt: new Date().toISOString(),
    targetMinutes: request.durationMinutes,
    actualMinutes: Math.max(1, Math.round(accumulatedSec / 60)),
    items,
  };
}
