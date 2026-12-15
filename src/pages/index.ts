import type { APIRoute } from "astro";
import { negotiateLocale } from "../lib/i18n/locales.ts";

// La raíz no es contenido: negocia el idioma y redirige (DOC-10 §3A). Nunca se guarda en caché compartida.
export const prerender = false;

export const GET: APIRoute = ({ request, cookies }) =>
  new Response(null, {
    status: 307,
    headers: {
      Location: `/${negotiateLocale(cookies.get("portfolio_locale")?.value, request.headers.get("accept-language"))}`,
      "Cache-Control": "private, no-store",
      Vary: "Cookie, Accept-Language",
    },
  });
