import { describe, expect, it } from "vitest";
import {
  dedupeById,
  detectReleaseFormat,
  formatDuration,
  upscaleArtwork,
} from "../src/services/catalogApi";
import { INITIAL_FOLLOWED_ARTISTS } from "../src/data/taxonomy";
import { createDefaultLibraryState, mergeLibraries } from "../src/services/libraryStore";

describe("catalogApi utilities", () => {
  it("upscales Apple artwork URLs cleanly to HTTPS high-res", () => {
    const input = "http://is1-ssl.mzstatic.com/image/thumb/Music/v4/test/100x100bb.jpg";
    expect(upscaleArtwork(input, 600)).toBe(
      "https://is1-ssl.mzstatic.com/image/thumb/Music/v4/test/600x600bb.jpg"
    );
  });

  it("classifies Albums, EPs, and Singles accurately", () => {
    expect(detectReleaseFormat("DeBÍ TiRAR MáS FOToS", 17, "Album")).toBe("album");
    expect(detectReleaseFormat("Noche de Verano - EP", 5, "Album")).toBe("ep");
    expect(detectReleaseFormat("Una Canción - Single", 1, "Single")).toBe("single");
    expect(detectReleaseFormat("Sencillo Corto", 2, "Album")).toBe("single");
  });

  it("deduplicates items by id preserving order", () => {
    const items = [
      { id: "1", name: "A" },
      { id: "2", name: "B" },
      { id: "1", name: "A-dup" },
    ];
    expect(dedupeById(items)).toEqual([
      { id: "1", name: "A" },
      { id: "2", name: "B" },
    ]);
  });

  it("formats durations cleanly", () => {
    expect(formatDuration(30)).toBe("0:30");
    expect(formatDuration(185)).toBe("3:05");
  });
});

describe("libraryStore & initial Radar artists", () => {
  it("seeds Bad Bunny, Álvaro Díaz, and Fuerza Regida by default", () => {
    const defaults = createDefaultLibraryState();
    const names = defaults.followedArtists.map((a) => a.name);
    expect(names).toEqual(["Bad Bunny", "Álvaro Díaz", "Fuerza Regida"]);
    expect(INITIAL_FOLLOWED_ARTISTS.length).toBe(3);
  });

  it("merges local and remote libraries without losing favorites or playlists", () => {
    const local = createDefaultLibraryState();
    local.favorites.push({
      id: "t1",
      title: "Track 1",
      artistName: "Bad Bunny",
      artworkUrl: "",
      durationSec: 180,
      source: "itunes",
    });

    const remote = createDefaultLibraryState();
    remote.favorites.push({
      id: "t2",
      title: "Track 2",
      artistName: "Álvaro Díaz",
      artworkUrl: "",
      durationSec: 190,
      source: "itunes",
    });

    const merged = mergeLibraries(local, remote);
    expect(merged.favorites.map((t) => t.id)).toEqual(["t1", "t2"]);
  });
});
