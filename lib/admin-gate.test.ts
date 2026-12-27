import { afterEach, describe, expect, it, vi } from "vitest";

import { isAdminPath } from "@/lib/admin-gate";

/** `lib/config.ts` leser miljøet når modulen lastes, så hver liste trenger en
 *  fersk modul. */
async function gateWith(adminEmails: string | undefined) {
  vi.resetModules();
  vi.stubEnv("ADMIN_EMAILS", adminEmails);
  return (await import("@/lib/admin-gate")).isAdminEmail;
}

afterEach(() => vi.unstubAllEnvs());

describe("isAdminEmail", () => {
  it("fails closed without a list", async () => {
    for (const unset of [undefined, "", " , "]) {
      const isAdminEmail = await gateWith(unset);
      expect(isAdminEmail("deg@example.com")).toBe(false);
      expect(isAdminEmail("")).toBe(false);
      expect(isAdminEmail(null)).toBe(false);
    }
  });

  it("lets in the listed addresses and nobody else", async () => {
    const isAdminEmail = await gateWith("deg@example.com, Noen.Andre@example.com");
    expect(isAdminEmail("deg@example.com")).toBe(true);
    expect(isAdminEmail(" DEG@example.com ")).toBe(true);
    expect(isAdminEmail("noen.andre@example.com")).toBe(true);
    expect(isAdminEmail("leser@example.com")).toBe(false);
    expect(isAdminEmail(null)).toBe(false);
  });
});

describe("isAdminPath", () => {
  it("covers the whole branch, real page or not", () => {
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/admin/tilbakemeldinger")).toBe(true);
    expect(isAdminPath("/admin/tilbakemeldinger/")).toBe(true);
    expect(isAdminPath("/admin/finnesikke")).toBe(true);
    expect(isAdminPath("/%61dmin/tilbakemeldinger")).toBe(true);
  });

  it("leaves every other path alone", () => {
    for (const path of ["/", "/administrasjon", "/tur/admin", "/logg-inn", "/api/tilbakemelding", "/%E0%A4%A"]) {
      expect(isAdminPath(path), path).toBe(false);
    }
  });
});
