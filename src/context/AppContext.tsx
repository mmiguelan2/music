import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  authorizeAppleMusic,
  disconnectAppleMusic,
  getMusicKitInstance,
  initMusicKit,
  playFullTrackWithMusicKit,
  type MusicKitStatus,
} from "../services/musickit";
import {
  isFirebaseConfigured,
  loadCloudLibrary,
  saveCloudLibrary,
  subscribeAuth,
} from "../services/firebase";
import {
  loadLocalLibrary,
  mergeLibraries,
  saveLocalLibrary,
} from "../services/libraryStore";
import {
  getOfflineAudioUrl,
  removeTrackOffline,
  saveTrackOfflineAuthorized,
} from "../services/offlineStore";
import type {
  Album,
  Artist,
  AuthUserProfile,
  LibraryState,
  PlaybackSourceMode,
  Playlist,
  Track,
} from "../types/music";

export type NavTab = "home" | "explore" | "search" | "library" | "dj";
export type RepeatMode = "off" | "all" | "one";

interface AppContextValue {
  // Navigation
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  requestedCountryCode: string | null;
  openExploreCountry: (code: string) => void;
  clearRequestedCountry: () => void;
  selectedAlbum: Album | null;
  openAlbum: (album: Album) => void;
  closeAlbum: () => void;
  selectedArtist: { name: string; id?: string; seed?: Artist } | null;
  openArtist: (name: string, id?: string, seed?: Artist) => void;
  closeArtist: () => void;

  // Player
  currentTrack: Track | null;
  queue: Track[];
  queueIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackMode: PlaybackSourceMode;
  musicKitStatus: MusicKitStatus;
  shuffle: boolean;
  repeatMode: RepeatMode;
  nowPlayingOpen: boolean;
  setNowPlayingOpen: (open: boolean) => void;
  playTrack: (track: Track, newQueue?: Track[]) => Promise<void>;
  togglePlayPause: () => void;
  playNext: () => void;
  playPrevious: () => void;
  seekTo: (seconds: number) => void;
  addToQueue: (track: Track) => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  connectAppleMusic: () => Promise<void>;
  logoutAppleMusic: () => Promise<void>;

  // Library
  library: LibraryState;
  isFavorite: (trackId: string) => boolean;
  toggleFavorite: (track: Track) => void;
  isArtistFollowed: (artistName: string) => boolean;
  toggleFollowArtist: (artist: Artist) => void;
  isAlbumSaved: (albumId: string) => boolean;
  toggleSaveAlbum: (album: Album) => void;
  createPlaylist: (name: string, initialTrack?: Track) => Playlist;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  markRadarSeen: () => void;
  clearHistory: () => void;
  isTrackOffline: (trackId: string) => boolean;
  downloadTrackOffline: (track: Track) => Promise<void>;
  deleteOfflineTrack: (trackId: string) => Promise<void>;

  // Modals & UI feedback
  playlistPickerTrack: Track | null;
  setPlaylistPickerTrack: (track: Track | null) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Auth & PWA
  user: AuthUserProfile | null;
  firebaseConfigured: boolean;
  swUpdateReady: boolean;
  applySwUpdate: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [requestedCountryCode, setRequestedCountryCode] = useState<string | null>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<Album | null>(null);
  const [selectedArtist, setSelectedArtist] = useState<{
    name: string;
    id?: string;
    seed?: Artist;
  } | null>(null);

  const [library, setLibrary] = useState<LibraryState>(() => loadLocalLibrary());
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [playlistPickerTrack, setPlaylistPickerTrack] = useState<Track | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(30);
  const [playbackMode, setPlaybackMode] = useState<PlaybackSourceMode>("preview");
  const [musicKitStatus, setMusicKitStatus] = useState<MusicKitStatus>("unconfigured");
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("off");
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);

  // PWA Service worker update state
  const [swWaiting, setSwWaiting] = useState<ServiceWorker | null>(null);

  const currentTrack =
    queueIndex >= 0 && queueIndex < queue.length ? queue[queueIndex] : null;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Persist library locally & sync to Firestore only for invited members
  const updateLibrary = useCallback(
    (updater: (prev: LibraryState) => LibraryState) => {
      setLibrary((prev) => {
        const next = updater(prev);
        saveLocalLibrary(next);
        if (user?.isInvited) {
          void saveCloudLibrary(user.uid, next).catch(() => {});
        }
        return next;
      });
    },
    [user]
  );

  // Init MusicKit if developer token configured
  useEffect(() => {
    void initMusicKit().then(setMusicKitStatus);
  }, []);

  // Init Firebase Auth listener & merge cloud library only if invited
  useEffect(() => {
    const unsub = subscribeAuth(async (profile) => {
      setUser(profile);
      if (profile && profile.isInvited) {
        try {
          const remote = await loadCloudLibrary(profile.uid);
          if (remote) {
            setLibrary((local) => {
              const merged = mergeLibraries(local, remote);
              saveLocalLibrary(merged);
              void saveCloudLibrary(profile.uid, merged).catch(() => {});
              return merged;
            });
          } else {
            const local = loadLocalLibrary();
            void saveCloudLibrary(profile.uid, local).catch(() => {});
          }
        } catch {
          // Offline fallback already handled locally
        }
      }
    });
    return () => unsub();
  }, []);

  // Register Service Worker update listener
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        if (reg.waiting) setSwWaiting(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (
              installing.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setSwWaiting(installing);
            }
          });
        });
      })
      .catch(() => {});
  }, []);

  const applySwUpdate = useCallback(() => {
    if (swWaiting) {
      swWaiting.postMessage({ type: "SKIP_WAITING" });
      window.location.reload();
    }
  }, [swWaiting]);

  // Core audio element setup
  useEffect(() => {
    const audio = new Audio();
    audio.preload = "metadata";
    audioRef.current = audio;

    const onTime = () => setCurrentTime(audio.currentTime || 0);
    const onMeta = () => setDuration(audio.duration || 30);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);

    return () => {
      audio.pause();
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
    };
  }, []);

  const recordHistory = useCallback(
    (track: Track) => {
      updateLibrary((prev) => ({
        ...prev,
        history: [
          { track, playedAt: new Date().toISOString() },
          ...prev.history.filter((h) => h.track.id !== track.id),
        ].slice(0, 60),
      }));
    },
    [updateLibrary]
  );

  const startPlaybackForTrack = useCallback(
    async (track: Track) => {
      const audio = audioRef.current;
      if (!audio) return;

      // Stop previous playback cleanly
      audio.pause();
      const mk = getMusicKitInstance();
      if (mk) {
        try {
          mk.stop();
        } catch {
          // ignore
        }
      }

      setCurrentTime(0);
      recordHistory(track);

      // Update Lock Screen / iOS Control Center metadata
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.title,
          artist: track.artistName,
          album: track.albumTitle || "MY MUSIC.",
          artwork: track.artworkUrl
            ? [{ src: track.artworkUrl, sizes: "600x600", type: "image/jpeg" }]
            : [],
        });
      }

      // 0. Offline legally cached audio (Audius / Jamendo permitted downloads)
      const offlineUrl = await getOfflineAudioUrl(track.id);
      if (offlineUrl) {
        setPlaybackMode("authorized-stream");
        setDuration(track.durationSec || 180);
        audio.src = offlineUrl;
        try {
          await audio.play();
          setIsPlaying(true);
          return;
        } catch {
          setIsPlaying(false);
          return;
        }
      }

      // 1. Authorized full-track playback via Apple MusicKit JS
      if (
        musicKitStatus === "authorized" &&
        (track.source === "itunes" || track.source === "apple-rss")
      ) {
        try {
          const started = await playFullTrackWithMusicKit(track.id);
          if (started) {
            setPlaybackMode("musickit");
            setDuration(track.durationSec || 180);
            setIsPlaying(true);
            return;
          }
        } catch {
          // Fall back to 30s legal preview below
        }
      }

      // 2. Authorized full-length open stream (Audius / Jamendo)
      if (track.streamUrl && track.isFullStream) {
        setPlaybackMode("authorized-stream");
        setDuration(track.durationSec || 180);
        audio.src = track.streamUrl;
        try {
          await audio.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
          showToast("Toca reproducir nuevamente para iniciar el stream autorizado.");
        }
        return;
      }

      // 3. Legal 30-second audio preview via iTunes / Deezer
      if (!track.previewUrl) {
        setPlaybackMode("preview");
        setIsPlaying(false);
        showToast("Esta pista no incluye audio reproducible aquí. Puedes abrirla en su fuente oficial.");
        return;
      }

      setPlaybackMode("preview");
      setDuration(30);
      audio.src = track.previewUrl;
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
        showToast("Toca reproducir nuevamente para iniciar el audio en este dispositivo.");
      }
    },
    [musicKitStatus, recordHistory, showToast]
  );

  const playNext = useCallback(() => {
    if (!queue.length) return;
    if (repeatMode === "one" && currentTrack) {
      void startPlaybackForTrack(currentTrack);
      return;
    }
    let nextIdx = queueIndex + 1;
    if (shuffle && queue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * queue.length);
      } while (nextIdx === queueIndex);
    } else if (nextIdx >= queue.length) {
      if (repeatMode === "all") {
        nextIdx = 0;
      } else {
        setIsPlaying(false);
        return;
      }
    }
    setQueueIndex(nextIdx);
    void startPlaybackForTrack(queue[nextIdx]);
  }, [currentTrack, queue, queueIndex, repeatMode, shuffle, startPlaybackForTrack]);

  const playPrevious = useCallback(() => {
    if (!queue.length) return;
    if (currentTime > 4 && audioRef.current) {
      audioRef.current.currentTime = 0;
      return;
    }
    const prevIdx = queueIndex > 0 ? queueIndex - 1 : queue.length - 1;
    setQueueIndex(prevIdx);
    void startPlaybackForTrack(queue[prevIdx]);
  }, [currentTime, queue, queueIndex, startPlaybackForTrack]);

  // Wire audio 'ended' + MediaSession action handlers
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const handleEnded = () => playNext();
    audio.addEventListener("ended", handleEnded);

    if ("mediaSession" in navigator) {
      navigator.mediaSession.setActionHandler("nexttrack", playNext);
      navigator.mediaSession.setActionHandler("previoustrack", playPrevious);
    }
    return () => {
      audio.removeEventListener("ended", handleEnded);
    };
  }, [playNext, playPrevious]);

  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[]) => {
      if (newQueue && newQueue.length > 0) {
        const idx = newQueue.findIndex((t) => t.id === track.id);
        setQueue(newQueue);
        setQueueIndex(idx >= 0 ? idx : 0);
      } else {
        const existingIdx = queue.findIndex((t) => t.id === track.id);
        if (existingIdx >= 0) {
          setQueueIndex(existingIdx);
        } else {
          const nextQueue = [track, ...queue];
          setQueue(nextQueue);
          setQueueIndex(0);
        }
      }
      await startPlaybackForTrack(track);
    },
    [queue, startPlaybackForTrack]
  );

  const togglePlayPause = useCallback(() => {
    if (!currentTrack) return;
    if (playbackMode === "musickit") {
      const mk = getMusicKitInstance();
      if (!mk) return;
      if (isPlaying) {
        mk.pause();
        setIsPlaying(false);
      } else {
        void mk.play().then(() => setIsPlaying(true));
      }
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
    } else if (audio.src) {
      void audio.play();
    } else {
      void startPlaybackForTrack(currentTrack);
    }
  }, [currentTrack, isPlaying, playbackMode, startPlaybackForTrack]);

  const seekTo = useCallback(
    (seconds: number) => {
      if (playbackMode === "musickit") {
        const mk = getMusicKitInstance();
        if (mk) void mk.seekToTime(seconds);
        setCurrentTime(seconds);
        return;
      }
      if (audioRef.current) {
        audioRef.current.currentTime = seconds;
        setCurrentTime(seconds);
      }
    },
    [playbackMode]
  );

  const addToQueue = useCallback(
    (track: Track) => {
      setQueue((prev) => {
        if (prev.some((t) => t.id === track.id)) return prev;
        return [...prev, track];
      });
      showToast(`Añadida a la cola: ${track.title}`);
    },
    [showToast]
  );

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeatMode = useCallback(
    () =>
      setRepeatMode((m) =>
        m === "off" ? "all" : m === "all" ? "one" : "off"
      ),
    []
  );

  const connectAppleMusic = useCallback(async () => {
    const next = await authorizeAppleMusic();
    setMusicKitStatus(next);
    if (next === "authorized") {
      showToast("Apple Music autorizado. Reproducción completa activa.");
    } else if (next === "unconfigured") {
      showToast("Falta configurar VITE_MUSICKIT_DEVELOPER_TOKEN para reproducción completa.");
    }
  }, [showToast]);

  const logoutAppleMusic = useCallback(async () => {
    const next = await disconnectAppleMusic();
    setMusicKitStatus(next);
    setPlaybackMode("preview");
    showToast("Sesión de Apple Music desconectada.");
  }, [showToast]);

  // Library helpers
  const isFavorite = useCallback(
    (trackId: string) => library.favorites.some((t) => t.id === trackId),
    [library.favorites]
  );

  const toggleFavorite = useCallback(
    (track: Track) => {
      const exists = library.favorites.some((t) => t.id === track.id);
      updateLibrary((prev) => ({
        ...prev,
        favorites: exists
          ? prev.favorites.filter((t) => t.id !== track.id)
          : [track, ...prev.favorites],
      }));
      showToast(exists ? "Eliminada de favoritos" : `Guardada en favoritos: ${track.title}`);
    },
    [library.favorites, showToast, updateLibrary]
  );

  const isArtistFollowed = useCallback(
    (artistName: string) =>
      library.followedArtists.some(
        (a) => a.name.toLowerCase() === artistName.trim().toLowerCase()
      ),
    [library.followedArtists]
  );

  const toggleFollowArtist = useCallback(
    (artist: Artist) => {
      const lower = artist.name.trim().toLowerCase();
      const exists = library.followedArtists.some(
        (a) => a.name.toLowerCase() === lower
      );
      updateLibrary((prev) => ({
        ...prev,
        followedArtists: exists
          ? prev.followedArtists.filter((a) => a.name.toLowerCase() !== lower)
          : [artist, ...prev.followedArtists],
      }));
      showToast(
        exists
          ? `Dejaste de seguir a ${artist.name}`
          : `Siguiendo a ${artist.name} · Activo en Radar Musical`
      );
    },
    [library.followedArtists, showToast, updateLibrary]
  );

  const isAlbumSaved = useCallback(
    (albumId: string) => library.savedAlbums.some((a) => a.id === albumId),
    [library.savedAlbums]
  );

  const toggleSaveAlbum = useCallback(
    (album: Album) => {
      const exists = library.savedAlbums.some((a) => a.id === album.id);
      updateLibrary((prev) => ({
        ...prev,
        savedAlbums: exists
          ? prev.savedAlbums.filter((a) => a.id !== album.id)
          : [album, ...prev.savedAlbums],
      }));
      showToast(exists ? "Álbum quitado de biblioteca" : `Álbum guardado: ${album.title}`);
    },
    [library.savedAlbums, showToast, updateLibrary]
  );

  const createPlaylist = useCallback(
    (name: string, initialTrack?: Track): Playlist => {
      const now = new Date().toISOString();
      const created: Playlist = {
        id: `pl-${Date.now()}`,
        name: name.trim() || "Nueva lista",
        createdAt: now,
        updatedAt: now,
        tracks: initialTrack ? [initialTrack] : [],
      };
      updateLibrary((prev) => ({
        ...prev,
        playlists: [created, ...prev.playlists],
      }));
      showToast(`Lista creada: ${created.name}`);
      return created;
    },
    [showToast, updateLibrary]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      updateLibrary((prev) => ({
        ...prev,
        playlists: prev.playlists.filter((p) => p.id !== playlistId),
      }));
      showToast("Lista eliminada");
    },
    [showToast, updateLibrary]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      updateLibrary((prev) => ({
        ...prev,
        playlists: prev.playlists.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.tracks.some((t) => t.id === track.id)) return pl;
          return {
            ...pl,
            updatedAt: new Date().toISOString(),
            tracks: [...pl.tracks, track],
          };
        }),
      }));
      showToast(`Añadida a la lista: ${track.title}`);
    },
    [showToast, updateLibrary]
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      updateLibrary((prev) => ({
        ...prev,
        playlists: prev.playlists.map((pl) =>
          pl.id === playlistId
            ? {
                ...pl,
                updatedAt: new Date().toISOString(),
                tracks: pl.tracks.filter((t) => t.id !== trackId),
              }
            : pl
        ),
      }));
    },
    [updateLibrary]
  );

  const markRadarSeen = useCallback(() => {
    updateLibrary((prev) => ({
      ...prev,
      lastRadarSeenAt: new Date().toISOString(),
    }));
  }, [updateLibrary]);

  const clearHistory = useCallback(() => {
    updateLibrary((prev) => ({ ...prev, history: [] }));
    showToast("Historial limpiado");
  }, [showToast, updateLibrary]);

  const isTrackOffline = useCallback(
    (trackId: string) =>
      Boolean(library.offlineTracks?.some((entry) => entry.track.id === trackId)),
    [library.offlineTracks]
  );

  const downloadTrackOffline = useCallback(
    async (track: Track) => {
      try {
        const record = await saveTrackOfflineAuthorized(track);
        updateLibrary((prev) => ({
          ...prev,
          offlineTracks: [
            record,
            ...(prev.offlineTracks || []).filter((e) => e.track.id !== track.id),
          ],
        }));
        showToast(`Guardada offline (${record.licenseName}): ${track.title}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Descarga offline no permitida.");
      }
    },
    [showToast, updateLibrary]
  );

  const deleteOfflineTrack = useCallback(
    async (trackId: string) => {
      await removeTrackOffline(trackId);
      updateLibrary((prev) => ({
        ...prev,
        offlineTracks: (prev.offlineTracks || []).filter((e) => e.track.id !== trackId),
      }));
      showToast("Pista eliminada del almacenamiento offline.");
    },
    [showToast, updateLibrary]
  );

  const openAlbum = useCallback((album: Album) => {
    setSelectedArtist(null);
    setSelectedAlbum(album);
  }, []);

  const closeAlbum = useCallback(() => setSelectedAlbum(null), []);

  const openArtist = useCallback((name: string, id?: string, seed?: Artist) => {
    setSelectedAlbum(null);
    setSelectedArtist({ name, id, seed });
  }, []);

  const closeArtist = useCallback(() => setSelectedArtist(null), []);

  const openExploreCountry = useCallback((code: string) => {
    setRequestedCountryCode(code);
    setActiveTab("explore");
  }, []);

  const clearRequestedCountry = useCallback(() => setRequestedCountryCode(null), []);

  const value = useMemo<AppContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      requestedCountryCode,
      openExploreCountry,
      clearRequestedCountry,
      selectedAlbum,
      openAlbum,
      closeAlbum,
      selectedArtist,
      openArtist,
      closeArtist,
      currentTrack,
      queue,
      queueIndex,
      isPlaying,
      currentTime,
      duration,
      playbackMode,
      musicKitStatus,
      shuffle,
      repeatMode,
      nowPlayingOpen,
      setNowPlayingOpen,
      playTrack,
      togglePlayPause,
      playNext,
      playPrevious,
      seekTo,
      addToQueue,
      toggleShuffle,
      cycleRepeatMode,
      connectAppleMusic,
      logoutAppleMusic,
      library,
      isFavorite,
      toggleFavorite,
      isArtistFollowed,
      toggleFollowArtist,
      isAlbumSaved,
      toggleSaveAlbum,
      createPlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      markRadarSeen,
      clearHistory,
      isTrackOffline,
      downloadTrackOffline,
      deleteOfflineTrack,
      playlistPickerTrack,
      setPlaylistPickerTrack,
      authModalOpen,
      setAuthModalOpen,
      toastMessage,
      showToast,
      user,
      firebaseConfigured: isFirebaseConfigured(),
      swUpdateReady: Boolean(swWaiting),
      applySwUpdate,
    }),
    [
      activeTab,
      requestedCountryCode,
      openExploreCountry,
      clearRequestedCountry,
      selectedAlbum,
      openAlbum,
      closeAlbum,
      selectedArtist,
      openArtist,
      closeArtist,
      currentTrack,
      queue,
      queueIndex,
      isPlaying,
      currentTime,
      duration,
      playbackMode,
      musicKitStatus,
      shuffle,
      repeatMode,
      nowPlayingOpen,
      playTrack,
      togglePlayPause,
      playNext,
      playPrevious,
      seekTo,
      addToQueue,
      toggleShuffle,
      cycleRepeatMode,
      connectAppleMusic,
      logoutAppleMusic,
      library,
      isFavorite,
      toggleFavorite,
      isArtistFollowed,
      toggleFollowArtist,
      isAlbumSaved,
      toggleSaveAlbum,
      createPlaylist,
      deletePlaylist,
      addTrackToPlaylist,
      removeTrackFromPlaylist,
      markRadarSeen,
      clearHistory,
      isTrackOffline,
      downloadTrackOffline,
      deleteOfflineTrack,
      playlistPickerTrack,
      authModalOpen,
      toastMessage,
      showToast,
      user,
      swWaiting,
      applySwUpdate,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
