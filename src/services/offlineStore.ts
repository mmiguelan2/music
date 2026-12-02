import type { OfflineTrackRecord, Track } from "../types/music";

const OFFLINE_AUDIO_CACHE = "my-music-offline-audio-v1";

export function canDownloadTrackOffline(track: Track): boolean {
  return Boolean(track.downloadAllowed && track.downloadUrl);
}

export function getOfflineIneligibilityReason(track: Track): string {
  if (track.source === "itunes" || track.source === "apple-rss") {
    return "Descarga offline no permitida: Apple / iTunes solo autoriza vistas previas de 30s o streaming autenticado vía Apple MusicKit.";
  }
  if (track.source === "deezer") {
    return "Descarga offline no permitida: Deezer solo autoriza vistas previas oficiales de 30s en web.";
  }
  if (track.source === "audius") {
    return "El artista no habilitó descarga directa en Audius para esta pista (solo streaming autorizado).";
  }
  if (track.source === "jamendo") {
    return "Esta pista de Jamendo no tiene habilitada la descarga offline por su licencia.";
  }
  return "Esta fuente no autoriza la descarga offline.";
}

/**
 * Downloads and caches an explicitly licensed audio track into the browser Cache API.
 * Refuses any track without explicit download permission.
 */
export async function saveTrackOfflineAuthorized(
  track: Track
): Promise<OfflineTrackRecord> {
  if (!canDownloadTrackOffline(track) || !track.downloadUrl) {
    throw new Error(getOfflineIneligibilityReason(track));
  }

  if (!("caches" in window)) {
    throw new Error("Este navegador no soporta almacenamiento offline en caché.");
  }

  const res = await fetch(track.downloadUrl, { mode: "cors" });
  if (!res.ok) {
    throw new Error(`No se pudo descargar el audio autorizado (HTTP ${res.status}).`);
  }

  const cache = await caches.open(OFFLINE_AUDIO_CACHE);
  const cacheKey = `/offline-audio/${encodeURIComponent(track.id)}`;
  await cache.put(cacheKey, res.clone());

  const licenseName =
    track.licenseName ||
    (track.source === "jamendo" ? "Creative Commons (Jamendo)" : "Descarga autorizada (Audius)");

  return {
    track,
    savedAt: new Date().toISOString(),
    licenseName,
    attribution: `${track.artistName} — ${track.title} · Fuente: ${track.source.toUpperCase()}`,
  };
}

export async function getOfflineAudioUrl(trackId: string): Promise<string | null> {
  if (!("caches" in window)) return null;
  try {
    const cache = await caches.open(OFFLINE_AUDIO_CACHE);
    const match = await cache.match(`/offline-audio/${encodeURIComponent(trackId)}`);
    if (!match) return null;
    const blob = await match.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function removeTrackOffline(trackId: string): Promise<void> {
  if (!("caches" in window)) return;
  try {
    const cache = await caches.open(OFFLINE_AUDIO_CACHE);
    await cache.delete(`/offline-audio/${encodeURIComponent(trackId)}`);
  } catch {
    // ignore
  }
}
