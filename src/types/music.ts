export type ReleaseFormat = "album" | "ep" | "single";

export type PlaybackSourceMode = "preview" | "musickit" | "authorized-stream";

export type MusicSourceProvider =
  | "itunes"
  | "deezer"
  | "apple-rss"
  | "audius"
  | "jamendo";

export interface Track {
  id: string;
  title: string;
  artistName: string;
  artistId?: string;
  albumId?: string;
  albumTitle?: string;
  artworkUrl: string;
  previewUrl?: string;
  streamUrl?: string;
  downloadUrl?: string;
  downloadAllowed?: boolean;
  licenseName?: string;
  isFullStream?: boolean;
  durationSec: number;
  releaseDate?: string;
  genre?: string;
  countryCode?: string;
  explicit?: boolean;
  trackNumber?: number;
  appleMusicUrl?: string;
  deezerUrl?: string;
  externalUrl?: string;
  source: MusicSourceProvider;
}

export interface Album {
  id: string;
  title: string;
  artistName: string;
  artistId?: string;
  artworkUrl: string;
  releaseDate?: string;
  genre?: string;
  trackCount?: number;
  format: ReleaseFormat;
  explicit?: boolean;
  appleMusicUrl?: string;
  externalUrl?: string;
  source: MusicSourceProvider;
}

export interface Artist {
  id: string;
  name: string;
  photoUrl?: string;
  genre?: string;
  countryHint?: string;
  appleMusicUrl?: string;
  externalUrl?: string;
  deezerId?: string;
  followersCount?: number;
  source: MusicSourceProvider | "curated";
}

export interface ArtistDetail {
  artist: Artist;
  bio?: string;
  topTracks: Track[];
  albums: Album[];
  epsAndSingles: Album[];
  musicBrainzInfo?: {
    country?: string;
    disambiguation?: string;
    tags?: string[];
  };
}

export interface AlbumDetail {
  album: Album;
  tracks: Track[];
}

export interface RadarRelease {
  id: string;
  album: Album;
  artistName: string;
  isRecent: boolean;
  isUnseen: boolean;
  daysAgo: number | null;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  tracks: Track[];
}

export interface HistoryEntry {
  track: Track;
  playedAt: string;
}

export interface OfflineTrackRecord {
  track: Track;
  savedAt: string;
  licenseName: string;
  attribution: string;
}

export interface LibraryState {
  favorites: Track[];
  followedArtists: Artist[];
  savedAlbums: Album[];
  playlists: Playlist[];
  history: HistoryEntry[];
  offlineTracks?: OfflineTrackRecord[];
  lastRadarSeenAt?: string;
}

export interface GenreDefinition {
  id: string;
  name: string;
  subtitle: string;
  query: string;
  deezerGenreId?: number;
  accentFrom: string;
  accentTo: string;
}

export interface CountryDefinition {
  code: string;
  rssCode: string;
  name: string;
  regionLabel: string;
  accentQuery: string;
  priorityLatin?: boolean;
}

export interface CountryChartsResult {
  albums: Album[];
  tracks: Track[];
  providerLabel: string;
  isOfficialChart: boolean;
  updatedAt: string;
}

export interface ProviderStatusEntry {
  ok: boolean;
  count: number;
  note?: string;
}

export interface MultiSearchResponse {
  artists: Artist[];
  tracks: Track[];
  albums: Album[];
  eps: Album[];
  singles: Album[];
  providerStatus: Record<string, ProviderStatusEntry>;
  updatedAt: string;
}

export type DjMoodId =
  | "party"
  | "chill"
  | "workout"
  | "roadtrip"
  | "focus"
  | "romantic";

export interface DjRequest {
  genreId: string;
  countryCode: string;
  artistQuery: string;
  mood: DjMoodId;
  durationMinutes: 15 | 30 | 45 | 60;
}

export interface DjPhaseTrack {
  track: Track;
  phase: "Apertura" | "Clímax" | "Cierre";
  cueNote: string;
}

export interface DjSession {
  id: string;
  title: string;
  subtitle: string;
  createdAt: string;
  targetMinutes: number;
  actualMinutes: number;
  items: DjPhaseTrack[];
}

export interface CatalogSnapshot {
  updatedAt: string;
  source: string;
  featuredArtists: Artist[];
  newReleases: Album[];
  popularAlbums: Album[];
  popularTracks: Track[];
  radarReleases: RadarRelease[];
  countryHighlights: Record<
    string,
    {
      albums: Album[];
      tracks: Track[];
      providerLabel?: string;
      isOfficialChart?: boolean;
    }
  >;
}

export interface AuthUserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAdmin: boolean;
  isInvited: boolean;
}
