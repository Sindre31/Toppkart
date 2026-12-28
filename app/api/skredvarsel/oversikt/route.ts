import { NextResponse } from "next/server";
import { getAvalancheOverview } from "@/lib/avalanche";
import { AVALANCHE_REGION } from "@/lib/avalanche-regions";

/** GET /api/skredvarsel/oversikt — today's Varsom danger level for every tour.
 *
 *  What the list on `/kart` shows on each row. One request to Varsom for the
 *  whole country (see `getAvalancheOverview`), keyed by slug, so this is no
 *  more of a proxy than its sibling: it can only answer for our own peaks.
 *
 *  Always 200. A tour without a number is simply absent from `levels`.
 */
export async function GET() {
  return NextResponse.json(await getAvalancheOverview(AVALANCHE_REGION), {
    headers: { "cache-control": "public, max-age=0, s-maxage=1800" },
  });
}
