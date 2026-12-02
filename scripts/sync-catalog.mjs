import fs from "node:fs/promises";
import path from "node:path";

const OUTPUT_PATH = path.resolve(process.cwd(), "public/data/catalog-snapshot.json");

const RADAR_ARTISTS = [
  { id: "1126808565", name: "Bad Bunny", genre: "Urbano Latino", countryHint: "Puerto Rico" },
  { id: "564262272", name: "Álvaro Díaz", genre: "Urbano Latino", countryHint: "Puerto Rico" },
  { id: "1293700068", name: "Fuerza Regida", genre: "Regional Mexicano", countryHint: "México / EE. UU." },
];

const FEATURED_ARTISTS = [
  ...RADAR_ARTISTS,
  { id: "1107001918", name: "Rauw Alejandro", genre: "Urbano Latino", countryHint: "Puerto Rico" },
  { id: "518674324", name: "Feid", genre: "Reguetón", countryHint: "Colombia" },
  { id: "643419901", name: "KAROL G", genre: "Urbano Latino", countryHint: "Colombia" },
  { id: "1478052797", name: "Peso Pluma", genre: "Regional Mexicano", countryHint: "México" },
  { id: "894446060", name: "Myke Towers", genre: "Urbano Latino", countryHint: "Puerto Rico" },
];

const COUNTRY_CODES = [
  { code: "PR", rss: "us" },
  { code: "CO", rss: "co" },
  { code: "MX", rss: "mx" },
  { code: "US", rss: "us" },
  { code: "ES", rss: "es" },
  { code: "AR", rss: "ar" },
  { code: "BR", rss: "br" },
  { code: "DO", rss: "do" },
];

function upscale(url, size = 600) {
  if (!url) return "";
  return url
    .replace(/\/\d+x\d+bb\.(jpg|png|webp)/i, `/${size}x${size}bb.$1`)
    .replace(/^http:\/\//i, "https://");
}

function detectFormat(title = "", trackCount) {
  const lower = title.toLowerCase();
  if (/\bep\b|-\s*ep$/i.test(lower) || (trackCount && trackCount >= 4 && trackCount <= 6)) return "ep";
  if (/-\s*single$/i.test(lower) || (trackCount && trackCount <= 3)) return "single";
  return "album";
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "MY-MUSIC-CatalogSync/1.0" },
  });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

async function isImageReachable(url) {
  if (!url) return false;
  try {
    const res = await fetch(url, {
      method: "HEAD",
      headers: { "User-Agent": "MY-MUSIC-CatalogSync/1.0" },
      signal: AbortSignal.timeout(4000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function fetchArtistPhoto(name) {
  try {
    const dz = await fetchJson(
      `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=3`
    );
    const match = dz.data?.find((a) => a.name.toLowerCase() === name.toLowerCase()) || dz.data?.[0];
    const dzPhoto = match?.picture_xl || match?.picture_big;
    if (dzPhoto && (await isImageReachable(dzPhoto))) {
      return dzPhoto;
    }
  } catch {
    // ignore
  }
  for (const lang of ["en", "es"]) {
    try {
      const slug = encodeURIComponent(name.replace(/\s+/g, "_"));
      const wp = await fetchJson(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${slug}`);
      if (wp.type !== "disambiguation" && wp.thumbnail?.source) {
        return wp.thumbnail.source;
      }
    } catch {
      // ignore
    }
  }
  return undefined;
}

async function main() {
  console.log("Synchronizing MY MUSIC real catalog snapshot...");

  const featuredArtists = await Promise.all(
    FEATURED_ARTISTS.map(async (artist) => ({
      ...artist,
      photoUrl: await fetchArtistPhoto(artist.name),
      source: "curated",
    }))
  );

  const countryHighlights = {};
  for (const country of COUNTRY_CODES) {
    let albums = [];
    let tracks = [];
    try {
      const rssAlbums = await fetchJson(
        `https://rss.applemarketingtools.com/api/v2/${country.rss}/music/most-played/12/albums.json`
      );
      albums = (rssAlbums.feed?.results || []).map((r) => ({
        id: String(r.id),
        title: r.name,
        artistName: r.artistName,
        artistId: r.artistId,
        artworkUrl: upscale(r.artworkUrl100, 600),
        releaseDate: r.releaseDate,
        genre: r.genres?.[0]?.name,
        format: detectFormat(r.name),
        appleMusicUrl: r.url,
        source: "apple-rss",
      }));
    } catch (err) {
      console.warn(`RSS albums fallback for ${country.code}:`, err.message);
    }

    try {
      const rssSongs = await fetchJson(
        `https://rss.applemarketingtools.com/api/v2/${country.rss}/music/most-played/12/songs.json`
      );
      const songIds = (rssSongs.feed?.results || []).map((s) => s.id).filter(Boolean).slice(0, 12).join(",");
      if (songIds) {
        const lookup = await fetchJson(`https://itunes.apple.com/lookup?id=${songIds}&country=${country.rss}`);
        tracks = (lookup.results || [])
          .filter((r) => r.wrapperType === "track")
          .map((t) => ({
            id: String(t.trackId),
            title: t.trackName,
            artistName: t.artistName,
            artistId: t.artistId ? String(t.artistId) : undefined,
            albumId: t.collectionId ? String(t.collectionId) : undefined,
            albumTitle: t.collectionName,
            artworkUrl: upscale(t.artworkUrl100, 600),
            previewUrl: t.previewUrl,
            durationSec: t.trackTimeMillis ? Math.round(t.trackTimeMillis / 1000) : 180,
            releaseDate: t.releaseDate,
            genre: t.primaryGenreName,
            explicit: t.trackExplicitness === "explicit",
            appleMusicUrl: t.trackViewUrl || t.collectionViewUrl,
            source: "itunes",
          }));
      }
    } catch (err) {
      console.warn(`RSS songs fallback for ${country.code}:`, err.message);
    }

    if (albums.length === 0 || tracks.length === 0) {
      try {
        const fallbackQuery =
          country.code === "PR"
            ? "bad bunny rauw alvaro diaz"
            : country.code === "CO"
              ? "feid karol g colombia"
              : "top hits music";
        const [albRes, trkRes] = await Promise.all([
          albums.length === 0
            ? fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(fallbackQuery)}&entity=album&media=music&limit=12&country=${country.rss}`)
            : Promise.resolve(null),
          tracks.length === 0
            ? fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(fallbackQuery)}&entity=song&media=music&limit=12&country=${country.rss}`)
            : Promise.resolve(null),
        ]);
        if (albRes) {
          albums = (albRes.results || []).map((item) => ({
            id: String(item.collectionId),
            title: item.collectionName,
            artistName: item.artistName,
            artistId: item.artistId ? String(item.artistId) : undefined,
            artworkUrl: upscale(item.artworkUrl100, 600),
            releaseDate: item.releaseDate,
            genre: item.primaryGenreName,
            trackCount: item.trackCount,
            format: detectFormat(item.collectionName, item.trackCount),
            appleMusicUrl: item.collectionViewUrl,
            source: "itunes",
          }));
        }
        if (trkRes) {
          tracks = (trkRes.results || []).map((t) => ({
            id: String(t.trackId),
            title: t.trackName,
            artistName: t.artistName,
            artistId: t.artistId ? String(t.artistId) : undefined,
            albumId: t.collectionId ? String(t.collectionId) : undefined,
            albumTitle: t.collectionName,
            artworkUrl: upscale(t.artworkUrl100, 600),
            previewUrl: t.previewUrl,
            durationSec: t.trackTimeMillis ? Math.round(t.trackTimeMillis / 1000) : 180,
            releaseDate: t.releaseDate,
            genre: t.primaryGenreName,
            explicit: t.trackExplicitness === "explicit",
            appleMusicUrl: t.trackViewUrl || t.collectionViewUrl,
            source: "itunes",
          }));
        }
      } catch (err) {
        console.warn(`Fallback failed for ${country.code}:`, err.message);
      }
    }

    countryHighlights[country.code] = { albums, tracks };
  }

  // Radar releases for initial followed artists
  const radarReleases = [];
  const seen = new Set();
  const now = Date.now();
  for (const artist of RADAR_ARTISTS) {
    try {
      const data = await fetchJson(
        `https://itunes.apple.com/search?term=${encodeURIComponent(artist.name)}&entity=album&media=music&limit=12&country=us`
      );
      for (const item of data.results || []) {
        if (!(item.artistName || "").toLowerCase().includes(artist.name.toLowerCase())) continue;
        const id = String(item.collectionId);
        if (seen.has(id)) continue;
        seen.add(id);
        const time = item.releaseDate ? new Date(item.releaseDate).getTime() : 0;
        const daysAgo = time ? Math.max(0, Math.floor((now - time) / 86400000)) : null;
        radarReleases.push({
          id,
          artistName: item.artistName,
          isRecent: daysAgo !== null && daysAgo <= 120,
          isUnseen: daysAgo !== null && daysAgo <= 45,
          daysAgo,
          album: {
            id,
            title: item.collectionName,
            artistName: item.artistName,
            artistId: item.artistId ? String(item.artistId) : undefined,
            artworkUrl: upscale(item.artworkUrl100, 600),
            releaseDate: item.releaseDate,
            genre: item.primaryGenreName,
            trackCount: item.trackCount,
            format: detectFormat(item.collectionName, item.trackCount),
            explicit: item.collectionExplicitness === "explicit",
            appleMusicUrl: item.collectionViewUrl,
            source: "itunes",
          },
        });
      }
    } catch (err) {
      console.warn(`Warning fetching radar for ${artist.name}:`, err.message);
    }
  }

  radarReleases.sort((a, b) => {
    const ta = a.album.releaseDate ? new Date(a.album.releaseDate).getTime() : 0;
    const tb = b.album.releaseDate ? new Date(b.album.releaseDate).getTime() : 0;
    return tb - ta;
  });

  const usAlbums = countryHighlights.US?.albums || [];
  const mxAlbums = countryHighlights.MX?.albums || [];
  const coAlbums = countryHighlights.CO?.albums || [];
  const allRecent = [...radarReleases.map((r) => r.album), ...usAlbums, ...coAlbums, ...mxAlbums]
    .filter((a, idx, arr) => arr.findIndex((x) => x.id === a.id) === idx)
    .sort((a, b) => {
      const ta = a.releaseDate ? new Date(a.releaseDate).getTime() : 0;
      const tb = b.releaseDate ? new Date(b.releaseDate).getTime() : 0;
      return tb - ta;
    });

  const snapshot = {
    updatedAt: new Date().toISOString(),
    source: "Apple Marketing Tools RSS + iTunes Search + Deezer Artist Photos",
    featuredArtists,
    newReleases: allRecent.slice(0, 16),
    popularAlbums: usAlbums.slice(0, 14),
    popularTracks: countryHighlights.US?.tracks || [],
    radarReleases: radarReleases.slice(0, 24),
    countryHighlights,
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(snapshot, null, 2), "utf8");
  console.log(
    `Catalog snapshot saved (${featuredArtists.length} artists, ${snapshot.newReleases.length} releases, ${snapshot.radarReleases.length} radar items).`
  );
}

main().catch((err) => {
  console.error("Catalog sync failed:", err);
  process.exit(1);
});
