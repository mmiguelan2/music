/**
 * Apple MusicKit JS v3 integration layer for legal full-length playback.
 * Requires VITE_MUSICKIT_DEVELOPER_TOKEN (signed Apple Developer JWT) and
 * an end-user Apple Music subscription authenticated via Apple ID OAuth.
 * Never bypasses DRM or downloads protected audio.
 */

export type MusicKitStatus =
  | "unconfigured"
  | "loading"
  | "needs_login"
  | "authorized"
  | "error";

interface MusicKitInstance {
  isAuthorized: boolean;
  authorize: () => Promise<string>;
  unauthorize: () => Promise<void>;
  setQueue: (options: { song?: string; album?: string; startPlaying?: boolean }) => Promise<void>;
  play: () => Promise<void>;
  pause: () => void;
  stop: () => void;
  seekToTime: (seconds: number) => Promise<void>;
  playbackState?: number;
  currentPlaybackDuration?: number;
  currentPlaybackTime?: number;
}

declare global {
  interface Window {
    MusicKit?: {
      configure: (config: {
        developerToken: string;
        app: { name: string; build: string };
      }) => Promise<MusicKitInstance> | MusicKitInstance;
      getInstance: () => MusicKitInstance;
    };
  }
}

const DEVELOPER_TOKEN = import.meta.env.VITE_MUSICKIT_DEVELOPER_TOKEN as string | undefined;

let instance: MusicKitInstance | null = null;
let loadPromise: Promise<MusicKitStatus> | null = null;

export function isMusicKitConfigured(): boolean {
  return Boolean(DEVELOPER_TOKEN && DEVELOPER_TOKEN.trim().length > 20);
}

export async function initMusicKit(): Promise<MusicKitStatus> {
  if (!isMusicKitConfigured()) {
    return "unconfigured";
  }

  if (instance) {
    return instance.isAuthorized ? "authorized" : "needs_login";
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise<MusicKitStatus>((resolve) => {
    const configure = async () => {
      try {
        if (!window.MusicKit || !DEVELOPER_TOKEN) {
          resolve("error");
          return;
        }
        const configured = await window.MusicKit.configure({
          developerToken: DEVELOPER_TOKEN.trim(),
          app: {
            name: "MY MUSIC.",
            build: "1.0.0",
          },
        });
        instance = configured || window.MusicKit.getInstance();
        resolve(instance.isAuthorized ? "authorized" : "needs_login");
      } catch {
        resolve("error");
      }
    };

    if (window.MusicKit) {
      void configure();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://js-cdn.music.apple.com/musickit/v3/musickit.js";
    script.async = true;
    script.onload = () => void configure();
    script.onerror = () => resolve("error");
    document.head.appendChild(script);
  });

  return loadPromise;
}

export async function authorizeAppleMusic(): Promise<MusicKitStatus> {
  const status = await initMusicKit();
  if (status === "unconfigured" || status === "error" || !instance) {
    return status;
  }
  try {
    await instance.authorize();
    return instance.isAuthorized ? "authorized" : "needs_login";
  } catch {
    return "needs_login";
  }
}

export async function disconnectAppleMusic(): Promise<MusicKitStatus> {
  if (!instance) return isMusicKitConfigured() ? "needs_login" : "unconfigured";
  await instance.unauthorize();
  return "needs_login";
}

export async function playFullTrackWithMusicKit(appleSongId: string): Promise<boolean> {
  if (!instance || !instance.isAuthorized) return false;
  const cleanId = appleSongId.replace(/^dz-/, "");
  if (!/^\d+$/.test(cleanId)) return false;
  await instance.setQueue({ song: cleanId, startPlaying: true });
  return true;
}

export function getMusicKitInstance(): MusicKitInstance | null {
  return instance;
}
