export type ReleaseFormat = "album" | "ep" | "single";

export type PlaybackSourceMode = "preview" | "musickit";

export interface Track {
  id: string;
  title: string;
  artistName: string;
  artistId?: string;
  albumId?: string;
  albumTitle?: string;
  artworkUrl: string;
  previewUrl?: string;
  durationSec: number;
  releaseDate?: string;
  genre?: string;
  explicit?: boolean;
  trackNumber?: number;
  appleMusicUrl?: string;
  deezerUrl?: string;
  source: "itunes" | "deezer" | "apple-rss";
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
  source: "itunes" | "deezer" | "apple-rss";
}

export interface Artist {
  id: string;
  name: string;
  photoUrl?: string;
  genre?: string;
  countryHint?: string;
  appleMusicUrl?: string;
  deezerId?: string;
  followersCount?: number;
  source: "itunes" | "deezer" | "curated";
}

export interface ArtistDetail {
  artist: Artist;
  bio?: string;
  topTracks: Track[];
  albums: Album[];
  epsAndSingles: Album[];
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

export interface LibraryState {
  favorites: Track[];
  followedArtists: Artist[];
  savedAlbums: Album[];
  playlists: Playlist[];
  history: HistoryEntry[];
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
  countryHighlights: Record<string, { albums: Album[]; tracks: Track[] }>;
}

export interface AuthUserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAdmin: boolean;
}
