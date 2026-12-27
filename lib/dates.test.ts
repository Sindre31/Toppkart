import { describe, expect, it } from "vitest";

import { formatDate, formatDateTime } from "@/lib/dates";

/** Serveren går i UTC. Et tidspunkt uten tidssone ser helt riktig ut og er en
 *  eller to timer feil, og rundt midnatt er det feil dag også. */
describe("formatDateTime", () => {
  it("shows Norwegian time, winter and summer", () => {
    expect(formatDateTime("2026-12-27T10:11:00Z", "no")).toBe("27. desember 2026, 11:11");
    expect(formatDateTime("2026-07-01T10:11:00Z", "no")).toBe("1. juli 2026, 12:11");
  });

  it("moves the date along with the clock past midnight", () => {
    expect(formatDateTime("2026-12-31T23:30:00Z", "no")).toBe("1. januar 2027, 00:30");
  });

  it("does the same in English", () => {
    expect(formatDateTime("2026-07-01T10:11:00Z", "en")).toMatch(/^July 1, 2026, 12:11\sPM$/);
  });

  it("is empty for a missing timestamp", () => {
    expect(formatDateTime(null)).toBe("");
  });
});

describe("formatDate", () => {
  /* En ren dato har ingen tidssone. Den leses som lokal midnatt og må vises
     lokalt også — med Oslo her ville en leser øst for Norge fått dagen før. */
  it("keeps a bare date on its own day", () => {
    expect(formatDate("2026-10-16", "no")).toBe("16. oktober 2026");
  });
});
