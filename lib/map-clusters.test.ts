import { describe, expect, it } from "vitest";

import { clusterPoints, project } from "@/lib/map-clusters";
import { TOURS } from "@/lib/tours";

const RADIUS = 30;
const MAX = 12;

describe("project", () => {
  it("puts the equator and Greenwich in the middle of the world", () => {
    expect(project(0, 0, 0)).toEqual({ x: 128, y: 128 });
  });

  it("doubles every distance per zoom level", () => {
    const a = project(69.6, 19.1, 5);
    const b = project(69.6, 19.1, 6);
    expect(b.x).toBeCloseTo(a.x * 2, 6);
    expect(b.y).toBeCloseTo(a.y * 2, 6);
  });
});

describe("clusterPoints", () => {
  const a = { slug: "a", lat: 69.0, lng: 18.0 };
  const near = { slug: "near", lat: 69.001, lng: 18.001 };
  const far = { slug: "far", lat: 60.0, lng: 7.0 };

  it("joins points that would overlap, and leaves the others alone", () => {
    const clusters = clusterPoints([a, near, far], 5, RADIUS, MAX);
    expect(clusters.map((c) => c.members.map((m) => m.slug))).toEqual([["a", "near"], ["far"]]);
    expect(clusters[0].lat).toBeCloseTo(69.0005, 6);
    expect(clusters[1]).toMatchObject({ lat: 60, lng: 7 });
  });

  it("clusters nothing from the max zoom on", () => {
    expect(clusterPoints([a, near, far], MAX, RADIUS, MAX)).toHaveLength(3);
  });

  /* The point of it: what is drawn does not overlap. */
  it("leaves no two markers closer than the radius", () => {
    for (let zoom = 3; zoom < MAX; zoom += 1) {
      const at = clusterPoints(TOURS, zoom, RADIUS, MAX).map((c) => project(c.lat, c.lng, zoom));
      for (let i = 0; i < at.length; i += 1) {
        for (let j = 0; j < i; j += 1) {
          /* The centroid is averaged in degrees and compared in pixels; allow
             the hair's breadth between the two. */
          expect(Math.hypot(at[i].x - at[j].x, at[i].y - at[j].y)).toBeGreaterThan(RADIUS - 0.5);
        }
      }
    }
  });

  it("never loses or repeats a tour", () => {
    for (let zoom = 3; zoom <= MAX; zoom += 1) {
      const slugs = clusterPoints(TOURS, zoom, RADIUS, MAX).flatMap((c) => c.members.map((m) => m.slug));
      expect(slugs.sort()).toEqual(TOURS.map((t) => t.slug).sort());
    }
  });

  /* The promise the cut-off makes: at the zoom where clustering stops, no two
     of our peaks would still have been joined. A new tour next to an old one
     should fail here, not on someone's phone. */
  it("has separated every real tour before clustering stops", () => {
    const clusters = clusterPoints(TOURS, MAX, RADIUS, MAX + 1);
    expect(clusters.filter((c) => c.members.length > 1)).toEqual([]);
  });
});
