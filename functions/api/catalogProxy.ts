export interface ProxyEnv {
  JAMENDO_CLIENT_ID?: string;
}

const PROVIDERS: Record<string, { base: string; ttl: number }> = {
  itunes: { base: "https://itunes.apple.com", ttl: 300 },
  "apple-rss": { base: "https://rss.applemarketingtools.com", ttl: 900 },
  deezer: { base: "https://api.deezer.com", ttl: 300 },
  audius: { base: "https://api.audius.co/v1", ttl: 300 },
  musicbrainz: { base: "https://musicbrainz.org/ws/2", ttl: 1800 },
};

/**
 * Shared edge proxy handler for official/public music catalog APIs.
 * Supports iTunes, Apple RSS, Deezer, Audius, MusicBrainz, and optional Jamendo
 * (using server-only JAMENDO_CLIENT_ID secret, never exposed to client).
 */
export async function handleCatalogProxy(
  request: Request,
  routeSegments: string[],
  env: ProxyEnv = {}
): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const providerKey = routeSegments[0];
  const subPath = routeSegments.slice(1).join("/");
  const incomingUrl = new URL(request.url);

  // Jamendo requires a server-side client_id configured in Cloudflare Secrets
  if (providerKey === "jamendo") {
    const clientId = env.JAMENDO_CLIENT_ID?.trim();
    if (!clientId) {
      return new Response(
        JSON.stringify({
          configured: false,
          results: [],
          message: "JAMENDO_CLIENT_ID no configurado en el servidor.",
        }),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "public, max-age=120",
          },
        }
      );
    }
    const target = new URL(`https://api.jamendo.com/v3.0/${subPath}`);
    incomingUrl.searchParams.forEach((value, key) => {
      if (key !== "client_id") target.searchParams.set(key, value);
    });
    target.searchParams.set("client_id", clientId);
    target.searchParams.set("format", "json");

    try {
      const upstream = await fetch(target.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "MY-MUSIC-PWA/1.0 (contact@mymusic.app)",
        },
      });
      const body = await upstream.arrayBuffer();
      return new Response(body, {
        status: upstream.status,
        headers: {
          "Content-Type":
            upstream.headers.get("Content-Type") || "application/json; charset=utf-8",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=300, s-maxage=300",
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Jamendo unavailable";
      return new Response(JSON.stringify({ error: "Jamendo proxy error", details: message }), {
        status: 502,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      });
    }
  }

  const provider = providerKey ? PROVIDERS[providerKey] : undefined;

  if (!provider) {
    return new Response(JSON.stringify({ error: "Unknown catalog provider" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const targetUrl = `${provider.base}/${subPath}${incomingUrl.search}`;

  try {
    const upstream = await fetch(targetUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "MY-MUSIC-PWA/1.0 (contact@mymusic.app)",
      },
    });

    const body = await upstream.arrayBuffer();
    const headers = new Headers();
    headers.set(
      "Content-Type",
      upstream.headers.get("Content-Type") || "application/json; charset=utf-8"
    );
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    headers.set(
      "Cache-Control",
      `public, max-age=${provider.ttl}, s-maxage=${provider.ttl}`
    );

    return new Response(body, {
      status: upstream.status,
      headers,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Upstream catalog unavailable";
    return new Response(
      JSON.stringify({ error: "Catalog proxy error", details: message }),
      {
        status: 502,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  }
}
