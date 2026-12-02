# MY MUSIC.

Aplicación musical web y PWA instalable en iPhone, construida con **React + TypeScript + Vite**, inspirada en la presentación editorial oscura de Apple Music con identidad propia y nuevo emblema **VE**.

## Funciones implementadas
- **Inicio y Música Latina**: Prioridad editorial para **Venezuela**, **Colombia** y **México**, novedades musicales, álbumes recientes, artistas destacados con fotografías reales, lanzamientos populares, descubrimiento independiente (Audius) y recomendaciones.
- **Explorar (Géneros y Países)**: Reguetón, trap latino, pop latino, salsa, bachata, merengue, dembow, vallenato, champeta, música llanera/joropo, regional mexicano, corridos tumbados, banda, norteño, cumbia, rock en español, música independiente y escenas globales; más 14 territorios con diferenciación clara entre *Ranking oficial* y *Descubrimiento por escena*.
- **Buscar multifuente**: Búsqueda unificada en **Apple/iTunes**, **Deezer**, **Audius** y **Jamendo** (cuando está configurado en servidor), con filtros por tipo, país, género y proveedor, deduplicación normalizada y tolerancia a fallos por proveedor.
- **Mi Biblioteca y Offline autorizado**: Favoritos, artistas seguidos, álbumes guardados, listas personalizadas, historial, Radar Musical y descargas offline únicamente cuando la licencia del proveedor lo autoriza expresamente.
- **Mi DJ**: Generador inteligente de sesiones en tres actos (*Apertura*, *Clímax* y *Cierre*).
- **Reproductor autorizado**: Vistas previas oficiales de 30s (`iTunes / Deezer`), streams completos autorizados (`Audius / Jamendo`) y soporte para **Apple MusicKit JS v3** (`VITE_MUSICKIT_DEVELOPER_TOKEN`).
- **Acceso solo por invitación (Firebase independiente)**: Autenticación sin registro público, validando `admins/{email}`, `members/{uid}` e `invites/{email}` directamente contra Firestore y `firestore.rules`.

## Desarrollo y pruebas
```bash
npm ci
npm run test:unit
npm run build
npm run test:e2e
```

## Variables y secretos
- **Cliente (`VITE_*` en `.env` y Cloudflare):** `VITE_FIREBASE_*`, `VITE_ADMIN_EMAIL`, `VITE_APP_NAME` y opcional `VITE_MUSICKIT_DEVELOPER_TOKEN`.
- **Servidor (Cloudflare Secret, NUNCA en `VITE_*`):** `JAMENDO_CLIENT_ID` opcional para habilitar búsqueda y streaming Creative Commons de Jamendo en `/api/jamendo/*`.

## Despliegue y catálogo automático
- **Cloudflare Workers + Assets (`wrangler.jsonc` + `worker.ts`) y Pages (`functions/api/[[route]].ts`):** sirve la PWA (`dist/`) y el proxy edge `/api/*`.
- **Actualización programada:** `.github/workflows/catalog-sync.yml` ejecuta `scripts/sync-catalog.mjs` cada 3 horas para actualizar `public/data/catalog-snapshot.json`.
