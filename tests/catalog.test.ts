import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dedupeById,
  dedupeTracksNormalized,
  detectReleaseFormat,
  formatDuration,
  searchCatalog,
  upscaleArtwork,
} from "../src/services/catalogApi";
import { INITIAL_FOLLOWED_ARTISTS } from "../src/data/taxonomy";
import { createDefaultLibraryState, mergeLibraries } from "../src/services/libraryStore";
import { canDownloadTrackOffline, getOfflineIneligibilityReason } from "../src/services/offlineStore";
import { resolveUserAuthorization } from "../src/services/firebase";
import * as firestore from "firebase/firestore";
import type { Track } from "../src/types/music";

afterEach(() => {
  vi.restoreAllMocks();
});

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

  it("deduplicates items by id and normalizes duplicate tracks preferring full streams", () => {
    const items = [
      { id: "1", name: "A" },
      { id: "2", name: "B" },
      { id: "1", name: "A-dup" },
    ];
    expect(dedupeById(items)).toEqual([
      { id: "1", name: "A" },
      { id: "2", name: "B" },
    ]);

    const previewTrack: Track = {
      id: "it-1",
      title: "Canción Prueba",
      artistName: "Rawayana",
      artworkUrl: "https://example.com/a.jpg",
      previewUrl: "https://example.com/prev.m4a",
      durationSec: 200,
      source: "itunes",
    };
    const fullTrack: Track = {
      id: "aud-1",
      title: "Cancion Prueba",
      artistName: "Rawayana",
      artworkUrl: "https://example.com/a.jpg",
      streamUrl: "https://api.audius.co/v1/tracks/1/stream",
      isFullStream: true,
      durationSec: 200,
      source: "audius",
    };
    const deduped = dedupeTracksNormalized([previewTrack, fullTrack]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].id).toBe("aud-1");
  });

  it("keeps responding from healthy providers when one provider fails", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("itunes")) {
        return new Response("Upstream error", { status: 503 });
      }
      if (url.includes("audius")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "aud123",
                title: "Llanera Libre",
                duration: 190,
                is_streamable: true,
                is_stream_gated: false,
                user: { id: "u1", name: "Artista VE" },
                artwork: { "480x480": "https://example.com/art.jpg" },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("jamendo")) {
        return new Response(JSON.stringify({ configured: false, results: [] }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    });

    const res = await searchCatalog("Llanera", { forceRefresh: true });
    expect(fetchMock).toHaveBeenCalled();
    expect(res.providerStatus.itunes.ok).toBe(false);
    expect(res.providerStatus.audius.ok).toBe(true);
    expect(res.tracks.some((t) => t.id === "aud-aud123" && t.isFullStream)).toBe(true);
  });

  it("formats durations cleanly", () => {
    expect(formatDuration(30)).toBe("0:30");
    expect(formatDuration(185)).toBe("3:05");
  });
});

describe("offline licensing & libraryStore", () => {
  it("enforces offline downloads strictly on licensed downloadable tracks", () => {
    const itunesTrack: Track = {
      id: "1",
      title: "Preview Only",
      artistName: "Feid",
      artworkUrl: "",
      previewUrl: "https://example.com/p.m4a",
      durationSec: 180,
      source: "itunes",
    };
    const licensedTrack: Track = {
      id: "jam-1",
      title: "CC Track",
      artistName: "Indie",
      artworkUrl: "",
      streamUrl: "https://example.com/s.mp3",
      downloadUrl: "https://example.com/d.mp3",
      downloadAllowed: true,
      isFullStream: true,
      durationSec: 210,
      source: "jamendo",
    };
    expect(canDownloadTrackOffline(itunesTrack)).toBe(false);
    expect(getOfflineIneligibilityReason(itunesTrack)).toContain("no permitida");
    expect(canDownloadTrackOffline(licensedTrack)).toBe(true);
  });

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

describe("invite-only Firebase authorization", () => {
  it("blocks authenticated users who are not invited or admin, and approves invited members", async () => {
    const checkDocExists = async (col: string, id: string) => {
      const path = `${col}/${id}`;
      return (
        path === "admins/admin@mymusic.app" ||
        path === "members/uid-invited" ||
        path === "invites/invitado@correo.com"
      );
    };

    const fakeDb = {} as firestore.Firestore;
    const makeUser = (uid: string, email: string, emailVerified = true) =>
      ({
        uid,
        email,
        emailVerified,
        getIdTokenResult: async () => ({ claims: {} }),
      }) as unknown as Parameters<typeof resolveUserAuthorization>[0];

    expect(
      await resolveUserAuthorization(
        makeUser("u1", "admin@mymusic.app"),
        fakeDb,
        checkDocExists
      )
    ).toEqual({ isAdmin: true, isInvited: true });

    expect(
      await resolveUserAuthorization(
        makeUser("uid-invited", "otro@correo.com"),
        fakeDb,
        checkDocExists
      )
    ).toEqual({ isAdmin: false, isInvited: true });

    expect(
      await resolveUserAuthorization(
        makeUser("u3", "invitado@correo.com", true),
        fakeDb,
        checkDocExists
      )
    ).toEqual({ isAdmin: false, isInvited: true });

    // Unverified email in invites must be blocked
    expect(
      await resolveUserAuthorization(
        makeUser("u3", "invitado@correo.com", false),
        fakeDb,
        checkDocExists
      )
    ).toEqual({ isAdmin: false, isInvited: false });

    // Authenticated outsider not in admins, members, or invites must be blocked
    expect(
      await resolveUserAuthorization(
        makeUser("u999", "intruso@gmail.com"),
        fakeDb,
        checkDocExists
      )
    ).toEqual({ isAdmin: false, isInvited: false });
  });
});
