import { handleCatalogProxy, type ProxyEnv } from "./catalogProxy";

interface PagesContext {
  request: Request;
  env?: ProxyEnv;
  params: {
    route?: string[];
  };
}

/**
 * Cloudflare Pages Function catch-all proxy for official/public music catalog APIs.
 */
export async function onRequest(context: PagesContext): Promise<Response> {
  return handleCatalogProxy(context.request, context.params.route || [], context.env);
}
