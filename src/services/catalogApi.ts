import type {
  Album,
  AlbumDetail,
  Artist,
  ArtistDetail,
  CatalogSnapshot,
  CountryChartsResult,
  MultiSearchResponse,
  MusicSourceProvider,
  ProviderStatusEntry,
  RadarRelease,
  ReleaseFormat,
  Track,
} from "../types/music";
import { COUNTRIES, GENRES } from "../data/taxonomy";

const PROVIDER_TTL_MS: Record<string, number> = {
  itunes: 1000 * 60 * 10,
  "apple-rss": 1000 * 60 * 15,
  deezer: 1000 * 60 * 10,
  audius: 1000 * 60 * 8,
  jamendo: 1000 * 60 * 10,
  musicbrainz: 1000 * 60 * 30,
  snapshot: 1000 * 60 * 20,
};

const memoryCache = new Map<string, { expiresAt: number; data: unknown }>();
const providerCooldownUntil = new Map<string, number>();
const artistPhotoCache = new Map<string, string | null>();
const wikiPhotoCache = new Map<string, string | null>();
const inFlightPhotoRequests = new Map<string, Promise<string | undefined>>();

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttl = 1000 * 60 * 10): T {
  memoryCache.set(key, { expiresAt: Date.now() + ttl, data });
  return data;
}

export function clearCatalogCache(): void {
  memoryCache.clear();
  providerCooldownUntil.clear();
}

function isProviderCoolingDown(provider: string): boolean {
  const until = providerCooldownUntil.get(provider) || 0;
  return Date.now() < until;
}

function markProviderBackoff(provider: string, ms = 25000): void {
  providerCooldownUntil.set(provider, Date.now() + ms);
}

export function normalizeTextKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function upscaleArtwork(url?: string, size = 600): string {
  if (!url) return "";
  return url
    .replace(/\/\d+x\d+bb\.(jpg|png|webp)/i, `/${size}x${size}bb.$1`)
    .replace(/\/\d+x\d+-\d+\.(jpg|png|webp)/i, `/${size}x${size}-80.$1`)
    .replace(/^http:\/\//i, "https://");
}

export function detectReleaseFormat(
  title: string,
  trackCount?: number,
  collectionType?: string
): ReleaseFormat {
  const normalized = title.toLowerCase();
  if (/\bep\b|-\s*ep$/i.test(normalized) || (trackCount && trackCount >= 4 && trackCount <= 6)) {
    return "ep";
  }
  if (/-\s*single$/i.test(normalized) || (trackCount && trackCount <= 3)) {
    return "single";
  }
  if (collectionType && collectionType.toLowerCase() === "single") {
    return "single";
  }
  return "album";
}

async function fetchJsonWithFallback<T>(
  proxyUrl: string,
  directUrl?: string,
  timeoutMs = 6000,
  providerKey?: string
): Promise<T> {
  if (providerKey && isProviderCoolingDown(providerKey)) {
    throw new Error(`Provider ${providerKey} in backoff window`);
  }

  try {
    const res = await fetch(proxyUrl, { signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) {
      return (await res.json()) as T;
    }
    if (res.status === 429 && providerKey && !directUrl) {
      markProviderBackoff(providerKey, 30000);
    }
  } catch {
    // Fall through to direct URL if proxy is unavailable or timed out
  }

  if (directUrl) {
    const fallbackRes = await fetch(directUrl, {
      signal: AbortSignal.timeout(timeoutMs + 2000),
    });
    if (!fallbackRes.ok) {
      if (fallbackRes.status === 429 && providerKey) {
        markProviderBackoff(providerKey, 30000);
      }
      throw new Error(`Catalog HTTP ${fallbackRes.status}`);
    }
    return (await fallbackRes.json()) as T;
  }

  throw new Error(`Catalog request failed for ${proxyUrl}`);
}

interface ItunesRawItem {
  wrapperType?: string;
  kind?: string;
  collectionType?: string;
  artistId?: number;
  collectionId?: number;
  trackId?: number;
  artistName?: string;
  collectionName?: string;
  trackName?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  previewUrl?: string;
  trackTimeMillis?: number;
  releaseDate?: string;
  primaryGenreName?: string;
  trackCount?: number;
  trackNumber?: number;
  collectionExplicitness?: string;
  trackExplicitness?: string;
  collectionViewUrl?: string;
  trackViewUrl?: string;
  artistViewUrl?: string;
  artistLinkUrl?: string;
}

interface ItunesResponse {
  resultCount: number;
  results: ItunesRawItem[];
}

interface AppleRssResult {
  id: string;
  name: string;
  artistName: string;
  artistId?: string;
  artistUrl?: string;
  artworkUrl100?: string;
  releaseDate?: string;
  kind?: string;
  url?: string;
  genres?: Array<{ name: string }>;
}

interface AppleRssResponse {
  feed?: {
    results?: AppleRssResult[];
  };
}

interface DeezerArtistRaw {
  id: number;
  name: string;
  picture_xl?: string;
  picture_big?: string;
  picture_medium?: string;
  nb_fan?: number;
  link?: string;
}

interface DeezerTrackRaw {
  id: number;
  title: string;
  duration: number;
  preview?: string;
  explicit_lyrics?: boolean;
  link?: string;
  artist?: { id: number; name: string; picture_big?: string };
  album?: { id: number; title: string; cover_xl?: string; cover_big?: string };
}

interface DeezerAlbumRaw {
  id: number;
  title: string;
  cover_xl?: string;
  cover_big?: string;
  release_date?: string;
  record_type?: string;
  nb_tracks?: number;
  explicit_lyrics?: boolean;
  link?: string;
  artist?: { id: number; name: string };
}

interface AudiusTrackRaw {
  id: string;
  title: string;
  duration?: number;
  genre?: string;
  release_date?: string;
  permalink?: string;
  is_streamable?: boolean;
  is_stream_gated?: boolean;
  is_downloadable?: boolean;
  is_download_gated?: boolean;
  license?: string | null;
  artwork?: { "480x480"?: string; "1000x1000"?: string; "150x150"?: string };
  stream?: { url?: string };
  download?: { url?: string } | null;
  user?: {
    id?: string;
    name?: string;
    handle?: string;
    location?: string;
    profile_picture?: { "480x480"?: string; "150x150"?: string };
  };
}

interface JamendoTrackRaw {
  id: string;
  name: string;
  duration?: number;
  artist_id?: string;
  artist_name?: string;
  album_id?: string;
  album_name?: string;
  album_image?: string;
  image?: string;
  releasedate?: string;
  audio?: string;
  audiodownload?: string;
  audiodownload_allowed?: boolean;
  license_ccurl?: string;
  shareurl?: string;
}

function mapItunesAlbum(item: ItunesRawItem): Album {
  const title = item.collectionName || item.trackName || "Álbum sin título";
  return {
    id: String(item.collectionId || item.trackId || title),
    title,
    artistName: item.artistName || "Artista desconocido",
    artistId: item.artistId ? String(item.artistId) : undefined,
    artworkUrl: upscaleArtwork(item.artworkUrl100 || item.artworkUrl60, 600),
    releaseDate: item.releaseDate,
    genre: item.primaryGenreName,
    trackCount: item.trackCount,
    format: detectReleaseFormat(title, item.trackCount, item.collectionType),
    explicit: item.collectionExplicitness === "explicit",
    appleMusicUrl: item.collectionViewUrl || item.artistViewUrl,
    externalUrl: item.collectionViewUrl || item.artistViewUrl,
    source: "itunes",
  };
}

function mapItunesTrack(item: ItunesRawItem): Track {
  const extUrl = item.trackViewUrl || item.collectionViewUrl;
  return {
    id: String(item.trackId || `${item.collectionId}-${item.trackName}`),
    title: item.trackName || "Canción sin título",
    artistName: item.artistName || "Artista desconocido",
    artistId: item.artistId ? String(item.artistId) : undefined,
    albumId: item.collectionId ? String(item.collectionId) : undefined,
    albumTitle: item.collectionName,
    artworkUrl: upscaleArtwork(item.artworkUrl100 || item.artworkUrl60, 600),
    previewUrl: item.previewUrl,
    downloadAllowed: false,
    licenseName: "Vista previa oficial 30s (Apple / iTunes)",
    isFullStream: false,
    durationSec: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 180,
    releaseDate: item.releaseDate,
    genre: item.primaryGenreName,
    explicit: item.trackExplicitness === "explicit",
    trackNumber: item.trackNumber,
    appleMusicUrl: extUrl,
    externalUrl: extUrl,
    source: "itunes",
  };
}

function mapDeezerTrack(item: DeezerTrackRaw): Track {
  return {
    id: `dz-${item.id}`,
    title: item.title,
    artistName: item.artist?.name || "Artista desconocido",
    artistId: item.artist?.id ? `dz-${item.artist.id}` : undefined,
    albumId: item.album?.id ? `dz-${item.album.id}` : undefined,
    albumTitle: item.album?.title,
    artworkUrl: item.album?.cover_xl || item.album?.cover_big || "",
    previewUrl: item.preview || undefined,
    downloadAllowed: false,
    licenseName: "Vista previa oficial 30s (Deezer)",
    isFullStream: false,
    durationSec: item.duration || 180,
    explicit: item.explicit_lyrics,
    deezerUrl: item.link,
    externalUrl: item.link,
    source: "deezer",
  };
}

function mapDeezerAlbum(item: DeezerAlbumRaw): Album {
  const format: ReleaseFormat =
    item.record_type === "ep"
      ? "ep"
      : item.record_type === "single"
        ? "single"
        : detectReleaseFormat(item.title, item.nb_tracks);
  return {
    id: `dz-${item.id}`,
    title: item.title,
    artistName: item.artist?.name || "Artista desconocido",
    artistId: item.artist?.id ? `dz-${item.artist.id}` : undefined,
    artworkUrl: item.cover_xl || item.cover_big || "",
    releaseDate: item.release_date,
    trackCount: item.nb_tracks,
    format,
    explicit: item.explicit_lyrics,
    externalUrl: item.link,
    source: "deezer",
  };
}

function mapAudiusTrack(item: AudiusTrackRaw): Track {
  const extUrl = item.permalink ? `https://audius.co${item.permalink}` : undefined;
  const streamUrl =
    item.stream?.url ||
    `https://api.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=MY_MUSIC`;
  const downloadAllowed = Boolean(
    item.is_downloadable && !item.is_download_gated && item.download?.url
  );
  return {
    id: `aud-${item.id}`,
    title: item.title,
    artistName: item.user?.name || item.user?.handle || "Artista Audius",
    artistId: item.user?.id ? `aud-${item.user.id}` : undefined,
    artworkUrl:
      item.artwork?.["480x480"] ||
      item.artwork?.["1000x1000"] ||
      item.artwork?.["150x150"] ||
      "",
    streamUrl: item.is_streamable && !item.is_stream_gated ? streamUrl : undefined,
    downloadUrl: downloadAllowed ? item.download?.url || undefined : undefined,
    downloadAllowed,
    licenseName: item.license || "Stream autorizado · Audius",
    isFullStream: Boolean(item.is_streamable && !item.is_stream_gated),
    durationSec: item.duration || 180,
    releaseDate: item.release_date,
    genre: item.genre,
    externalUrl: extUrl,
    source: "audius",
  };
}

function mapJamendoTrack(item: JamendoTrackRaw): Track {
  const downloadAllowed = Boolean(item.audiodownload_allowed && item.audiodownload);
  return {
    id: `jam-${item.id}`,
    title: item.name,
    artistName: item.artist_name || "Artista Jamendo",
    artistId: item.artist_id ? `jam-${item.artist_id}` : undefined,
    albumId: item.album_id ? `jam-${item.album_id}` : undefined,
    albumTitle: item.album_name,
    artworkUrl: item.album_image || item.image || "",
    streamUrl: item.audio || undefined,
    downloadUrl: downloadAllowed ? item.audiodownload : undefined,
    downloadAllowed,
    licenseName: item.license_ccurl || "Creative Commons (Jamendo)",
    isFullStream: Boolean(item.audio),
    durationSec: item.duration || 180,
    releaseDate: item.releasedate,
    externalUrl: item.shareurl,
    source: "jamendo",
  };
}

/**
 * Fetches real artist photographs from Wikipedia REST / MediaWiki API.
 * Skips disambiguation pages and requires name token match on fallback search.
 */
export async function fetchWikipediaArtistPhoto(
  artistName: string
): Promise<string | undefined> {
  const key = artistName.trim().toLowerCase();
  if (!key) return undefined;
  if (wikiPhotoCache.has(key)) {
    return wikiPhotoCache.get(key) || undefined;
  }

  const cleanName = artistName.trim().replace(/\.+$/, "");
  const headers = { "Api-User-Agent": "MY-MUSIC-PWA/1.0" };

  for (const lang of ["en", "es"]) {
    try {
      const slug = encodeURIComponent(cleanName.replace(/\s+/g, "_"));
      const res = await fetch(
        `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${slug}`,
        { headers, signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const json = (await res.json()) as {
          type?: string;
          thumbnail?: { source?: string };
          originalimage?: { source?: string };
        };
        const img = json.thumbnail?.source || json.originalimage?.source;
        if (img && json.type !== "disambiguation") {
          wikiPhotoCache.set(key, img);
          return img;
        }
      }
    } catch {
      // Try search fallback below
    }
  }

  for (const lang of ["en", "es"]) {
    try {
      const searchUrl =
        `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=` +
        `${encodeURIComponent(`${cleanName} singer musician`)}&format=json&origin=*&srlimit=1`;
      const sRes = await fetch(searchUrl, {
        headers,
        signal: AbortSignal.timeout(5000),
      });
      if (!sRes.ok) continue;
      const sJson = (await sRes.json()) as {
        query?: { search?: Array<{ title?: string }> };
      };
      const title = sJson.query?.search?.[0]?.title;
      if (!title) continue;

      const normTitle = normalizeTextKey(title);
      const normTokens = normalizeTextKey(cleanName)
        .split(" ")
        .filter((t) => t.length >= 2);
      if (!normTokens.every((t) => normTitle.includes(t))) continue;

      const summaryRes = await fetch(
        `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
          title.replace(/\s+/g, "_")
        )}`,
        { headers, signal: AbortSignal.timeout(5000) }
      );
      if (summaryRes.ok) {
        const json = (await summaryRes.json()) as {
          type?: string;
          thumbnail?: { source?: string };
          originalimage?: { source?: string };
        };
        const img = json.thumbnail?.source || json.originalimage?.source;
        if (img && json.type !== "disambiguation") {
          wikiPhotoCache.set(key, img);
          return img;
        }
      }
    } catch {
      // Ignore single-lang error
    }
  }

  wikiPhotoCache.set(key, null);
  return undefined;
}

/**
 * Fetches real artist photographs from Deezer Artist API with Wikipedia REST API fallback.
 */
export async function fetchArtistPhoto(
  artistName: string,
  options: { skipDeezer?: boolean } = {}
): Promise<string | undefined> {
  const key = artistName.trim().toLowerCase();
  if (!key) return undefined;

  if (options.skipDeezer) {
    return fetchWikipediaArtistPhoto(artistName);
  }

  if (artistPhotoCache.has(key)) {
    return artistPhotoCache.get(key) || undefined;
  }

  const existing = inFlightPhotoRequests.get(key);
  if (existing) return existing;

  const task = (async (): Promise<string | undefined> => {
    try {
      try {
        const q = encodeURIComponent(artistName.trim());
        const data = await fetchJsonWithFallback<{ data?: DeezerArtistRaw[] }>(
          `/api/deezer/search/artist?q=${q}&limit=5`,
          undefined,
          5000,
          "deezer"
        );
        const match =
          data.data?.find((a) => a.name.toLowerCase() === key) || data.data?.[0];
        const photo = match?.picture_xl || match?.picture_big || match?.picture_medium;
        if (photo && !photo.includes("images/artist//")) {
          artistPhotoCache.set(key, photo);
          return photo;
        }
      } catch {
        // Fallback to Wikipedia REST API below
      }

      const wikiImg = await fetchWikipediaArtistPhoto(artistName);
      artistPhotoCache.set(key, wikiImg || null);
      return wikiImg;
    } finally {
      inFlightPhotoRequests.delete(key);
    }
  })();

  inFlightPhotoRequests.set(key, task);
  return task;
}

export async function enrichArtistsWithPhotos(artists: Artist[]): Promise<Artist[]> {
  return Promise.all(
    artists.map(async (artist) => {
      if (artist.photoUrl) return artist;
      const photo = await fetchArtistPhoto(artist.name);
      return photo ? { ...artist, photoUrl: photo } : artist;
    })
  );
}

export async function loadCatalogSnapshot(forceRefresh = false): Promise<CatalogSnapshot | null> {
  const cacheKey = "catalog-snapshot";
  if (!forceRefresh) {
    const cached = getCached<CatalogSnapshot>(cacheKey);
    if (cached) return cached;
  }

  try {
    const res = await fetch(
      forceRefresh
        ? `/data/catalog-snapshot.json?t=${Date.now()}`
        : "/data/catalog-snapshot.json"
    );
    if (!res.ok) return null;
    const data = (await res.json()) as CatalogSnapshot;
    return setCached(cacheKey, data, PROVIDER_TTL_MS.snapshot);
  } catch {
    return null;
  }
}

export function dedupeTracksNormalized(tracks: Track[]): Track[] {
  const byKey = new Map<string, Track>();
  for (const track of tracks) {
    const key = `${normalizeTextKey(track.title)}::${normalizeTextKey(track.artistName)}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, track);
      continue;
    }
    // Prefer full authorized stream over preview, or item with playable audio & artwork
    const existingScore =
      (existing.isFullStream ? 4 : 0) +
      (existing.previewUrl || existing.streamUrl ? 2 : 0) +
      (existing.artworkUrl ? 1 : 0);
    const candidateScore =
      (track.isFullStream ? 4 : 0) +
      (track.previewUrl || track.streamUrl ? 2 : 0) +
      (track.artworkUrl ? 1 : 0);
    if (candidateScore > existingScore) {
      byKey.set(key, track);
    }
  }
  return Array.from(byKey.values());
}

/**
 * Unified multi-source catalog search across iTunes, Deezer, Audius, and Jamendo.
 * If one provider fails, remaining providers continue responding without blocking.
 */
export async function searchCatalog(
  term: string,
  options: {
    country?: string;
    limit?: number;
    provider?: MusicSourceProvider | "all";
    forceRefresh?: boolean;
  } = {}
): Promise<MultiSearchResponse> {
  const clean = term.trim();
  const nowIso = new Date().toISOString();
  if (!clean) {
    return {
      artists: [],
      tracks: [],
      albums: [],
      eps: [],
      singles: [],
      providerStatus: {},
      updatedAt: nowIso,
    };
  }

  const country = (options.country || "us").toLowerCase();
  const limit = options.limit || 20;
  const providerFilter = options.provider || "all";
  const cacheKey = `multisearch:${country}:${limit}:${providerFilter}:${clean.toLowerCase()}`;

  if (!options.forceRefresh) {
    const cached = getCached<MultiSearchResponse>(cacheKey);
    if (cached) return cached;
  }

  const encoded = encodeURIComponent(clean);
  const wantItunes = providerFilter === "all" || providerFilter === "itunes";
  const wantDeezer = providerFilter === "all" || providerFilter === "deezer";
  const wantAudius = providerFilter === "all" || providerFilter === "audius";
  const wantJamendo = providerFilter === "all" || providerFilter === "jamendo";

  const [
    itunesAlbumRes,
    itunesSongRes,
    itunesArtistRes,
    deezerTrackRes,
    deezerAlbumRes,
    deezerArtistRes,
    audiusTrackRes,
    jamendoTrackRes,
  ] = await Promise.allSettled([
    wantItunes
      ? fetchJsonWithFallback<ItunesResponse>(
          `/api/itunes/search?term=${encoded}&entity=album&media=music&limit=${limit}&country=${country}`,
          `https://itunes.apple.com/search?term=${encoded}&entity=album&media=music&limit=${limit}&country=${country}`,
          6000,
          "itunes"
        )
      : Promise.resolve({ resultCount: 0, results: [] }),
    wantItunes
      ? fetchJsonWithFallback<ItunesResponse>(
          `/api/itunes/search?term=${encoded}&entity=song&media=music&limit=${limit}&country=${country}`,
          `https://itunes.apple.com/search?term=${encoded}&entity=song&media=music&limit=${limit}&country=${country}`,
          6000,
          "itunes"
        )
      : Promise.resolve({ resultCount: 0, results: [] }),
    wantItunes
      ? fetchJsonWithFallback<ItunesResponse>(
          `/api/itunes/search?term=${encoded}&entity=musicArtist&media=music&limit=10&country=${country}`,
          `https://itunes.apple.com/search?term=${encoded}&entity=musicArtist&media=music&limit=10&country=${country}`,
          6000,
          "itunes"
        )
      : Promise.resolve({ resultCount: 0, results: [] }),
    wantDeezer
      ? fetchJsonWithFallback<{ data?: DeezerTrackRaw[] }>(
          `/api/deezer/search/track?q=${encoded}&limit=12`,
          undefined,
          5000,
          "deezer"
        )
      : Promise.resolve({ data: [] }),
    wantDeezer
      ? fetchJsonWithFallback<{ data?: DeezerAlbumRaw[] }>(
          `/api/deezer/search/album?q=${encoded}&limit=10`,
          undefined,
          5000,
          "deezer"
        )
      : Promise.resolve({ data: [] }),
    wantDeezer
      ? fetchJsonWithFallback<{ data?: DeezerArtistRaw[] }>(
          `/api/deezer/search/artist?q=${encoded}&limit=8`,
          undefined,
          5000,
          "deezer"
        )
      : Promise.resolve({ data: [] }),
    wantAudius
      ? fetchJsonWithFallback<{ data?: AudiusTrackRaw[] }>(
          `/api/audius/tracks/search?query=${encoded}&limit=12&app_name=MY_MUSIC`,
          `https://api.audius.co/v1/tracks/search?query=${encoded}&limit=12&app_name=MY_MUSIC`,
          6000,
          "audius"
        )
      : Promise.resolve({ data: [] }),
    wantJamendo
      ? fetchJsonWithFallback<{ configured?: boolean; results?: JamendoTrackRaw[] }>(
          `/api/jamendo/tracks/?search=${encoded}&limit=10&audioformat=mp32`,
          undefined,
          5000,
          "jamendo"
        )
      : Promise.resolve({ configured: false, results: [] }),
  ]);

  const allCollections: Album[] = [];
  const rawTracks: Track[] = [];
  const rawArtists: Artist[] = [];
  const providerStatus: Record<string, ProviderStatusEntry> = {};

  if (wantItunes) {
    const albCount =
      itunesAlbumRes.status === "fulfilled" ? itunesAlbumRes.value.results?.length || 0 : 0;
    const sngCount =
      itunesSongRes.status === "fulfilled" ? itunesSongRes.value.results?.length || 0 : 0;
    const artCount =
      itunesArtistRes.status === "fulfilled" ? itunesArtistRes.value.results?.length || 0 : 0;
    const itunesOk =
      itunesAlbumRes.status === "fulfilled" ||
      itunesSongRes.status === "fulfilled" ||
      itunesArtistRes.status === "fulfilled";

    providerStatus.itunes = {
      ok: itunesOk,
      count: albCount + sngCount + artCount,
      note: itunesOk ? "Previews 30s + metadatos" : "Temporalmente no disponible",
    };

    if (itunesAlbumRes.status === "fulfilled") {
      for (const raw of itunesAlbumRes.value.results || []) {
        allCollections.push(mapItunesAlbum(raw));
      }
    }
    if (itunesSongRes.status === "fulfilled") {
      for (const raw of itunesSongRes.value.results || []) {
        rawTracks.push(mapItunesTrack(raw));
      }
    }
    if (itunesArtistRes.status === "fulfilled") {
      for (const raw of itunesArtistRes.value.results || []) {
        if (!raw.artistName) continue;
        rawArtists.push({
          id: String(raw.artistId || normalizeTextKey(raw.artistName)),
          name: raw.artistName,
          genre: raw.primaryGenreName,
          appleMusicUrl: raw.artistLinkUrl || raw.artistViewUrl,
          externalUrl: raw.artistLinkUrl || raw.artistViewUrl,
          source: "itunes",
        });
      }
    }
  }

  if (wantDeezer) {
    const dzTracks =
      deezerTrackRes.status === "fulfilled" ? deezerTrackRes.value.data || [] : [];
    const dzAlbums =
      deezerAlbumRes.status === "fulfilled" ? deezerAlbumRes.value.data || [] : [];
    const dzArtists =
      deezerArtistRes.status === "fulfilled" ? deezerArtistRes.value.data || [] : [];
    const dzOk =
      deezerTrackRes.status === "fulfilled" ||
      deezerAlbumRes.status === "fulfilled" ||
      deezerArtistRes.status === "fulfilled";

    providerStatus.deezer = {
      ok: dzOk,
      count: dzTracks.length + dzAlbums.length + dzArtists.length,
      note: dzOk ? "Previews 30s + catálogo" : "Proxy Deezer no disponible",
    };

    for (const t of dzTracks) rawTracks.push(mapDeezerTrack(t));
    for (const a of dzAlbums) allCollections.push(mapDeezerAlbum(a));
    for (const ar of dzArtists) {
      rawArtists.push({
        id: `dz-${ar.id}`,
        name: ar.name,
        deezerId: String(ar.id),
        photoUrl: ar.picture_xl || ar.picture_big || ar.picture_medium,
        followersCount: ar.nb_fan,
        externalUrl: ar.link,
        source: "deezer",
      });
    }
  }

  if (wantAudius) {
    const audTracks =
      audiusTrackRes.status === "fulfilled"
        ? (audiusTrackRes.value.data || []).filter(
            (t) => t.is_streamable && !t.is_stream_gated
          )
        : [];
    const audOk = audiusTrackRes.status === "fulfilled";
    providerStatus.audius = {
      ok: audOk,
      count: audTracks.length,
      note: audOk ? "Streams completos autorizados" : "Audius temporalmente no disponible",
    };

    for (const t of audTracks) {
      rawTracks.push(mapAudiusTrack(t));
      if (t.user?.name) {
        rawArtists.push({
          id: `aud-${t.user.id || normalizeTextKey(t.user.name)}`,
          name: t.user.name,
          countryHint: t.user.location || undefined,
          photoUrl:
            t.user.profile_picture?.["480x480"] || t.user.profile_picture?.["150x150"],
          externalUrl: t.user.handle ? `https://audius.co/${t.user.handle}` : undefined,
          source: "audius",
        });
      }
    }
  }

  if (wantJamendo) {
    if (jamendoTrackRes.status === "fulfilled") {
      const configured = jamendoTrackRes.value.configured !== false;
      const jamTracks = jamendoTrackRes.value.results || [];
      providerStatus.jamendo = {
        ok: configured,
        count: jamTracks.length,
        note: configured
          ? "Licencias Creative Commons / descarga permitida"
          : "Requiere JAMENDO_CLIENT_ID en servidor",
      };
      for (const t of jamTracks) {
        rawTracks.push(mapJamendoTrack(t));
      }
    } else {
      providerStatus.jamendo = {
        ok: false,
        count: 0,
        note: "Jamendo no disponible",
      };
    }
  }

  // Normalize & deduplicate artists
  const seenArtists = new Map<string, Artist>();
  for (const artist of rawArtists) {
    const key = normalizeTextKey(artist.name);
    if (!key) continue;
    const existing = seenArtists.get(key);
    if (!existing) {
      seenArtists.set(key, artist);
    } else if (!existing.photoUrl && artist.photoUrl) {
      seenArtists.set(key, { ...existing, photoUrl: artist.photoUrl });
    }
  }

  // Deduplicate collections (by id and normalized title+artist)
  const seenAlbumKeys = new Set<string>();
  const uniqueCollections: Album[] = [];
  for (const col of dedupeById(allCollections)) {
    const key = `${normalizeTextKey(col.title)}::${normalizeTextKey(col.artistName)}`;
    if (!seenAlbumKeys.has(key)) {
      seenAlbumKeys.add(key);
      uniqueCollections.push(col);
    }
  }

  const tracks =
    providerFilter === "all"
      ? dedupeTracksNormalized(rawTracks)
      : dedupeById(rawTracks).filter((t) => t.source === providerFilter);

  const artists = Array.from(seenArtists.values()).slice(0, 12);
  const albums = uniqueCollections.filter((a) => a.format === "album");
  const eps = uniqueCollections.filter((a) => a.format === "ep");
  const singles = uniqueCollections.filter((a) => a.format === "single");

  return setCached(
    cacheKey,
    {
      artists,
      tracks,
      albums,
      eps,
      singles,
      providerStatus,
      updatedAt: nowIso,
    },
    PROVIDER_TTL_MS.itunes
  );
}

export async function fetchAudiusTrending(limit = 10, forceRefresh = false): Promise<Track[]> {
  const cacheKey = `audius:trending:${limit}`;
  if (!forceRefresh) {
    const cached = getCached<Track[]>(cacheKey);
    if (cached) return cached;
  }

  try {
    const res = await fetchJsonWithFallback<{ data?: AudiusTrackRaw[] }>(
      `/api/audius/tracks/trending?limit=${limit}&app_name=MY_MUSIC`,
      `https://api.audius.co/v1/tracks/trending?limit=${limit}&app_name=MY_MUSIC`,
      6000,
      "audius"
    );
    const tracks = (res.data || [])
      .filter((t) => t.is_streamable && !t.is_stream_gated)
      .map(mapAudiusTrack);
    return setCached(cacheKey, tracks, PROVIDER_TTL_MS.audius);
  } catch {
    return [];
  }
}

export async function fetchMusicBrainzArtistInfo(artistName: string): Promise<{
  country?: string;
  disambiguation?: string;
  tags?: string[];
} | null> {
  const key = normalizeTextKey(artistName);
  if (!key) return null;
  const cacheKey = `mb:artist:${key}`;
  const cached = getCached<{
    country?: string;
    disambiguation?: string;
    tags?: string[];
  }>(cacheKey);
  if (cached) return cached;

  try {
    const q = encodeURIComponent(`artist:"${artistName.trim()}"`);
    const data = await fetchJsonWithFallback<{
      artists?: Array<{
        name?: string;
        country?: string;
        disambiguation?: string;
        tags?: Array<{ name: string; count?: number }>;
      }>;
    }>(
      `/api/musicbrainz/artist/?query=${q}&fmt=json&limit=1`,
      `https://musicbrainz.org/ws/2/artist/?query=${q}&fmt=json&limit=1`,
      4500,
      "musicbrainz"
    );
    const hit = data.artists?.[0];
    if (!hit) return null;
    const info = {
      country: hit.country,
      disambiguation: hit.disambiguation,
      tags: (hit.tags || []).slice(0, 4).map((t) => t.name),
    };
    return setCached(cacheKey, info, PROVIDER_TTL_MS.musicbrainz);
  } catch {
    return null;
  }
}

export async function fetchAlbumDetail(albumId: string, seedAlbum?: Album): Promise<AlbumDetail> {
  const cacheKey = `album:${albumId}`;
  const cached = getCached<AlbumDetail>(cacheKey);
  if (cached) return cached;

  if (albumId.startsWith("dz-")) {
    const rawId = albumId.replace("dz-", "");
    const data = await fetchJsonWithFallback<
      DeezerAlbumRaw & { tracks?: { data?: DeezerTrackRaw[] } }
    >(`/api/deezer/album/${rawId}`, undefined, 6000, "deezer");
    const album = seedAlbum || mapDeezerAlbum(data);
    const tracks = (data.tracks?.data || []).map((t) => ({
      ...mapDeezerTrack(t),
      artworkUrl: album.artworkUrl,
      albumTitle: album.title,
      albumId: album.id,
    }));
    return setCached(cacheKey, { album, tracks }, PROVIDER_TTL_MS.deezer);
  }

  const data = await fetchJsonWithFallback<ItunesResponse>(
    `/api/itunes/lookup?id=${encodeURIComponent(albumId)}&entity=song`,
    `https://itunes.apple.com/lookup?id=${encodeURIComponent(albumId)}&entity=song`,
    6000,
    "itunes"
  );

  const results = data.results || [];
  const collectionRow = results.find((r) => r.wrapperType === "collection");
  const album = collectionRow
    ? mapItunesAlbum(collectionRow)
    : seedAlbum || {
        id: albumId,
        title: "Álbum",
        artistName: "Artista",
        artworkUrl: "",
        format: "album",
        source: "itunes",
      };

  const tracks = results
    .filter((r) => r.wrapperType === "track")
    .map(mapItunesTrack)
    .sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0));

  return setCached(cacheKey, { album, tracks }, PROVIDER_TTL_MS.itunes);
}

export async function fetchArtistDetail(
  artistName: string,
  artistId?: string
): Promise<ArtistDetail> {
  const cacheKey = `artist:${artistName.toLowerCase()}:${artistId || ""}`;
  const cached = getCached<ArtistDetail>(cacheKey);
  if (cached) return cached;

  const [photoUrl, searchData, mbInfo] = await Promise.all([
    fetchArtistPhoto(artistName),
    searchCatalog(artistName, { limit: 24 }),
    fetchMusicBrainzArtistInfo(artistName),
  ]);

  const lower = artistName.toLowerCase();
  const matchedArtist =
    searchData.artists.find((a) => a.name.toLowerCase() === lower) ||
    searchData.artists[0] || {
      id: artistId || lower,
      name: artistName,
      source: "itunes" as const,
    };

  const artist: Artist = {
    ...matchedArtist,
    photoUrl: photoUrl || matchedArtist.photoUrl,
    countryHint: matchedArtist.countryHint || mbInfo?.country,
  };

  const filterByArtist = <T extends { artistName: string }>(items: T[]) => {
    const exact = items.filter((item) =>
      item.artistName.toLowerCase().includes(lower)
    );
    return exact.length ? exact : items;
  };

  const topTracks = filterByArtist(searchData.tracks).slice(0, 12);
  const allReleases = filterByArtist([
    ...searchData.albums,
    ...searchData.eps,
    ...searchData.singles,
  ]).sort((a, b) => {
    const da = a.releaseDate ? new Date(a.releaseDate).getTime() : 0;
    const db = b.releaseDate ? new Date(b.releaseDate).getTime() : 0;
    return db - da;
  });

  const albums = allReleases.filter((r) => r.format === "album");
  const epsAndSingles = allReleases.filter((r) => r.format !== "album");

  return setCached(cacheKey, {
    artist,
    topTracks,
    albums,
    epsAndSingles,
    musicBrainzInfo: mbInfo || undefined,
  });
}

export async function fetchCountryCharts(
  countryCode: string,
  forceRefresh = false
): Promise<CountryChartsResult> {
  const country =
    COUNTRIES.find((c) => c.code.toLowerCase() === countryCode.toLowerCase()) ||
    COUNTRIES[0];
  const cacheKey = `country:${country.code}`;
  if (!forceRefresh) {
    const cached = getCached<CountryChartsResult>(cacheKey);
    if (cached) return cached;
  }

  let albums: Album[] = [];
  let tracks: Track[] = [];
  let isOfficialChart = false;
  let providerLabel = "Apple Marketing Tools RSS + iTunes";

  // PR shares Apple's 'us' storefront; VE/CU lack Apple RSS charts so go straight to scene discovery
  const skipRss = country.code === "VE" || country.code === "CU";
  const [rssAlbumsRes, rssSongsRes] = skipRss
    ? [
        { status: "rejected" as const, reason: "no-rss" },
        { status: "rejected" as const, reason: "no-rss" },
      ]
    : await Promise.allSettled([
        fetchJsonWithFallback<AppleRssResponse>(
          `/api/apple-rss/api/v2/${country.rssCode}/music/most-played/18/albums.json`,
          undefined,
          3500,
          "apple-rss"
        ),
        fetchJsonWithFallback<AppleRssResponse>(
          `/api/apple-rss/api/v2/${country.rssCode}/music/most-played/18/songs.json`,
          undefined,
          3500,
          "apple-rss"
        ),
      ]);

  if (rssAlbumsRes.status === "fulfilled" && (rssAlbumsRes.value.feed?.results?.length || 0) > 0) {
    albums = (rssAlbumsRes.value.feed?.results || []).map((r) => ({
      id: r.id,
      title: r.name,
      artistName: r.artistName,
      artistId: r.artistId,
      artworkUrl: upscaleArtwork(r.artworkUrl100, 600),
      releaseDate: r.releaseDate,
      genre: r.genres?.[0]?.name,
      format: detectReleaseFormat(r.name),
      appleMusicUrl: r.url,
      externalUrl: r.url,
      source: "apple-rss",
    }));
    isOfficialChart = country.code !== "PR";
  }

  if (rssSongsRes.status === "fulfilled" && (rssSongsRes.value.feed?.results?.length || 0) > 0) {
    const songIds = (rssSongsRes.value.feed?.results || [])
      .map((s) => s.id)
      .filter(Boolean)
      .slice(0, 18)
      .join(",");

    if (songIds) {
      try {
        const lookup = await fetchJsonWithFallback<ItunesResponse>(
          `/api/itunes/lookup?id=${songIds}&country=${country.rssCode}`,
          `https://itunes.apple.com/lookup?id=${songIds}&country=${country.rssCode}`,
          5000,
          "itunes"
        );
        tracks = (lookup.results || [])
          .filter((r) => r.wrapperType === "track")
          .map(mapItunesTrack);
        if (tracks.length > 0 && country.code !== "PR") {
          isOfficialChart = true;
        }
      } catch {
        // Fallback below
      }
    }
  }

  if (country.code === "PR" || country.code === "VE" || country.code === "CU" || albums.length === 0 || tracks.length === 0) {
    try {
      const searchFallback = await searchCatalog(country.accentQuery, {
        country: country.code === "VE" || country.code === "CU" ? "us" : country.rssCode,
        limit: 18,
        forceRefresh,
      });
      const fallbackAlbums = [
        ...searchFallback.albums,
        ...searchFallback.eps,
        ...searchFallback.singles,
      ];
      if (country.code === "PR" || country.code === "VE" || country.code === "CU") {
        const hadRss = albums.length > 0 && country.code !== "PR";
        albums = dedupeById([...fallbackAlbums, ...albums]).slice(0, 18);
        tracks = dedupeById([...searchFallback.tracks, ...tracks]).slice(0, 18);
        if (!hadRss) {
          isOfficialChart = false;
          providerLabel = "Descubrimiento por escena (iTunes / Deezer / Audius)";
        }
      } else {
        if (albums.length === 0) {
          albums = fallbackAlbums.slice(0, 18);
          isOfficialChart = false;
        }
        if (tracks.length === 0) {
          tracks = searchFallback.tracks.slice(0, 18);
          isOfficialChart = false;
        }
        if (!isOfficialChart) {
          providerLabel = "Descubrimiento por escena (iTunes / Deezer / Audius)";
        }
      }
    } catch {
      // Return whatever partial RSS data succeeded
    }
  }

  const result: CountryChartsResult = {
    albums,
    tracks,
    providerLabel,
    isOfficialChart,
    updatedAt: new Date().toISOString(),
  };

  return setCached(cacheKey, result, PROVIDER_TTL_MS["apple-rss"]);
}

export async function fetchGenreCatalog(
  genreId: string,
  forceRefresh = false
): Promise<{
  albums: Album[];
  tracks: Track[];
  artists: Artist[];
  updatedAt: string;
}> {
  const genre = GENRES.find((g) => g.id === genreId) || GENRES[0];
  const cacheKey = `genre:${genre.id}`;
  if (!forceRefresh) {
    const cached = getCached<{
      albums: Album[];
      tracks: Track[];
      artists: Artist[];
      updatedAt: string;
    }>(cacheKey);
    if (cached) return cached;
  }

  const data = await searchCatalog(genre.query, { limit: 24, forceRefresh });
  const combinedAlbums = dedupeById([
    ...data.albums,
    ...data.eps,
    ...data.singles,
  ]).slice(0, 20);

  return setCached(cacheKey, {
    albums: combinedAlbums,
    tracks: data.tracks,
    artists: data.artists,
    updatedAt: data.updatedAt,
  });
}

export async function fetchArtistReleasesForRadar(
  artists: Artist[],
  lastSeenAt?: string,
  forceRefresh = false
): Promise<RadarRelease[]> {
  if (!artists.length) return [];

  const lastSeenMs = lastSeenAt ? new Date(lastSeenAt).getTime() : 0;
  const now = Date.now();
  const releasesPerArtist = await Promise.all(
    artists.slice(0, 12).map(async (artist) => {
      try {
        const clean = encodeURIComponent(artist.name);
        const cacheKey = `radar:${artist.name.toLowerCase()}`;
        if (!forceRefresh) {
          const cached = getCached<Album[]>(cacheKey);
          if (cached) return cached;
        }
        const res = await fetchJsonWithFallback<ItunesResponse>(
          `/api/itunes/search?term=${clean}&entity=album&media=music&limit=15&country=us`,
          `https://itunes.apple.com/search?term=${clean}&entity=album&media=music&limit=15&country=us`,
          6000,
          "itunes"
        );
        const lower = artist.name.toLowerCase();
        const albums = (res.results || [])
          .filter((r) => (r.artistName || "").toLowerCase().includes(lower))
          .map(mapItunesAlbum);
        return setCached(cacheKey, albums, PROVIDER_TTL_MS.itunes);
      } catch {
        return [];
      }
    })
  );

  const unique = dedupeById(releasesPerArtist.flat());
  return unique
    .map((album) => {
      const time = album.releaseDate ? new Date(album.releaseDate).getTime() : 0;
      const daysAgo = time ? Math.max(0, Math.floor((now - time) / (1000 * 60 * 60 * 24))) : null;
      const isRecent = daysAgo !== null && daysAgo <= 120;
      const isUnseen = time > 0 && lastSeenMs > 0 ? time > lastSeenMs : Boolean(isRecent);
      return {
        id: album.id,
        album,
        artistName: album.artistName,
        isRecent,
        isUnseen,
        daysAgo,
      };
    })
    .sort((a, b) => {
      const ta = a.album.releaseDate ? new Date(a.album.releaseDate).getTime() : 0;
      const tb = b.album.releaseDate ? new Date(b.album.releaseDate).getTime() : 0;
      return tb - ta;
    });
}

export function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

export function formatReleaseDate(value?: string): string {
  if (!value) return "Fecha no disponible";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Fecha no disponible";
  return new Intl.DateTimeFormat("es", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

export function formatTimestamp(value?: string): string {
  if (!value) return "Sin sincronizar";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "Sin sincronizar";
  return new Intl.DateTimeFormat("es", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
