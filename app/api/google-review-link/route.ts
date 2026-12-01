import { getCheckoutUser } from "@/lib/checkout-user";

const mapHosts = new Set([
  "google.com", "www.google.com", "maps.google.com",
  "google.com.eg", "www.google.com.eg",
]);
const shortHosts = new Set(["maps.app.goo.gl", "goo.gl"]);
const placeIdPattern = /^ChIJ[A-Za-z0-9_-]{8,160}$/;

function isSafeMapsUrl(url: URL) {
  if (url.protocol !== "https:" || url.port || url.username || url.password) return false;
  if (shortHosts.has(url.hostname)) {
    return url.hostname !== "goo.gl" || url.pathname.startsWith("/maps/");
  }
  return mapHosts.has(url.hostname) &&
    (url.hostname === "maps.google.com" || url.pathname.startsWith("/maps"));
}

function extractPlaceId(url: URL) {
  const candidates = [
    url.searchParams.get("query_place_id"),
    url.searchParams.get("place_id"),
    url.searchParams.get("q")?.match(/^place_id:(ChIJ[A-Za-z0-9_-]+)$/i)?.[1],
  ];
  for (const candidate of candidates) {
    if (candidate && placeIdPattern.test(candidate)) return candidate;
  }

  let decodedUrl = url.href;
  try { decodedUrl = decodeURIComponent(url.href); } catch { /* Keep the original URL. */ }
  const embedded = decodedUrl.match(/!1s(ChIJ[A-Za-z0-9_-]{8,160})(?:[!/?&#]|$)/)?.[1];
  return embedded && placeIdPattern.test(embedded) ? embedded : null;
}

async function resolveReviewUrl(input: string) {
  let url: URL;
  try { url = new URL(input); } catch { return null; }

  // Short Maps shares are expanded through Google's free redirect; every hop is host-checked.
  for (let hop = 0; hop < 4; hop++) {
    if (!isSafeMapsUrl(url)) return null;
    if (mapHosts.has(url.hostname)) {
      const placeId = extractPlaceId(url);
      return placeId
        ? `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`
        : null;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(2500),
      });
    } catch { return null; }
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location || response.status < 300 || response.status >= 400) return null;
    try { url = new URL(location, url); } catch { return null; }
  }
  return null;
}

export async function POST(request: Request) {
  if (!await getCheckoutUser()) return Response.json({}, { status: 401 });
  if (request.headers.get("origin") !== new URL(process.env.NEXT_PUBLIC_SITE_URL ?? request.url).origin) {
    return Response.json({}, { status: 403 });
  }

  try {
    const body = await request.text();
    if (body.length > 2500) return Response.json({}, { status: 400 });
    const payload = JSON.parse(body) as { url?: unknown };
    if (typeof payload.url !== "string") return Response.json({}, { status: 400 });
    const reviewUrl = await resolveReviewUrl(payload.url.trim());
    if (!reviewUrl) return Response.json({}, { status: 422 });
    return Response.json({ reviewUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({}, { status: 422 });
  }
}
