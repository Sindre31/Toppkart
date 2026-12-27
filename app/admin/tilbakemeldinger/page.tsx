import type { Metadata } from "next";

import { Blueprint } from "@/components/Blueprint";
import { SiteFooter, SiteNav } from "@/components/SiteChrome";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { getLang } from "@/lib/i18n/server";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

import { setHandled } from "./actions";

/** `/admin/tilbakemeldinger` — the messages from the feedback button.
 *
 *  Norwegian only, deliberately, and the one page in the app that breaks the
 *  NO/EN rule. It is operator tooling with a single reader, not product: a
 *  second column of translations would be maintained for nobody.
 *
 *  Reading needs the service role. `tk_feedback` has RLS on and no policies at
 *  all, so the anon and authenticated clients see nothing no matter who is
 *  signed in — the gate is `requireAdmin()` above the query, not the database.
 */

export const metadata: Metadata = {
  title: "Tilbakemeldinger",
  robots: { index: false, follow: false },
};

/** Never cached: it is a live list of what people just wrote, and it is
 *  per-viewer by definition. */
export const dynamic = "force-dynamic";

/** Per list, not in total: unhandled and handled are fetched separately. */
const MAX_ROWS = 200;

interface FeedbackRow {
  id: string;
  created_at: string;
  email: string | null;
  message: string;
  path: string | null;
  lang: string | null;
  handled_at: string | null;
}

interface Inbox {
  rows: FeedbackRow[];
  /** How many there are in the table, which may be more than were fetched. */
  total: number;
}

const EMPTY: Inbox = { rows: [], total: 0 };

/** The newest messages in one of the two states.
 *
 *  One query per state rather than the newest rows split afterwards. Split
 *  afterwards, an unhandled message with `MAX_ROWS` newer ones above it is
 *  never fetched: it vanishes from the list and from the count, and the page
 *  says everything is handled. */
async function readInbox(
  admin: NonNullable<ReturnType<typeof getSupabaseAdminClient>>,
  state: "unhandled" | "handled",
): Promise<Inbox | null> {
  const query = admin
    .from("tk_feedback")
    .select("id, created_at, email, message, path, lang, handled_at", { count: "exact" });

  const { data, count, error } = await (
    state === "unhandled" ? query.is("handled_at", null) : query.not("handled_at", "is", null)
  )
    .order("created_at", { ascending: false })
    .limit(MAX_ROWS);

  if (error) {
    console.error(`[admin/tilbakemeldinger] kunne ikke lese (${state}):`, error.message);
    return null;
  }
  const rows = (data ?? []) as FeedbackRow[];
  return { rows, total: count ?? rows.length };
}

const MUTED = "color-mix(in srgb, var(--color-text) 60%, transparent)";
const HAIRLINE = "1px solid color-mix(in srgb, var(--color-text) 8%, transparent)";

function Message({ row }: { row: FeedbackRow }) {
  const handled = Boolean(row.handled_at);
  return (
    /* `anywhere` because the message, the address and the path are whatever
       someone sent. A long link has nowhere to break and drags the whole page
       out sideways. */
    <Blueprint style={{ padding: "18px 22px", opacity: handled ? 0.72 : 1, overflowWrap: "anywhere" }}>
      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          alignItems: "baseline",
          paddingBottom: 12,
          borderBottom: HAIRLINE,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 600 }}>{row.email ?? "Ikke innlogget"}</span>
        <span style={{ fontSize: 12, color: MUTED, marginLeft: "auto" }}>
          {formatDateTime(row.created_at, "no")}
        </span>
      </div>

      {/* `pre-wrap` because people press Enter, and a feedback note collapsed
          into one paragraph loses the shape they gave it. */}
      <p className="prose" style={{ margin: "12px 0 0", whiteSpace: "pre-wrap", maxWidth: "72ch" }}>
        {row.message}
      </p>

      <div
        style={{
          display: "flex",
          gap: 12,
          flexWrap: "wrap",
          alignItems: "center",
          marginTop: 14,
        }}
      >
        <span className="note-sm" style={{ margin: 0 }}>
          {row.path ? `Skrevet fra ${row.path}` : null}
          {row.path && row.lang ? " · " : null}
          {row.lang ? row.lang.toUpperCase() : null}
          {handled ? `${row.path || row.lang ? " · " : ""}Behandlet ${formatDateTime(row.handled_at!, "no")}` : null}
        </span>

        {/* A plain form, so the buttons work with JavaScript off. The desired
            state travels in the payload rather than being inferred from the
            row, so two open tabs cannot flip each other's change. */}
        <form action={setHandled} style={{ margin: "0 0 0 auto" }}>
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="handled" value={handled ? "0" : "1"} />
          <button type="submit" className={`btn ${handled ? "btn-secondary" : "btn-primary"}`}>
            {handled ? "Merk som ubehandlet" : "Merk som behandlet"}
          </button>
        </form>
      </div>
    </Blueprint>
  );
}

export default async function TilbakemeldingerPage() {
  await requireAdmin();

  const lang = await getLang();
  const admin = getSupabaseAdminClient();

  const [unhandledInbox, handledInbox] = admin
    ? await Promise.all([readInbox(admin, "unhandled"), readInbox(admin, "handled")])
    : [null, null];

  const failed = !unhandledInbox || !handledInbox;
  const unhandled = unhandledInbox ?? EMPTY;
  const handled = handledInbox ?? EMPTY;
  const total = unhandled.total + handled.total;
  const truncated = unhandled.total > unhandled.rows.length || handled.total > handled.rows.length;

  return (
    <div className="shell">
      <SiteNav lang={lang} />

      <main className="page page-narrow" style={{ width: "100%" }}>
        <header style={{ padding: "48px 0 8px" }}>
          <span className="kicker">Admin</span>
          <h1 className="display" style={{ fontSize: "clamp(38px, 6vw, 72px)", margin: "8px 0 0 -0.03em" }}>
            Tilbakemeldinger
          </h1>
          <p className="note" style={{ margin: "14px 0 0" }}>
            {failed
              ? "Klarte ikke å lese tabellen."
              : total === 0
                ? "Ingen tilbakemeldinger ennå."
                : `${unhandled.total} ubehandlet, ${handled.total} behandlet.${
                    truncated
                      ? ` Viser de ${MAX_ROWS} nyeste av hver — det finnes flere.`
                      : ""
                  }`}
          </p>
        </header>

        {failed ? (
          <section style={{ marginTop: 32 }}>
            <h2 className="h-section" style={{ margin: "0 0 16px" }}>Innboks</h2>
            <Blueprint style={{ padding: "24px 28px" }}>
              <p className="prose" style={{ margin: 0 }}>
                Tabellen svarte ikke. Vanligste årsak er at{" "}
                <code>SUPABASE_SERVICE_ROLE_KEY</code> mangler i miljøet — uten den kan ingenting
                lese <code>tk_feedback</code>, som med vilje er utilgjengelig for alle andre roller.
              </p>
            </Blueprint>
          </section>
        ) : total === 0 ? (
          <section style={{ marginTop: 32 }}>
            <h2 className="h-section" style={{ margin: "0 0 16px" }}>Innboks</h2>
            <Blueprint style={{ padding: "24px 28px" }}>
              <p className="prose" style={{ margin: 0 }}>
                Ingenting har kommet inn. Knappen står nederst til høyre på alle sider unntatt
                kartet.
              </p>
            </Blueprint>
          </section>
        ) : (
          <>
            <section style={{ marginTop: 32 }}>
              <h2 className="h-section" style={{ margin: "0 0 16px" }}>Ubehandlet ({unhandled.total})</h2>
              {unhandled.total === 0 ? (
                <Blueprint style={{ padding: "24px 28px" }}>
                  <p className="prose" style={{ margin: 0 }}>
                    Alt er behandlet.
                  </p>
                </Blueprint>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {unhandled.rows.map((row) => (
                    <Message key={row.id} row={row} />
                  ))}
                </div>
              )}
            </section>

            {handled.total > 0 && (
              <section style={{ marginTop: 44 }}>
                <h2 className="h-section" style={{ margin: "0 0 16px" }}>Behandlet ({handled.total})</h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {handled.rows.map((row) => (
                    <Message key={row.id} row={row} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
        <SiteFooter lang={lang} />
      </main>
    </div>
  );
}
