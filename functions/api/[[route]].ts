import { handleCatalogProxy } from "./catalogProxy";

interface PagesContext {
  request: Request;
  params: {
    route?: string[];
  };
}

/**
 * Cloudflare Pages Function catch-all proxy for official/public music catalog APIs.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  return handleCatalogProxy(context.request, context.params.route || []);
}
