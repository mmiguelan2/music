import { handleCatalogProxy } from "./functions/api/catalogProxy";

interface WorkerEnv {
  ASSETS: {
    fetch: (request: Request) => Promise<Response>;
  };
}

/**
 * Cloudflare Worker entrypoint serving Vite SPA assets and /api/* catalog proxy.
 */
export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const segments = url.pathname
        .replace(/^\/api\/?/, "")
        .split("/")
        .filter(Boolean);
      return handleCatalogProxy(request, segments);
    }
    return env.ASSETS.fetch(request);
  },
};
