import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAdminEmail, isAdminPath } from "@/lib/admin-gate";
import { DEMO_COOKIE, env, isSupabaseConfigured } from "@/lib/config";
import { LANG_COOKIE, LANG_COOKIE_MAX_AGE, LANG_PARAM, isLang } from "@/lib/i18n";
import { isUnknownTour, parseTourSlugs } from "@/lib/tour-paths";

/** Bygd inn ved bygging fra `next.config.ts` (`env`). */
const TOUR_SLUGS = parseTourSlugs(process.env.TOUR_SLUGS);

/** Promotes `?lang=` into the `tk_lang` cookie and redirects to the same URL
 *  without the parameter. This is what the language switcher links hit: the
 *  choice persists, the address bar stays clean, and `/kart?lang=en` remains a
 *  shareable entry point into the English site. */
function languageRedirect(request: NextRequest): NextResponse | null {
  /* Pages only. `?lang=` is a reader-facing switch, and answering an API call
     with a redirect plus a cookie is not what a caller asked for — it silently
     swallowed `/api/skredvarsel?...&lang=no`, which never reached its handler
     at all. Route handlers read the language off the query themselves. */
  if (request.nextUrl.pathname.startsWith("/api/")) return null;

  const requested = request.nextUrl.searchParams.get(LANG_PARAM);
  if (!isLang(requested)) return null;

  /* Next prefetches `<Link>` targets speculatively, and the switcher renders one
     link per language. Honouring `?lang=` on a prefetch therefore set the cookie
     for a language nobody clicked — with both links prefetched on sight,
     whichever response landed last silently won. A speculative fetch must not
     change a stored preference, so prefetches fall through and just render. */
  if (request.headers.get("next-router-prefetch")) return null;

  const url = request.nextUrl.clone();
  url.searchParams.delete(LANG_PARAM);
  const response = NextResponse.redirect(url);
  response.cookies.set(LANG_COOKIE, requested, {
    path: "/",
    maxAge: LANG_COOKIE_MAX_AGE,
    sameSite: "lax",
  });
  return response;
}

/** Forwards a stray auth `?code=` to `/auth/callback`.
 *
 *  Supabase does not always use the `redirect_to` it is handed. If that URL is
 *  missing from the Redirect URLs allow-list, it silently substitutes the
 *  project's **Site URL** — and that field is normally a bare domain with no
 *  path, so the browser arrives at `/?code=…` instead of `/auth/callback?code=…`.
 *  The landing page has no idea what to do with a code, so sign-in dead-ends on
 *  a page that looks perfectly normal and simply is not signed in.
 *
 *  Catching it here costs nothing and makes a bare Site URL a working
 *  configuration rather than a silent failure. It is a safety net, not a
 *  substitute for the allow-list: if `redirect_to` is rejected, Supabase also
 *  drops the `next` we asked for, so the visitor lands on the default page
 *  rather than the one they were heading to.
 */
function strayAuthCode(request: NextRequest): NextResponse | null {
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/auth/callback") return null;
  if (!searchParams.has("code") && !searchParams.has("error")) return null;

  const url = request.nextUrl.clone();
  url.pathname = "/auth/callback";
  return NextResponse.redirect(url);
}

/** Keeps the Supabase auth cookie fresh on every navigation. In demo mode
 *  (no keys) this is a pass-through — nothing to refresh, nothing to crash on.
 *
 *  Dette er den ene tingen som står foran hver eneste sidevisning, så det den
 *  koster, koster den overalt. Den kostet en rundtur til auth-serveren:
 *  `getUser()` spør alltid over nettet, og ingenting ble sendt til leseren før
 *  svaret var inne. `getClaims()` svarer på det samme — er dette tokenet ekte og
 *  gyldig — ved å kontrollere signaturen lokalt mot prosjektets JWKS, og går
 *  bare på nettet når sesjonen faktisk må fornyes. Se `lib/access.ts`, som gjør
 *  det samme byttet på sidesida.
 *
 *  Fornyelsen må skje nettopp her og ikke i sida: en serverkomponent kan ikke
 *  skrive informasjonskapsler, så et token som fornyes der blir aldri lagret.
 *  `getClaims()` fornyer selv når tokenet nærmer seg utløp, og `setAll` under
 *  fanger det opp. */
/** `/tur/<slug>` for en tur som ikke finnes: et ekte 404.
 *
 *  Sida selv kan ikke gi det. `/tur/[slug]` ligger under rot-`loading.tsx`, så
 *  svaret strømmes, og statuslinja er sendt med `200` før sida har slått opp
 *  slug-en — `notFound()` bytter bare ut kroppen. Det gjelder `generateMetadata`
 *  også, i Next 16 (se `docs/seo.md`). Her er ingenting sendt ennå.
 *
 *  Omskrivingen går til en adresse ingen rute svarer på. Den får Nexts vanlige
 *  404-behandling — `app/not-found.tsx` og status 404 — mens adresselinja
 *  beholder det leseren skrev. */
function unknownTour(request: NextRequest): NextResponse | null {
  if (!isUnknownTour(request.nextUrl.pathname, TOUR_SLUGS)) return null;
  const url = request.nextUrl.clone();
  url.pathname = "/_tur-finnes-ikke";
  return NextResponse.rewrite(url);
}

/** `/admin/*` for alle som ikke er admin: et ekte 404, det samme for sider som
 *  finnes og sider som ikke gjør det.
 *
 *  Samme grunn som over. `requireAdmin()` stopper dem uansett, men først etter
 *  at `200` og sidas tittel er sendt, og da er en ekte adresse lett å skille fra
 *  en skrivefeil. `from` er svaret økta ble fornyet på; informasjonskapslene
 *  derfra må med, ellers mister en innlogget leser fornyelsen. */
function hiddenAdmin(request: NextRequest, from?: NextResponse): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = "/_finnes-ikke";
  const response = NextResponse.rewrite(url);
  from?.cookies.getAll().forEach((cookie) => response.cookies.set(cookie));
  return response;
}

export async function middleware(request: NextRequest) {
  const strayCode = strayAuthCode(request);
  if (strayCode) return strayCode;

  const missing = unknownTour(request);
  if (missing) return missing;

  const langResponse = languageRedirect(request);
  if (langResponse) return langResponse;

  const adminPath = isAdminPath(request.nextUrl.pathname);

  if (!isSupabaseConfigured) {
    if (adminPath && !isAdminEmail(request.cookies.get(DEMO_COOKIE.session)?.value)) {
      return hiddenAdmin(request);
    }
    return NextResponse.next();
  }

  /* En prefetch er en gjetning om hvor leseren skal, ikke et besøk. Sesjonen
     hører til besøket: den fornyes når noen faktisk kommer fram, og fram til da
     er det ingenting her som må gjøres for en side som kanskje aldri åpnes.
     `/admin` er unntaket: hodet kan hvem som helst sende, og skal ikke være en
     vei rundt 404-en. */
  if (!adminPath && request.headers.get("next-router-prefetch")) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  // Touching the session is what triggers the refresh + Set-Cookie.
  const { data } = (await supabase.auth.getClaims()) ?? { data: null };

  if (adminPath && !isAdminEmail(data?.claims?.email)) return hiddenAdmin(request, response);

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|txt|xml|json|gpx|woff|woff2|ttf)$).*)",
  ],
};
