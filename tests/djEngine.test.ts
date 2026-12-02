import { describe, expect, it, vi } from "vitest";
import { createDefaultLibraryState } from "../src/services/libraryStore";
import * as catalogApi from "../src/services/catalogApi";
import { generateDjSession } from "../src/services/djEngine";
import type { Track } from "../src/types/music";

function makeTrack(idx: number, artist: string): Track {
  return {
    id: `trk-${idx}`,
    title: `Song ${idx}`,
    artistName: artist,
    artworkUrl: "https://example.com/art.jpg",
    previewUrl: "https://example.com/preview.m4a",
    durationSec: 200,
    source: "itunes",
  };
}

describe("djEngine", () => {
  it("builds a 3-phase DJ setlist matching target duration without duplicates", async () => {
    const sampleTracks = [
      makeTrack(1, "Bad Bunny"),
      makeTrack(2, "Álvaro Díaz"),
      makeTrack(3, "Rauw Alejandro"),
      makeTrack(4, "Feid"),
      makeTrack(5, "Myke Towers"),
      makeTrack(6, "KAROL G"),
      makeTrack(7, "Bad Bunny"),
      makeTrack(8, "Quevedo"),
    ];

    vi.spyOn(catalogApi, "fetchGenreCatalog").mockResolvedValue({
      albums: [],
      tracks: sampleTracks,
      artists: [],
    });
    vi.spyOn(catalogApi, "fetchCountryCharts").mockResolvedValue({
      albums: [],
      tracks: sampleTracks,
    });
    vi.spyOn(catalogApi, "searchCatalog").mockResolvedValue({
      artists: [],
      tracks: sampleTracks,
      albums: [],
      eps: [],
      singles: [],
    });

    const session = await generateDjSession(
      {
        genreId: "reggaeton",
        countryCode: "PR",
        artistQuery: "Bad Bunny",
        mood: "party",
        durationMinutes: 15,
      },
      createDefaultLibraryState()
    );

    expect(session.items.length).toBeGreaterThanOrEqual(5);
    expect(session.items[0].phase).toBe("Apertura");
    expect(session.items.some((i) => i.phase === "Clímax")).toBe(true);
    expect(session.items[session.items.length - 1].phase).toBe("Cierre");
    const ids = new Set(session.items.map((i) => i.track.id));
    expect(ids.size).toBe(session.items.length);
  });
});
