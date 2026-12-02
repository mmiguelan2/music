import type { Artist, CountryDefinition, DjMoodId, GenreDefinition } from "../types/music";

/**
 * Initial followed artists requested for Release Radar and Home spotlight.
 */
export const INITIAL_FOLLOWED_ARTISTS: Artist[] = [
  {
    id: "1126808565",
    name: "Bad Bunny",
    genre: "Urbano Latino",
    countryHint: "Puerto Rico",
    appleMusicUrl: "https://music.apple.com/us/artist/bad-bunny/1126808565",
    source: "curated",
  },
  {
    id: "564262272",
    name: "Álvaro Díaz",
    genre: "Urbano Latino",
    countryHint: "Puerto Rico",
    appleMusicUrl: "https://music.apple.com/us/artist/%C3%A1lvaro-d%C3%ADaz/564262272",
    source: "curated",
  },
  {
    id: "1293700068",
    name: "Fuerza Regida",
    genre: "Regional Mexicano",
    countryHint: "México / EE. UU.",
    appleMusicUrl: "https://music.apple.com/us/artist/fuerza-regida/1293700068",
    source: "curated",
  },
];

export const FEATURED_ARTIST_SEEDS = [
  "Bad Bunny",
  "Álvaro Díaz",
  "Fuerza Regida",
  "Rauw Alejandro",
  "Feid",
  "KAROL G",
  "Peso Pluma",
  "Myke Towers",
  "Quevedo",
  "Kendrick Lamar",
  "SZA",
  "Fred again..",
];

export const GENRES: GenreDefinition[] = [
  {
    id: "reggaeton",
    name: "Reguetón",
    subtitle: "Perreo clásico, neo-perreo y hits urbanos",
    query: "reggaeton perreo urbano latino",
    deezerGenreId: 122,
    accentFrom: "#38101c",
    accentTo: "#131317",
  },
  {
    id: "trap-latino",
    name: "Trap latino",
    subtitle: "808s oscuros, barras y nueva ola",
    query: "trap latino",
    deezerGenreId: 116,
    accentFrom: "#281430",
    accentTo: "#121216",
  },
  {
    id: "hip-hop",
    name: "Hip-hop",
    subtitle: "Rap global, boom bap y trap",
    query: "hip hop rap",
    deezerGenreId: 116,
    accentFrom: "#2d1d12",
    accentTo: "#121216",
  },
  {
    id: "rnb",
    name: "R&B",
    subtitle: "Soul contemporáneo, alt-R&B y nocturno",
    query: "r&b soul",
    deezerGenreId: 165,
    accentFrom: "#19213a",
    accentTo: "#121216",
  },
  {
    id: "pop",
    name: "Pop",
    subtitle: "Éxitos globales y pop alternativo",
    query: "pop hits",
    deezerGenreId: 132,
    accentFrom: "#361528",
    accentTo: "#121216",
  },
  {
    id: "electronica",
    name: "Electrónica",
    subtitle: "Synth, club futurista y downtempo",
    query: "electronic dance",
    deezerGenreId: 106,
    accentFrom: "#102b36",
    accentTo: "#121216",
  },
  {
    id: "house",
    name: "House",
    subtitle: "Deep house, afro house y tech house",
    query: "deep house afro house",
    deezerGenreId: 113,
    accentFrom: "#132c27",
    accentTo: "#121216",
  },
  {
    id: "techno",
    name: "Techno",
    subtitle: "Melodic techno, club industrial y peak time",
    query: "melodic techno",
    deezerGenreId: 106,
    accentFrom: "#1e202b",
    accentTo: "#111114",
  },
  {
    id: "regional-mexicano",
    name: "Regional mexicano",
    subtitle: "Corridos tumbados, sierreño y banda",
    query: "regional mexicano corridos tumbados",
    deezerGenreId: 65,
    accentFrom: "#2d2412",
    accentTo: "#121216",
  },
  {
    id: "salsa",
    name: "Salsa",
    subtitle: "Salsa brava, romántica y descarga",
    query: "salsa musica tropical",
    deezerGenreId: 197,
    accentFrom: "#361813",
    accentTo: "#121216",
  },
  {
    id: "bachata",
    name: "Bachata",
    subtitle: "Bachata moderna, clásica y caribeña",
    query: "bachata",
    deezerGenreId: 197,
    accentFrom: "#2a1627",
    accentTo: "#121216",
  },
  {
    id: "rock-alternativo",
    name: "Rock & Alternativo",
    subtitle: "Indie, rock en español y alternativo",
    query: "rock alternativo indie",
    deezerGenreId: 152,
    accentFrom: "#23252c",
    accentTo: "#121216",
  },
  {
    id: "afrobeats",
    name: "Afrobeats",
    subtitle: "Amapiano, afropop y ritmos globales",
    query: "afrobeats amapiano",
    deezerGenreId: 2,
    accentFrom: "#242c15",
    accentTo: "#121216",
  },
];

export const COUNTRIES: CountryDefinition[] = [
  {
    code: "PR",
    rssCode: "us",
    name: "Puerto Rico",
    regionLabel: "Caribe · Escena urbana",
    accentQuery: "puerto rico reggaeton bad bunny alvaro diaz rauw",
  },
  {
    code: "CO",
    rssCode: "co",
    name: "Colombia",
    regionLabel: "Andina & Caribe",
    accentQuery: "colombia feid karol g j balvin blessd",
  },
  {
    code: "MX",
    rssCode: "mx",
    name: "México",
    regionLabel: "Norteamérica Latina",
    accentQuery: "mexico fuerza regida peso pluma natanael cano",
  },
  {
    code: "US",
    rssCode: "us",
    name: "Estados Unidos",
    regionLabel: "Global Charts",
    accentQuery: "usa billboard top hits hip hop pop",
  },
  {
    code: "ES",
    rssCode: "es",
    name: "España",
    regionLabel: "Europa · Urbano & Pop",
    accentQuery: "espana quevedo rosalia c tangana saiko",
  },
  {
    code: "AR",
    rssCode: "ar",
    name: "Argentina",
    regionLabel: "Cono Sur · Trap & Pop",
    accentQuery: "argentina duki bizarrap emilia milo j",
  },
  {
    code: "BR",
    rssCode: "br",
    name: "Brasil",
    regionLabel: "Funk, Sertanejo & Pop",
    accentQuery: "brasil funk anitta matue",
  },
  {
    code: "DO",
    rssCode: "do",
    name: "República Dominicana",
    regionLabel: "Dembow & Bachata",
    accentQuery: "republica dominicana dembow el alfa romeo santos",
  },
  {
    code: "CL",
    rssCode: "cl",
    name: "Chile",
    regionLabel: "Urbano Chileno",
    accentQuery: "chile cris mj floyymenor young cister",
  },
  {
    code: "GB",
    rssCode: "gb",
    name: "Reino Unido",
    regionLabel: "UK Garage, Rap & House",
    accentQuery: "uk electronic fred again central cee",
  },
];

export const DJ_MOODS: Array<{
  id: DjMoodId;
  label: string;
  hint: string;
  queryBoost: string;
}> = [
  {
    id: "party",
    label: "Fiesta nocturna",
    hint: "Ritmo alto, bajos potentes y cero pausas",
    queryBoost: "party club hits",
  },
  {
    id: "chill",
    label: "Chill & Late Night",
    hint: "Atmósfera nocturna, R&B y beats suaves",
    queryBoost: "chill late night",
  },
  {
    id: "workout",
    label: "Entrenamiento",
    hint: "Alta energía constante para entrenar",
    queryBoost: "workout energy",
  },
  {
    id: "roadtrip",
    label: "Roadtrip",
    hint: "Himnos para carretera y vibra abierta",
    queryBoost: "roadtrip hits",
  },
  {
    id: "focus",
    label: "Concentración",
    hint: "Electrónica sutil, groove y fluidez",
    queryBoost: "instrumental electronic chill",
  },
  {
    id: "romantic",
    label: "Romántico / Lento",
    hint: "Bachata, R&B y reguetón melódico",
    queryBoost: "romantico slow",
  },
];
