import type {
  Album,
  AlbumDetail,
  Artist,
  ArtistDetail,
  CatalogSnapshot,
  RadarRelease,
  ReleaseFormat,
  Track,
} from "../types/music";
import { COUNTRIES, GENRES } from "../data/taxonomy";

const CACHE_TTL_MS = 1000 * 60 * 10; // 10 minutes in-memory cache
const memoryCache = new Map<string, { expiresAt: number; data: unknown }>();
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

function setCached<T>(key: string, data: T, ttl = CACHE_TTL_MS): T {
  memoryCache.set(key, { expiresAt: Date.now() + ttl, data });
  return data;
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
  timeoutMs = 6000
): Promise<T> {
  try {
    const res = await fetch(proxyUrl, { signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) {
      return (await res.json()) as T;
    }
  } catch {
    // Fall through to direct URL if proxy is unavailable or timed out
  }
  if (directUrl) {
    const fallbackRes = await fetch(directUrl, { signal: AbortSignal.timeout(timeoutMs + 2000) });
    if (!fallbackRes.ok) {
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
    source: "itunes",
  };
}

function mapItunesTrack(item: ItunesRawItem): Track {
  return {
    id: String(item.trackId || `${item.collectionId}-${item.trackName}`),
    title: item.trackName || "Canción sin título",
    artistName: item.artistName || "Artista desconocido",
    artistId: item.artistId ? String(item.artistId) : undefined,
    albumId: item.collectionId ? String(item.collectionId) : undefined,
    albumTitle: item.collectionName,
    artworkUrl: upscaleArtwork(item.artworkUrl100 || item.artworkUrl60, 600),
    previewUrl: item.previewUrl,
    durationSec: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : 180,
    releaseDate: item.releaseDate,
    genre: item.primaryGenreName,
    explicit: item.trackExplicitness === "explicit",
    trackNumber: item.trackNumber,
    appleMusicUrl: item.trackViewUrl || item.collectionViewUrl,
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
    durationSec: item.duration || 180,
    explicit: item.explicit_lyrics,
    deezerUrl: item.link,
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
    appleMusicUrl: item.link,
    source: "deezer",
  };
}

/**
 * Fetches real artist photographs from Wikipedia REST / MediaWiki API.
 * Skips disambiguation pages and falls back to a music-scoped search.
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
          description?: string;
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
      const normTitle = title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
      const normTokens = cleanName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .split(/\s+/)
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
 * Never invents images.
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
      // 1. Try Deezer Artist Search via proxy
      try {
        const q = encodeURIComponent(artistName.trim());
        const data = await fetchJsonWithFallback<{ data?: DeezerArtistRaw[] }>(
          `/api/deezer/search/artist?q=${q}&limit=5`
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

      // 2. Fallback: Wikipedia REST API (CORS-enabled natively)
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

export async function loadCatalogSnapshot(): Promise<CatalogSnapshot | null> {
  const cacheKey = "catalog-snapshot";
  const cached = getCached<CatalogSnapshot>(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch("/data/catalog-snapshot.json");
    if (!res.ok) return null;
    const data = (await res.json()) as CatalogSnapshot;
    return setCached(cacheKey, data, 1000 * 60 * 30);
  } catch {
    return null;
  }
}

export async function searchCatalog(
  term: string,
  options: { country?: string; limit?: number } = {}
): Promise<{
  artists: Artist[];
  tracks: Track[];
  albums: Album[];
  eps: Album[];
  singles: Album[];
}> {
  const clean = term.trim();
  if (!clean) {
    return { artists: [], tracks: [], albums: [], eps: [], singles: [] };
  }
  const country = (options.country || "us").toLowerCase();
  const limit = options.limit || 24;
  const cacheKey = `search:${country}:${limit}:${clean.toLowerCase()}`;
  const cached = getCached<{
    artists: Artist[];
    tracks: Track[];
    albums: Album[];
    eps: Album[];
    singles: Album[];
  }>(cacheKey);
  if (cached) return cached;

  const encoded = encodeURIComponent(clean);

  const [albumRes, songRes, artistRes] = await Promise.all([
    fetchJsonWithFallback<ItunesResponse>(
      `/api/itunes/search?term=${encoded}&entity=album&media=music&limit=${limit}&country=${country}`,
      `https://itunes.apple.com/search?term=${encoded}&entity=album&media=music&limit=${limit}&country=${country}`
    ),
    fetchJsonWithFallback<ItunesResponse>(
      `/api/itunes/search?term=${encoded}&entity=song&media=music&limit=${limit}&country=${country}`,
      `https://itunes.apple.com/search?term=${encoded}&entity=song&media=music&limit=${limit}&country=${country}`
    ),
    fetchJsonWithFallback<ItunesResponse>(
      `/api/itunes/search?term=${encoded}&entity=musicArtist&media=music&limit=10&country=${country}`,
      `https://itunes.apple.com/search?term=${encoded}&entity=musicArtist&media=music&limit=10&country=${country}`
    ),
  ]);

  const seenAlbums = new Set<string>();
  const allCollections: Album[] = [];
  for (const raw of albumRes.results || []) {
    const mapped = mapItunesAlbum(raw);
    if (!seenAlbums.has(mapped.id)) {
      seenAlbums.add(mapped.id);
      allCollections.push(mapped);
    }
  }

  const seenTracks = new Set<string>();
  const tracks: Track[] = [];
  for (const raw of songRes.results || []) {
    const mapped = mapItunesTrack(raw);
    if (!seenTracks.has(mapped.id)) {
      seenTracks.add(mapped.id);
      tracks.push(mapped);
    }
  }

  const seenArtists = new Set<string>();
  const rawArtists: Artist[] = [];
  for (const raw of artistRes.results || []) {
    if (!raw.artistName) continue;
    const key = raw.artistName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (!seenArtists.has(key)) {
      seenArtists.add(key);
      rawArtists.push({
        id: String(raw.artistId || key),
        name: raw.artistName,
        genre: raw.primaryGenreName,
        appleMusicUrl: raw.artistLinkUrl || raw.artistViewUrl,
        source: "itunes",
      });
    }
  }

  const artists = rawArtists.slice(0, 8);
  const albums = allCollections.filter((a) => a.format === "album");
  const eps = allCollections.filter((a) => a.format === "ep");
  const singles = allCollections.filter((a) => a.format === "single");

  return setCached(cacheKey, { artists, tracks, albums, eps, singles });
}

export async function fetchAlbumDetail(albumId: string, seedAlbum?: Album): Promise<AlbumDetail> {
  const cacheKey = `album:${albumId}`;
  const cached = getCached<AlbumDetail>(cacheKey);
  if (cached) return cached;

  if (albumId.startsWith("dz-")) {
    const rawId = albumId.replace("dz-", "");
    const data = await fetchJsonWithFallback<
      DeezerAlbumRaw & { tracks?: { data?: DeezerTrackRaw[] } }
    >(`/api/deezer/album/${rawId}`);
    const album = seedAlbum || mapDeezerAlbum(data);
    const tracks = (data.tracks?.data || []).map((t) => ({
      ...mapDeezerTrack(t),
      artworkUrl: album.artworkUrl,
      albumTitle: album.title,
      albumId: album.id,
    }));
    return setCached(cacheKey, { album, tracks });
  }

  const data = await fetchJsonWithFallback<ItunesResponse>(
    `/api/itunes/lookup?id=${encodeURIComponent(albumId)}&entity=song`,
    `https://itunes.apple.com/lookup?id=${encodeURIComponent(albumId)}&entity=song`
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

  return setCached(cacheKey, { album, tracks });
}

export async function fetchArtistDetail(
  artistName: string,
  artistId?: string
): Promise<ArtistDetail> {
  const cacheKey = `artist:${artistName.toLowerCase()}:${artistId || ""}`;
  const cached = getCached<ArtistDetail>(cacheKey);
  if (cached) return cached;

  const [photoUrl, searchData] = await Promise.all([
    fetchArtistPhoto(artistName),
    searchCatalog(artistName, { limit: 30 }),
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
  });
}

export async function fetchCountryCharts(countryCode: string): Promise<{
  albums: Album[];
  tracks: Track[];
}> {
  const country =
    COUNTRIES.find((c) => c.code.toLowerCase() === countryCode.toLowerCase()) ||
    COUNTRIES[0];
  const cacheKey = `country:${country.code}`;
  const cached = getCached<{ albums: Album[]; tracks: Track[] }>(cacheKey);
  if (cached) return cached;

  let albums: Album[] = [];
  let tracks: Track[] = [];

  const [rssAlbumsRes, rssSongsRes] = await Promise.allSettled([
    fetchJsonWithFallback<AppleRssResponse>(
      `/api/apple-rss/api/v2/${country.rssCode}/music/most-played/18/albums.json`,
      undefined,
      3000
    ),
    fetchJsonWithFallback<AppleRssResponse>(
      `/api/apple-rss/api/v2/${country.rssCode}/music/most-played/18/songs.json`,
      undefined,
      3000
    ),
  ]);

  if (rssAlbumsRes.status === "fulfilled") {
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
      source: "apple-rss",
    }));
  }

  if (rssSongsRes.status === "fulfilled") {
    const songIds = (rssSongsRes.value.feed?.results || [])
      .map((s) => s.id)
      .filter(Boolean)
      .slice(0, 18)
      .join(",");

    if (songIds) {
      try {
        const lookup = await fetchJsonWithFallback<ItunesResponse>(
          `/api/itunes/lookup?id=${songIds}&country=${country.rssCode}`,
          `https://itunes.apple.com/lookup?id=${songIds}&country=${country.rssCode}`
        );
        tracks = (lookup.results || [])
          .filter((r) => r.wrapperType === "track")
          .map(mapItunesTrack);
      } catch {
        // Fallback below
      }
    }
  }

  if (country.code === "PR" || albums.length === 0 || tracks.length === 0) {
    try {
      const searchFallback = await searchCatalog(country.accentQuery, {
        country: country.rssCode,
        limit: 18,
      });
      const fallbackAlbums = [
        ...searchFallback.albums,
        ...searchFallback.eps,
        ...searchFallback.singles,
      ];
      if (country.code === "PR") {
        albums = dedupeById([...fallbackAlbums, ...albums]).slice(0, 18);
        tracks = dedupeById([...searchFallback.tracks, ...tracks]).slice(0, 18);
      } else {
        if (albums.length === 0) albums = fallbackAlbums.slice(0, 18);
        if (tracks.length === 0) tracks = searchFallback.tracks.slice(0, 18);
      }
    } catch {
      // Return whatever partial RSS data succeeded
    }
  }

  return setCached(cacheKey, { albums, tracks });
}

export async function fetchGenreCatalog(genreId: string): Promise<{
  albums: Album[];
  tracks: Track[];
  artists: Artist[];
}> {
  const genre = GENRES.find((g) => g.id === genreId) || GENRES[0];
  const cacheKey = `genre:${genre.id}`;
  const cached = getCached<{ albums: Album[]; tracks: Track[]; artists: Artist[] }>(cacheKey);
  if (cached) return cached;

  const data = await searchCatalog(genre.query, { limit: 24 });
  const combinedAlbums = dedupeById([
    ...data.albums,
    ...data.eps,
    ...data.singles,
  ]).slice(0, 20);

  return setCached(cacheKey, {
    albums: combinedAlbums,
    tracks: data.tracks,
    artists: data.artists,
  });
}

export async function fetchArtistReleasesForRadar(
  artists: Artist[],
  lastSeenAt?: string
): Promise<RadarRelease[]> {
  if (!artists.length) return [];

  const lastSeenMs = lastSeenAt ? new Date(lastSeenAt).getTime() : 0;
  const now = Date.now();
  const releasesPerArtist = await Promise.all(
    artists.slice(0, 12).map(async (artist) => {
      try {
        const clean = encodeURIComponent(artist.name);
        const res = await fetchJsonWithFallback<ItunesResponse>(
          `/api/itunes/search?term=${clean}&entity=album&media=music&limit=15&country=us`,
          `https://itunes.apple.com/search?term=${clean}&entity=album&media=music&limit=15&country=us`
        );
        const lower = artist.name.toLowerCase();
        return (res.results || [])
          .filter((r) => (r.artistName || "").toLowerCase().includes(lower))
          .map(mapItunesAlbum);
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

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
