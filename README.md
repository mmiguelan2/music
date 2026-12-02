# MY MUSIC.

Aplicación musical web y PWA instalable en iPhone, construida con **React + TypeScript + Vite**, inspirada en la presentación editorial oscura de Apple Music con identidad propia.

## Funciones implementadas
- **Inicio**: Novedades musicales, álbumes recientes, artistas destacados con fotografías reales, lanzamientos populares y recomendaciones.
- **Explorar (Géneros y Países)**: Reguetón, trap latino, hip-hop, R&B, pop, electrónica, house, techno, regional mexicano, salsa, bachata, rock & alternativo y afrobeats; más listas de Puerto Rico, Colombia, México, Estados Unidos, España, Argentina, Brasil, República Dominicana, Chile y Reino Unido.
- **Buscar**: Búsqueda en tiempo real separada por Artistas, Canciones, Álbumes, EP y Sencillos.
- **Mi Biblioteca**: Favoritos, artistas seguidos, álbumes guardados, listas personalizadas e historial, con respaldo local inmediato y sincronización en la nube mediante Firebase independiente.
- **Radar Musical**: Detección de lanzamientos recientes de artistas seguidos (iniciando con **Bad Bunny**, **Álvaro Díaz** y **Fuerza Regida**).
- **Mi DJ**: Generador inteligente de sesiones musicales en tres actos (*Apertura*, *Clímax* y *Cierre*) según género, país, artista, ambiente y duración.
- **Reproductor autorizado**: Reproducción legal de vistas previas oficiales de 30s (`iTunes / Deezer`) con distintivo visible y arquitectura lista para **Apple MusicKit JS v3** (`VITE_MUSICKIT_DEVELOPER_TOKEN`) para pistas completas autorizadas sin descargas ni evasión de suscripciones.

## Desarrollo local
```bash
npm install
npm run dev
```

## Pruebas y compilación
```bash
npm run test:unit
npm run build
npm run test:e2e
```

## Configuración de Firebase independiente (NO reutilizar COMFORT)
1. Crea un proyecto nuevo en [Firebase Console](https://console.firebase.google.com/) exclusivo para `my-music`.
2. Activa **Authentication** (Correo/contraseña y Google) y **Cloud Firestore**.
3. Despliega las reglas de seguridad de `firestore.rules`.
4. Copia `.env.example` a `.env` y rellena las variables `VITE_FIREBASE_*` y `VITE_ADMIN_EMAIL`.

## Despliegue automático (GitHub + Cloudflare Pages)
1. Sube este repositorio a GitHub (`my-music`).
2. En **Cloudflare Pages**, conecta el repositorio de GitHub:
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Environment variables**: añade las mismas `VITE_FIREBASE_*`, `VITE_ADMIN_EMAIL` y opcionalmente `VITE_MUSICKIT_DEVELOPER_TOKEN`.
3. Las actualizaciones de código se publican automáticamente en Cloudflare Pages al hacer push a `main`.
4. El catálogo y el Radar se actualizan de forma independiente cada 6 horas mediante `.github/workflows/catalog-sync.yml` (`scripts/sync-catalog.mjs` -> `public/data/catalog-snapshot.json`).
