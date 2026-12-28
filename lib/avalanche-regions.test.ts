import { describe, expect, it } from "vitest";

import { regionLevels, tourLevels } from "@/lib/avalanche";
import { AVALANCHE_REGION } from "@/lib/avalanche-regions";
import { TOURS } from "@/lib/tours";

describe("AVALANCHE_REGION", () => {
  /* A tour missing from the table would silently never show a danger level in
     the list. Rerun scripts/avalanche-regions/build_regions.py. */
  it("has an entry for every tour, and for nothing else", () => {
    expect(Object.keys(AVALANCHE_REGION).sort()).toEqual(TOURS.map((t) => t.slug).sort());
  });
});

const warning = (level: string) => [{ DangerLevel: level, RegionName: "Lyngen" }];

describe("regionLevels", () => {
  it("reads the level and the name per region", () => {
    const levels = regionLevels([{ Id: 3010, Name: "Lyngen", AvalancheWarningList: warning("3") }]);
    expect(levels.get(3010)).toEqual({ level: 3, region: "Lyngen" });
  });

  it("leaves out «not assessed» — zero is not a low danger", () => {
    const levels = regionLevels([
      { Id: 3001, Name: "Svalbard øst", AvalancheWarningList: warning("0") },
      { Id: 3002, Name: "Tom", AvalancheWarningList: [] },
      { Id: 3003, Name: "Rar", AvalancheWarningList: warning("7") },
    ]);
    expect(levels.size).toBe(0);
  });

  it("answers nothing for a payload that is not the list", () => {
    expect(regionLevels(null).size).toBe(0);
    expect(regionLevels({ error: "x" }).size).toBe(0);
    expect(regionLevels([null, 4, {}]).size).toBe(0);
  });
});

describe("tourLevels", () => {
  it("gives a tour its region's level, and no level outside a region", () => {
    const levels = new Map([[3010, { level: 2, region: "Lyngen" }]]);
    expect(tourLevels({ a: 3010, b: null, c: 3011 }, levels)).toEqual({
      a: { level: 2, region: "Lyngen" },
    });
  });
});
