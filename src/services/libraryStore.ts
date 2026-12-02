import { INITIAL_FOLLOWED_ARTISTS } from "../data/taxonomy";
import type { Artist, LibraryState } from "../types/music";
import { dedupeById } from "./catalogApi";

const STORAGE_KEY = "my-music.library.v1";

export function createDefaultLibraryState(): LibraryState {
  return {
    favorites: [],
    followedArtists: INITIAL_FOLLOWED_ARTISTS.map((a) => ({ ...a })),
    savedAlbums: [],
    playlists: [
      {
        id: "pl-noche-urbana",
        name: "Noche Urbana",
        description: "Tus selecciones nocturnas guardadas",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tracks: [],
      },
    ],
    history: [],
    offlineTracks: [],
    lastRadarSeenAt: undefined,
  };
}

export function loadLocalLibrary(): LibraryState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultLibraryState();
      saveLocalLibrary(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LibraryState>;
    const defaults = createDefaultLibraryState();
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : defaults.favorites,
      followedArtists:
        Array.isArray(parsed.followedArtists) && parsed.followedArtists.length > 0
          ? parsed.followedArtists
          : defaults.followedArtists,
      savedAlbums: Array.isArray(parsed.savedAlbums) ? parsed.savedAlbums : defaults.savedAlbums,
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : defaults.playlists,
      history: Array.isArray(parsed.history) ? parsed.history : defaults.history,
      offlineTracks: Array.isArray(parsed.offlineTracks)
        ? parsed.offlineTracks
        : defaults.offlineTracks,
      lastRadarSeenAt: parsed.lastRadarSeenAt,
    };
  } catch {
    return createDefaultLibraryState();
  }
}

export function saveLocalLibrary(state: LibraryState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors on restricted private Safari tabs
  }
}

function mergeArtists(local: Artist[], remote: Artist[]): Artist[] {
  const byName = new Map<string, Artist>();
  for (const a of [...remote, ...local]) {
    const key = a.name.toLowerCase();
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, a);
    } else if (!existing.photoUrl && a.photoUrl) {
      byName.set(key, { ...existing, photoUrl: a.photoUrl });
    }
  }
  return Array.from(byName.values());
}

export function mergeLibraries(local: LibraryState, remote: LibraryState): LibraryState {
  return {
    favorites: dedupeById([...local.favorites, ...remote.favorites]),
    followedArtists: mergeArtists(local.followedArtists, remote.followedArtists),
    savedAlbums: dedupeById([...local.savedAlbums, ...remote.savedAlbums]),
    playlists: dedupeById([...local.playlists, ...remote.playlists]),
    history: [...local.history, ...remote.history]
      .sort((a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime())
      .slice(0, 80),
    offlineTracks: local.offlineTracks || [],
    lastRadarSeenAt:
      [local.lastRadarSeenAt, remote.lastRadarSeenAt]
        .filter((d): d is string => Boolean(d))
        .sort()
        .pop() || undefined,
  };
}
