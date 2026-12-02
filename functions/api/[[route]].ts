interface PagesContext {
  request: Request;
  params: {
    route?: string[];
  };
}

const PROVIDERS: Record<string, { base: string; ttl: number }> = {
  itunes: { base: "https://itunes.apple.com", ttl: 300 },
  "apple-rss": { base: "https://rss.applemarketingtools.com", ttl: 900 },
  deezer: { base: "https://api.deezer.com", ttl: 300 },
  musicbrainz: { base: "https://musicbrainz.org/ws/2", ttl: 1800 },
};

/**
 * Cloudflare Pages Function catch-all proxy for official/public music catalog APIs.
 * Adds consistent CORS headers and edge cache control without exposing private keys.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, params } = context;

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

  const routeSegments = params.route || [];
  const providerKey = routeSegments[0];
  const provider = providerKey ? PROVIDERS[providerKey] : undefined;

  if (!provider) {
    return new Response(JSON.stringify({ error: "Unknown catalog provider" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const subPath = routeSegments.slice(1).join("/");
  const incomingUrl = new URL(request.url);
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
    headers.set("Content-Type", upstream.headers.get("Content-Type") || "application/json; charset=utf-8");
    headers.set("Access-Control-Allow-Origin", "*");
    headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
    headers.set("Cache-Control", `public, max-age=${provider.ttl}, s-maxage=${provider.ttl}`);

    return new Response(body, {
      status: upstream.status,
      headers,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upstream catalog unavailable";
    return new Response(JSON.stringify({ error: "Catalog proxy error", details: message }), {
      status: 502,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
      },
    });
  }
}
