import { adminEmailList } from "@/lib/config";

/** De to spørsmålene `/admin`-døra stiller: er dette en admin-adresse, og er
 *  dette en admin.
 *
 *  Skilt ut fra `lib/admin.ts` fordi middleware også spør. Den kjører før noe
 *  rendres og kan ikke dra med seg `next/headers` og sesjonslesingen der. */

/** Whether the e-mail may open `/admin/*`.
 *
 *  **Fails closed.** An unset or empty `ADMIN_EMAILS` means nobody — see
 *  `lib/admin.ts`. */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = adminEmailList();
  if (!list.length) return false;
  return list.includes(email.trim().toLowerCase());
}

/** Om adressa ligger under `/admin`, enten sida finnes eller ikke.
 *
 *  Hele grenen, ikke en liste over sidene i den: da får `/admin/finnesikke` og
 *  `/admin/tilbakemeldinger` samme behandling, og svaret røper ikke hvilken av
 *  dem som er ekte. */
export function isAdminPath(pathname: string): boolean {
  let path: string;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    return false;
  }
  return path === "/admin" || path.startsWith("/admin/");
}
