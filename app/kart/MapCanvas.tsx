"use client";

/** The Leaflet half of the map page. Loaded through `next/dynamic` with
 *  `ssr: false` from MapView — Leaflet touches `window` at import time. */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  latLngBounds,
  type LatLngBounds,
  type LatLngBoundsExpression,
  type LatLngExpression,
  type LatLngTuple,
  type CircleMarker as LeafletCircleMarker,
  type Map as LeafletMap,
} from "leaflet";
import "leaflet/dist/leaflet.css";

import { BaseTileLayer } from "@/components/map/BaseTileLayer";
import { clusterIcon, startIcon } from "@/components/map/markers";
import { GRADE_COLORS } from "@/lib/config";
import { clusterPoints, type Cluster } from "@/lib/map-clusters";
import { MAX_ZOOM, TILE_ATTRIBUTION, TILE_URL } from "@/lib/map-tiles";
import type { Lang } from "@/lib/i18n";
import { mapDict, type Dict } from "@/lib/i18n/map";
import type { TourRoute } from "@/lib/routes";
import type { Tour } from "@/lib/types";
import type { Position } from "./useGeolocation";

/** Initial view — mainland Norway, as in the prototype. */
const NORWAY: LatLngBoundsExpression = [
  [58.0, 4.5],
  [70.6, 26.0],
];

const MARKER_STROKE = "#fff";
const ROUTE_ACCENT = "#8a2a5b"; // tyttebær, som i turguiden
const ROUTE_ALT = "#bf6a93"; // toppens andre ruter, et steg tilbake
const START_ICON = startIcon(ROUTE_ACCENT);
const START_ICON_ALT = startIcon(ROUTE_ALT, true);
/** OSM-laget får de samme flytur-innstillingene som Kartverket-laget over. */
const BASE_LAYER_OPTIONS = { updateWhenZooming: true, keepBuffer: 3 } as const;
/** Leserens prikk. Ikke en gradfarge og ikke rutefargen — den skal ikke kunne
 *  forveksles med en topp eller en linje. Kartverkets topo bruker blått for
 *  vann, så det er en dyp oransje, som ingenting annet på kartet har. */
const POSITION = "#d9480f";

/** Zoomen kartet flyr til når posisjonen kommer: nok til å se dalen man står i
 *  og toppene rundt, ikke så tett at man mister dem. Står man allerede tettere,
 *  blir man der. */
const POSITION_ZOOM = 11;

/** Leaflets standard, og det `TileLayer` under kjører med. */
const TILE_SIZE = 256;

/** Zoomen en topp får når vi ikke har rutelinja å ramme inn ennå — omtrent det
 *  en ruteinnramming lander på, så den etterfølgende justeringen blir kort. */
const PEAK_ZOOM = 12;

/** Topper som står tettere enn dette på skjermen, slås sammen til en klynge.
 *  En prikk er 16 px med kanten og klyngemerket 30, så med 30 px mellom dem
 *  dekker ingen markør en annen. */
const CLUSTER_RADIUS = 30;
/** Fra dette nivået klynges ingenting. De to nærmeste toppene våre ligger 790 m
 *  fra hverandre og er skilt lenge før; `lib/map-clusters.test.ts` holder det
 *  løftet for nye turer. */
const CLUSTER_MAX_ZOOM = 12;
/** Så langt inn flyr et trykk på en klynge, på det meste: nok til å skille
 *  toppene, ikke så tett at man mister dalen de står i. */
const CLUSTER_OPEN_ZOOM = 13;
/** Navnene en klynge viser i tooltipen før den sier «og N til». */
const CLUSTER_NAMES = 3;

type RouteTable = Record<string, readonly TourRoute[]>;

/** Der flyturen ender. Samme regnestykke som `flyToBounds` gjør internt, men vi
 *  trenger svaret på forhånd for å kunne hente flisene før vi lander. */
function targetView(map: LeafletMap, bounds: LatLngBounds) {
  const zoom = map.getBoundsZoom(bounds);
  const sw = map.project(bounds.getSouthWest(), zoom);
  const ne = map.project(bounds.getNorthEast(), zoom);
  return { center: map.unproject(sw.add(ne).divideBy(2), zoom), zoom };
}

/** Be nettleseren om flisene vi lander på, mens flyturen ennå pågår.
 *
 *  Uten dette ber Leaflet om dem først når bevegelsen er ferdig, og et skjermbilde
 *  med fliser tar noen hundre millisekunder å få ned. Det er det man ser: kartet
 *  står et øyeblikk med den forrige zoomens fliser strukket opp — uskarpt, som om
 *  det ikke er lastet — og blir så plutselig skarpt når de riktige lander.
 *
 *  Et skjermbilde er et par dusin fliser. De hentes med samme URL og uten
 *  `crossOrigin`, akkurat som `TileLayer` selv gjør, slik at Leaflets egen
 *  forespørsel treffer nettleserens cache i stedet for nettet. Blir turen
 *  avbrutt er tapet et titalls fliser som uansett ligger klare neste gang noen
 *  ser på det området. */
function prefetchTiles(map: LeafletMap, center: LatLngExpression, zoom: number) {
  const z = Math.round(zoom);
  const half = map.getSize().divideBy(2);
  const middle = map.project(center, z);
  const from = middle.subtract(half).divideBy(TILE_SIZE).floor();
  const to = middle.add(half).divideBy(TILE_SIZE).floor();
  const span = 2 ** z;

  for (let x = from.x; x <= to.x; x += 1) {
    for (let y = from.y; y <= to.y; y += 1) {
      /* Utenfor polene finnes det ingen fliser; rundt datolinja gjør det det. */
      if (y < 0 || y >= span) continue;
      const image = new Image();
      image.src = TILE_URL.replace("{z}", String(z))
        .replace("{x}", String(((x % span) + span) % span))
        .replace("{y}", String(y));
    }
  }
}

const veilTimers = new WeakMap<HTMLElement, number>();

/** Skjuler topp- og rutelaget mens vi flyr, og henter det fram ved landing.
 *
 *  Leaflet tegner ikke vektorene om underveis i en flytur — det er ett SVG-lag,
 *  og det skaleres. Fra landsvisningen ned til en topp er det åtte nivåer, altså
 *  256 ganger: en toppmarkør på 7 px blir til en blå flate på 1800, og
 *  rutelinja til en tilsvarende stripe. Det er ikke flisene som gjør turen rar å
 *  se på, det er dette — tre sirkler som dekker skjermen mens kartet er på vei.
 *
 *  De sier heller ingenting så lenge de er feil størrelse, så de tones ut ved
 *  avgang og inn igjen når vi er framme, over kartet man kom for å se. Bare når
 *  hoppet er stort nok til at skaleringen synes; en kort justering mellom to
 *  nabotopper skal ikke blinke. */
function veilVectors(map: LeafletMap, jump: number, seconds: number) {
  if (jump < 2) return;
  const pane = map.getPane("overlayPane");
  if (!pane) return;

  const show = () => {
    window.clearTimeout(veilTimers.get(pane));
    veilTimers.delete(pane);
    pane.style.opacity = "1";
  };

  window.clearTimeout(veilTimers.get(pane));
  pane.style.transition = "opacity 160ms ease-out";
  pane.style.opacity = "0";
  map.once("moveend", show);
  /* Ryggdekning. Blir turen avbrutt på en måte som ikke ender i `moveend`, skal
     laget fram igjen likevel — et kart uten topper er en verre feil enn en
     innblending på feil tidspunkt. */
  veilTimers.set(pane, window.setTimeout(show, seconds * 1000 + 400));
}

/** Flyr kartet til et utsnitt, og er framme med bildene.
 *
 *  Lengden følger hoppet, og er satt slik at flisene rekker fram: fra
 *  landsvisningen ned til en topp er det åtte zoomnivåer, og et skjermbilde lå
 *  nede etter ~0,75 s mot et rør på seks samtidige og 150 ms per flis. Den faste
 *  0,8-sekunderen som stod her landet altså akkurat foran sine egne bilder. En
 *  kort justering mellom to utsnitt på samme fjell skal fortsatt være kjapp. */
function flyToView(map: LeafletMap, center: LatLngExpression, zoom: number) {
  /* Respekter systemvalget, som resten av sida gjør i CSS-en: da er dette et
     bytte av utsnitt, ikke en flytur. */
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (still) {
    map.setView(center, zoom, { animate: false });
    return;
  }

  prefetchTiles(map, center, zoom);
  const jump = Math.abs(zoom - map.getZoom());
  /* Opp til 1,5 s for de store hoppene. 1,1 s over åtte nivåer var en zoom
     man så rykke; den ekstra tida gir også flisene mer forsprang. */
  const seconds = Math.min(1.5, 0.5 + jump * 0.12);
  veilVectors(map, jump, seconds);
  map.flyTo(center, zoom, { duration: seconds });
}

function flyToArea(map: LeafletMap, area: LatLngBounds) {
  const { center, zoom } = targetView(map, area);
  flyToView(map, center, zoom);
}

/** Sikter inn toppen med det samme i det korte vinduet etter montering der
 *  rutebunten fortsatt er på vei (se `useRouteTable`).
 *
 *  Uten den skjer det ingenting når man trykker i det vinduet — kartet blir
 *  stående, og hopper så av seg selv når linjene lander. Her flyr det på trykket,
 *  og innrammingen som kommer med linjene er en kort justering derfra. */
function PeakFocus({ tour }: { tour: Tour }) {
  const map = useMap();

  useEffect(() => {
    flyToView(map, [tour.lat, tour.lng], PEAK_ZOOM);
  }, [map, tour]);

  return null;
}

/** Flyr tilbake til landsvisningen kartet åpner på, når `signal` endres — men
 *  ikke ved montering, der kartet allerede står der. */
function HomeView({ signal }: { signal: number }) {
  const map = useMap();
  const mounted = useRef(signal);

  useEffect(() => {
    if (signal === mounted.current) return;
    flyToArea(map, latLngBounds(NORWAY as LatLngTuple[]));
  }, [map, signal]);

  return null;
}

/** Terrenglinjene, hentet i sin egen bunt så snart kartet er montert.
 *
 *  De lå tidligere i den samme bunten som Leaflet, og det er en dyrere plass enn
 *  den ser ut som: `MapContainer` rendres ikke før hele bunten er lastet, og
 *  `TileLayer` ber ikke om en eneste flis før den er rendret. 47 rutelinjer —
 *  71 kB komprimert, 62 % av bunten — stod altså på rekke *foran* det første
 *  kartbildet, ikke ved siden av det.
 *
 *  Alternativet var å hente linjene per valgt topp. Det sparer de samme
 *  bytene, men flytter kostnaden til klikket: hver rute er ~1,4 kB
 *  komprimert, så det man betaler er ikke data, det er en rundtur — hver gang,
 *  hver økt, og på de forbindelsene folk faktisk har i fjellet. Å tegne ruta med
 *  det samme er det denne sida er til for.
 *
 *  Så: alt sammen, men ikke i veien. Importen starter når kartet monteres og
 *  lastes parallelt med flisene, og er nede lenge før noen rekker å velge en
 *  topp. Fram til da er kartet fullt brukbart — det mangler bare linja.
 *
 *  Modulen er ren data uten importer, så den blir en egen bunt av seg selv, og
 *  Turbopack gir den et innholdsbasert navn som kan bufres for godt. */
function useRouteTable(): RouteTable | null {
  const [routes, setRoutes] = useState<RouteTable | null>(null);

  useEffect(() => {
    let alive = true;
    import("@/lib/routes").then((m) => {
      if (alive) setRoutes(m.ROUTES);
    });
    return () => {
      alive = false;
    };
  }, []);

  return routes;
}

/** Prikken for der leseren står, med en ring for hvor sikker posisjonen er.
 *
 *  Monteres når posisjonen kommer og fjernes når den skrus av, så flyturen
 *  under skjer én gang per gang knappen trykkes — ikke for hver ny posisjon
 *  mens man går. Da ville kartet rykke tilbake hver gang leseren panorerte bort
 *  for å se på noe. */
function PositionLayer({ position, label }: { position: Position; label: string }) {
  const map = useMap();
  const flown = useRef(false);

  useEffect(() => {
    if (flown.current) return;
    flown.current = true;
    flyToView(map, [position.lat, position.lng], Math.max(map.getZoom(), POSITION_ZOOM));
  }, [map, position]);

  const center: LatLngTuple = [position.lat, position.lng];
  return (
    <>
      <Circle
        center={center}
        radius={position.accuracy}
        interactive={false}
        pathOptions={{ color: POSITION, weight: 1, opacity: 0.5, fillColor: POSITION, fillOpacity: 0.08 }}
      />
      <CircleMarker
        center={center}
        radius={7}
        pathOptions={{ color: MARKER_STROKE, weight: 2.5, fillColor: POSITION, fillOpacity: 1 }}
      >
        <Tooltip direction="top" offset={[0, -8]}>
          {label}
        </Tooltip>
      </CircleMarker>
    </>
  );
}

/** Én topp: en prikk i gradfargen med hvit kant. Valgt eller pekt på i lista
 *  vokser den fra 7 til 11 px og legges øverst; filtrert bort dempes den. */
function TourMarker({
  tour,
  shown,
  big,
  onSelect,
}: {
  tour: Tour;
  shown: boolean;
  big: boolean;
  onSelect: (slug: string) => void;
}) {
  const ref = useRef<LeafletCircleMarker>(null);
  useEffect(() => {
    if (big) ref.current?.bringToFront();
  }, [big]);

  return (
    <CircleMarker
      ref={ref}
      center={[tour.lat, tour.lng]}
      radius={big ? 11 : 7}
      pathOptions={{
        color: MARKER_STROKE,
        weight: 2,
        fillColor: GRADE_COLORS[tour.grade - 1],
        opacity: shown || big ? 1 : 0.15,
        fillOpacity: shown || big ? 1 : 0.15,
      }}
      eventHandlers={{ click: () => onSelect(tour.slug) }}
    >
      <Tooltip direction="top" offset={[0, big ? -12 : -8]}>
        {tour.name}
      </Tooltip>
    </CircleMarker>
  );
}

/** Flere topper på samme sted i skjermen: et merke med antallet. Et trykk
 *  flyr inn til de ligger hver for seg.
 *
 *  `divIcon` i markørlaget, som start- og toppmerkene — se `markers.ts`. */
function ClusterMarker({
  cluster,
  active,
  t,
}: {
  cluster: Cluster<Tour>;
  /** Toppen pekeren står over i lista, er en av disse. */
  active: boolean;
  t: Dict;
}) {
  const map = useMap();
  const count = cluster.members.length;
  const icon = useMemo(() => clusterIcon(count, active), [count, active]);
  const names = cluster.members.slice(0, CLUSTER_NAMES).map((tour) => tour.name);

  return (
    <Marker
      position={[cluster.lat, cluster.lng]}
      icon={icon}
      zIndexOffset={active ? 400 : 0}
      keyboard={false}
      eventHandlers={{
        click: () => {
          const area = latLngBounds(cluster.members.map((tour): LatLngTuple => [tour.lat, tour.lng])).pad(0.2);
          const { center, zoom } = targetView(map, area);
          /* Alltid minst ett nivå inn, så et trykk aldri er uten virkning. */
          flyToView(map, center, Math.max(Math.min(zoom, CLUSTER_OPEN_ZOOM), map.getZoom() + 1));
        },
      }}
    >
      <Tooltip direction="top">{t.clusterTooltip(names, count - names.length)}</Tooltip>
    </Marker>
  );
}

/** Alle toppene: hver for seg der det er plass, samlet der de ville dekket
 *  hverandre.
 *
 *  Bare turene som står i lista klynges, så tallet i et merke er det filteret
 *  har latt stå igjen. De som er filtrert bort ligger under som bleke prikker,
 *  som før — de er ikke til å trykke på og kan godt overlappe. Den valgte
 *  toppen holdes alltid utenfor: den skal stå der toppen er, med ruta si.
 *
 *  Klyngene regnes om når en zoom er ferdig, ikke underveis. Under en flytur
 *  ville merkene ellers dele og samle seg for hvert bilde. */
function TourLayer({
  tours,
  visible,
  selectedSlug,
  hoveredSlug,
  onSelect,
  t,
}: {
  tours: readonly Tour[];
  visible: ReadonlySet<string>;
  selectedSlug: string | null;
  hoveredSlug: string | null;
  onSelect: (slug: string) => void;
  t: Dict;
}) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });

  const clusters = useMemo(
    () =>
      clusterPoints(
        tours.filter((tour) => visible.has(tour.slug) && tour.slug !== selectedSlug),
        Math.floor(zoom),
        CLUSTER_RADIUS,
        CLUSTER_MAX_ZOOM,
      ),
    [tours, visible, selectedSlug, zoom],
  );

  return (
    <>
      {tours.map((tour) =>
        visible.has(tour.slug) || tour.slug === selectedSlug ? null : (
          <TourMarker
            key={tour.slug}
            tour={tour}
            shown={false}
            big={tour.slug === hoveredSlug}
            onSelect={onSelect}
          />
        ),
      )}
      {clusters.map((cluster) => {
        const [first] = cluster.members;
        return cluster.members.length === 1 ? (
          <TourMarker key={first.slug} tour={first} shown big={first.slug === hoveredSlug} onSelect={onSelect} />
        ) : (
          <ClusterMarker
            key={`klynge-${first.slug}`}
            cluster={cluster}
            active={cluster.members.some((tour) => tour.slug === hoveredSlug)}
            t={t}
          />
        );
      })}
      {tours.map((tour) =>
        tour.slug === selectedSlug ? (
          <TourMarker key={tour.slug} tour={tour} shown big onSelect={onSelect} />
        ) : null,
      )}
    </>
  );
}

export interface MapCanvasProps {
  tours: readonly Tour[];
  /** Slugs surviving the sidebar filters — everything else dims. */
  visible: ReadonlySet<string>;
  selectedSlug: string | null;
  /** Toppen pekeren står over i lista; markøren forstørres som den valgte. */
  hoveredSlug: string | null;
  /** Which of the selected tour's routes is drawn; null means the tour's own. */
  selectedRouteId: string | null;
  onSelect: (slug: string) => void;
  onSelectRoute: (routeId: string) => void;
  /** Leserens posisjon, når hen har delt den. */
  position: Position | null;
  /** Language for the tooltips and Leaflet's own controls. Peak names are
   *  proper nouns and are rendered as they come. */
  lang: Lang;
  /** Endres når leseren ber om startposisjonen (logoen); kartet flyr da tilbake
   *  til landsvisningen. */
  homeSignal: number;
}

/** Every route up the selected tour.
 *
 *  The chosen route is drawn white-cased with an accent line on top; the peak's
 *  other routes sit underneath in a lighter tone so you can see at a glance that
 *  there is more than one way up, and clicking one selects it. Each route keeps
 *  its own trailhead dot, because alternatives usually start somewhere else
 *  entirely.
 *
 *  The lines are real terrain geometry (see `lib/routes`), a hundred points or
 *  more following the valley and ridge the route uses, so they are drawn solid
 *  and round-joined rather than as the dashed placeholder they replace. */
function RouteLayer({
  tour,
  routeTable,
  routeId,
  onSelectRoute,
  startLabel,
}: {
  tour: Tour;
  /** Linjene, når de har landet. Null i det korte vinduet etter montering der
   *  bunten fortsatt er på vei; da tegnes ingen rute, og resten av kartet
   *  virker som før. */
  routeTable: RouteTable;
  routeId: string | null;
  onSelectRoute: (routeId: string) => void;
  startLabel: string;
}) {
  const map = useMap();
  const routes = useMemo(() => routeTable[tour.slug] ?? [], [routeTable, tour]);
  /* Samme regel som `routeById` i `lib/tours`: en ukjent eller manglende id
     faller tilbake på turens egen rute, så en foreldet `?rute=` i en delt lenke
     fortsatt tegner noe. */
  const active = useMemo(
    () => (routeId ? routes.find((r) => r.id === routeId) : undefined) ?? routes[0] ?? null,
    [routes, routeId],
  );

  const lines = useMemo(
    () =>
      routes.map((route) => {
        const points: LatLngTuple[] = [];
        for (let i = 0; i < route.line.length; i += 3) {
          points.push([route.line[i], route.line[i + 1]]);
        }
        return { route, points };
      }),
    [routes],
  );

  const activePoints = useMemo<LatLngTuple[]>(
    () => lines.find((l) => l.route.id === active?.id)?.points ?? [],
    [lines, active],
  );

  /* Frame every route, not just the chosen one — otherwise picking an alternative
     that starts in the next valley flies the map somewhere unexpected. */
  const allPoints = useMemo<LatLngTuple[]>(() => lines.flatMap((l) => l.points), [lines]);

  useEffect(() => {
    if (!allPoints.length) return;
    flyToArea(map, latLngBounds(allPoints).pad(0.14));
  }, [map, allPoints]);

  if (!activePoints.length) return null;

  return (
    <>
      {lines
        .filter((l) => l.route.id !== active?.id)
        .map(({ route, points }) => (
          <Polyline
            key={route.id}
            positions={points}
            eventHandlers={{ click: () => onSelectRoute(route.id) }}
            pathOptions={{
              color: ROUTE_ALT,
              weight: 3,
              opacity: 0.75,
              dashArray: "2 7",
              lineCap: "round",
              /* A hairline is hard to hit; widen the invisible click target. */
              interactive: true,
            }}
          >
            <Tooltip direction="top" sticky>
              {route.name}
            </Tooltip>
          </Polyline>
        ))}

      <Polyline
        positions={activePoints}
        pathOptions={{
          color: MARKER_STROKE,
          weight: 8,
          opacity: 0.9,
          lineJoin: "round",
          lineCap: "round",
        }}
      />
      <Polyline
        positions={activePoints}
        pathOptions={{
          color: ROUTE_ACCENT,
          weight: 3,
          lineJoin: "round",
          lineCap: "round",
        }}
      />

      {lines.map(({ route, points }) => {
        const isActive = route.id === active?.id;
        /* Name the actual parking place — "Start / parkering" alone is a lot less
           useful than "Skorgedalen" when you are planning the drive. */
        const label = route.trailhead ? `${startLabel}: ${route.trailhead}` : startLabel;
        return (
          <Marker
            key={`start-${route.id}`}
            position={points[0]}
            icon={isActive ? START_ICON : START_ICON_ALT}
            zIndexOffset={isActive ? 500 : 0}
            keyboard={false}
            eventHandlers={isActive ? undefined : { click: () => onSelectRoute(route.id) }}
          >
            <Tooltip direction="top">
              {routes.length > 1 ? `${route.name} — ${label}` : label}
            </Tooltip>
          </Marker>
        );
      })}
    </>
  );
}

export default function MapCanvas({
  tours,
  visible,
  selectedSlug,
  hoveredSlug,
  selectedRouteId,
  onSelect,
  onSelectRoute,
  position,
  lang,
  homeSignal,
}: MapCanvasProps) {
  const t = mapDict(lang);
  const selected = tours.find((tour) => tour.slug === selectedSlug) ?? null;
  const routeTable = useRouteTable();

  return (
    <MapContainer bounds={NORWAY} zoomControl={false} style={{ height: "100%", width: "100%" }}>
      {/* Under Kartverket, og bare synlig utenfor Norge. Samme innstillinger for
          zoomflyturen som laget over, så de to ikke laster i utakt. */}
      <BaseTileLayer options={BASE_LAYER_OPTIONS} />
      <TileLayer
        zIndex={1}
        url={TILE_URL}
        attribution={TILE_ATTRIBUTION}
        maxZoom={MAX_ZOOM}
        /* Last mellomnivåene underveis i flyturen.

           Her sto `false` en stund, for å spare forespørsler: turen gikk over
           det forrige nivåets fliser, strukket. Men fra landsvisningen ned til
           en topp er det åtte nivåer, og fliser strukket 256 ganger tegner ikke
           nettleseren — kartet ble hvitt i nesten et sekund midt i hver flytur.
           Med mellomnivåene er bildet uskarpt, men sammenhengende, og blir
           skarpere hele veien ned. Det koster rundt dobbelt så mange
           flisforespørsler per flytur; målnivået hentes fortsatt på forhånd av
           `prefetchTiles`. */
        updateWhenZooming={true}
        /* Litt margin utenfor kanten, så en flytur som lander med et lite
           etterslep ikke viser grått i ytterkant mens den setter seg. */
        keepBuffer={3}
      />
      {/* Leaflet's zoom buttons ship English titles; give them the page's. */}
      <ZoomControl position="bottomright" zoomInTitle={t.zoomIn} zoomOutTitle={t.zoomOut} />

      <TourLayer
        tours={tours}
        visible={visible}
        selectedSlug={selectedSlug}
        hoveredSlug={hoveredSlug}
        onSelect={onSelect}
        t={t}
      />

      {selected && routeTable ? (
        <RouteLayer
          key={selected.slug}
          tour={selected}
          routeTable={routeTable}
          routeId={selectedRouteId}
          onSelectRoute={onSelectRoute}
          startLabel={t.startTooltip}
        />
      ) : null}
      {selected && !routeTable ? <PeakFocus key={selected.slug} tour={selected} /> : null}
      {position ? <PositionLayer position={position} label={t.youAreHere} /> : null}
      <HomeView signal={homeSignal} />
    </MapContainer>
  );
}
