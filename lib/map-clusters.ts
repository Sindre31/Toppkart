/** Samler toppene som ville ligget oppå hverandre på kartet.
 *
 *  I landsvisningen er Lofoten 27 prikker på et par hundre piksler: de dekker
 *  hverandre, og et trykk treffer den som tilfeldigvis ligger øverst. Her slås
 *  de som står tettere enn `radius` piksler sammen til én klynge med et tall,
 *  og deles opp igjen etter hvert som man zoomer inn.
 *
 *  Regnet ut her og ikke av et klyngebibliotek: det er to hundre punkter, så en
 *  grådig gjennomgang er rask nok til å kjøres ved hvert zoomnivå, og en ren
 *  funksjon kan testes uten et kart. Projeksjonen er Web Mercator, den samme
 *  Leaflet tegner med, så en avstand her er en avstand på skjermen.
 */

export interface ClusterPoint {
  slug: string;
  lat: number;
  lng: number;
}

export interface Cluster<T extends ClusterPoint> {
  /** Tyngdepunktet av medlemmene. For en enslig topp er det toppen selv. */
  lat: number;
  lng: number;
  members: T[];
}

/** Piksler per verden på zoom 0 — Leaflets flisstørrelse. */
const WORLD = 256;

/** Skjermpiksler for en koordinat på et zoomnivå (Web Mercator). */
export function project(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = WORLD * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

/** Deler punktene i klynger slik at ingen to markører står nærmere hverandre
 *  enn `radius` piksler.
 *
 *  Hvert punkt begynner som sin egen klynge. Så slås to klynger sammen når
 *  tyngdepunktene deres — der de tegnes — er for tett, og det gjentas til ingen
 *  er det. Å måle mot tyngdepunktet og ikke mot ett medlem er det som gir
 *  løftet over: en enklere gjennomgang, der hvert punkt går til den første
 *  klyngen i nærheten, lar to ferdige klynger bli stående oppå hverandre.
 *
 *  Resultatet avhenger bare av punktene og rekkefølgen de kommer i, så
 *  markørene hopper ikke rundt mellom to tegninger av samme utsnitt.
 *
 *  Fra og med `maxZoom` klynges ingenting: der skal alt kunne trykkes på. */
export function clusterPoints<T extends ClusterPoint>(
  points: readonly T[],
  zoom: number,
  radius: number,
  maxZoom: number,
): Cluster<T>[] {
  if (zoom >= maxZoom) return points.map((p) => ({ lat: p.lat, lng: p.lng, members: [p] }));

  /* Summene holdes i piksler, så tyngdepunktet er det på skjermen. `order` er
     plassen til første medlem i `points`, og holder rekkefølgen ut stabil. */
  let groups = points.map((point, order) => {
    const { x, y } = project(point.lat, point.lng, zoom);
    return { x, y, lat: point.lat, lng: point.lng, members: [point], order };
  });

  for (let merged = true; merged; ) {
    merged = false;
    const next: typeof groups = [];
    for (const group of groups) {
      const n = group.members.length;
      const home = next.find(
        (g) => Math.hypot(g.x / g.members.length - group.x / n, g.y / g.members.length - group.y / n) <= radius,
      );
      if (!home) {
        next.push(group);
        continue;
      }
      home.x += group.x;
      home.y += group.y;
      home.lat += group.lat;
      home.lng += group.lng;
      home.members.push(...group.members);
      merged = true;
    }
    groups = next;
  }

  return groups.map(({ lat, lng, members }) => ({
    lat: lat / members.length,
    lng: lng / members.length,
    members,
  }));
}
