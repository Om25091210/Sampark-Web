"use client";

import { useMemo, useState } from "react";
import StatCard from "@/components/dashboard/StatCard";
import ChartCard from "@/components/stats/ChartCard";
import ChartTable from "@/components/stats/ChartTable";
import Figure from "@/components/stats/Figure";
import { MONTH_SHORT, formatCount } from "@/components/stats/chartUtils";
import { useStatsQuery } from "@/components/stats/hooks";
import { getProformaBStats, type ProformaBCounts, type ProformaBStats } from "@/lib/api";

// The three states a cadre can be in for the current period. Status colours (not the categorical
// series colours): "filed" is good, "overdue" is a nudge, "never" is the gap -- and every segment is
// named in the legend and in the table twin, so colour is never the only carrier.
const BUCKETS = [
  { key: "filedCurrent", label: "इस अवधि में भरा गया", color: "var(--emerald)" },
  { key: "overdue", label: "अवधि बीत गई (पहले भरा था)", color: "var(--amber)" },
  { key: "neverFiled", label: "कभी नहीं भरा", color: "var(--rose)" },
] as const;

/** Whole-number percentage of `part` in `whole`; 0 for an empty whole (never NaN). */
const pct = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  return `${MONTH_SHORT[Number(m) - 1] ?? m} ${String(y).slice(2)}`;
}

function CoverageBar({ c }: { c: ProformaBCounts }) {
  return (
    <div style={{ flex: 1, height: 14, background: "var(--track)", borderRadius: "var(--radius-sm)", overflow: "hidden", display: "flex", gap: 2 }}>
      {BUCKETS.map((b) => (c[b.key] > 0 ? <div key={b.key} style={{ flexGrow: c[b.key], flexBasis: 0, minWidth: 2, background: b.color }} /> : null))}
    </div>
  );
}

interface CoverageRowsProps {
  rows: { key: string; label: string; counts: ProformaBCounts }[];
  ariaLabel: string;
}

// One bar per row, each normalised to ITS OWN eligible count (a 100% bar): the question here is
// "how much of this SDOP's register is up to date", not "which SDOP is largest" -- the eligible
// count is printed beside every bar so the size is never hidden.
function CoverageRows({ rows, ariaLabel }: CoverageRowsProps) {
  return (
    <div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, marginBottom: "var(--space-4)", display: "flex", flexWrap: "wrap", gap: "var(--space-2) var(--space-5)" }}>
        {BUCKETS.map((b) => (
          <li key={b.key} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: b.color, flexShrink: 0 }} />
            <span className="t-caption" style={{ fontWeight: 500 }}>{b.label}</span>
          </li>
        ))}
      </ul>
      <div style={{ display: "flex", gap: "var(--space-3)", marginBottom: "var(--space-2)" }} aria-hidden>
        <span className="t-overline" style={{ width: 120, flexShrink: 0 }}>SDOP</span>
        <span className="t-overline" style={{ flex: 1 }}>B प्रोफ़ार्मा की स्थिति</span>
        <span className="t-overline" style={{ width: 56, textAlign: "right" }}>कैडर</span>
        <span className="t-overline" style={{ width: 56, textAlign: "right" }}>अद्यतन</span>
      </div>
      <ul aria-label={ariaLabel} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        {rows.map((r) => (
          <li
            key={r.key}
            aria-label={`${r.label}: ${BUCKETS.map((b) => `${b.label} ${r.counts[b.key]}`).join(", ")}, कुल ${r.counts.eligible}`}
            style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}
          >
            <span style={{ width: 120, flexShrink: 0, fontSize: "0.8125rem", fontWeight: 600, color: "var(--text-primary)" }}>{r.label}</span>
            <CoverageBar c={r.counts} />
            <span className="tabular-nums" style={{ width: 56, textAlign: "right", fontSize: "0.8125rem", fontWeight: 700 }}>{formatCount(r.counts.eligible)}</span>
            <span className="t-caption tabular-nums" style={{ width: 56, textAlign: "right" }} title="इस अवधि में भरे गए कैडर का प्रतिशत">
              {r.counts.eligible === 0 ? "—" : `${pct(r.counts.filedCurrent, r.counts.eligible)}%`}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MonthlyBars({ data }: { data: ProformaBStats["monthly"] }) {
  const max = Math.max(1, ...data.map((m) => m.filings));
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: "var(--space-4)", height: 140 }} role="img" aria-label={`मासिक दाखिल B प्रोफ़ार्मा: ${data.map((m) => `${monthLabel(m.month)} ${m.filings}`).join(", ")}`}>
      {data.map((m) => (
        <div key={m.month} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 4 }}>
          <span className="tabular-nums" style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--text-primary)" }}>{formatCount(m.filings)}</span>
          <div style={{ width: "100%", maxWidth: 48, height: `${(m.filings / max) * 100}%`, minHeight: m.filings > 0 ? 3 : 0, background: "var(--chart-cat-1)", borderRadius: "var(--radius-sm) var(--radius-sm) 0 0" }} />
          <span className="t-caption">{monthLabel(m.month)}</span>
        </div>
      ))}
    </div>
  );
}

export default function ProformaBDashboard() {
  const q = useStatsQuery("proforma-b", getProformaBStats);
  const [sd, setSd] = useState("");
  const data = q.data;

  const thanaRows = useMemo(
    () => (data ? data.thanas.filter((t) => sd === "" || t.subDivision === sd) : []),
    [data, sd],
  );

  if (!data) {
    return (
      <p className="t-caption" style={{ color: q.error ? "var(--rose)" : undefined }}>
        {q.error ? "आंकड़े लोड नहीं हो सके।" : "लोड हो रहा है..."}
      </p>
    );
  }

  const t = data.totals;
  const owing = t.overdue + t.neverFiled;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)", opacity: q.loading ? 0.55 : 1, transition: "opacity 0.2s var(--ease)" }}>
      <p className="t-caption">
        केवल <strong>आत्मसमर्पित माओवादी ( जिला बीजापुर )</strong> रजिस्टर — B प्रोफ़ार्मा लगभग हर दो महीने ({formatCount(data.periodDays)} दिन) में भरा जाता है।
        हर कैडर की <em>सबसे नई</em> फ़ाइलिंग से तय होता है कि वह इस अवधि में भरा गया, अवधि बीत गई, या कभी नहीं भरा गया।
      </p>

      <div className="stat-grid">
        <StatCard label="कुल पात्र कैडर" value={formatCount(t.eligible)} color="accent" icon="cadres" />
        <StatCard label="इस अवधि में भरा गया" value={formatCount(t.filedCurrent)} delta={`${pct(t.filedCurrent, t.eligible)}%`} color="success" icon="done" />
        <StatCard label="अवधि बीत गई" value={formatCount(t.overdue)} color="orange" icon="waiting" />
        <StatCard label="कभी नहीं भरा" value={formatCount(t.neverFiled)} color="danger" icon="alerts" />
      </div>

      <ChartCard
        title="SDOP-वार B प्रोफ़ार्मा की स्थिति"
        sub="सबसे अधिक बकाया (अवधि बीती + कभी नहीं भरा) ऊपर। हर बार उस SDOP के अपने पात्र कैडरों का 100% है।"
        aside={
          <div style={{ display: "flex", gap: "var(--space-5)" }}>
            <Figure label="भरना बाकी" value={formatCount(owing)} />
            <Figure label="स्वीकृति के लिए लंबित" value={formatCount(t.pendingApproval)} />
          </div>
        }
        chart={
          <CoverageRows
            ariaLabel="SDOP-वार B प्रोफ़ार्मा की स्थिति"
            rows={data.subDivisions.map((r) => ({ key: r.subDivision, label: r.subDivision, counts: r }))}
          />
        }
        table={
          <ChartTable
            caption="SDOP-वार B प्रोफ़ार्मा की स्थिति"
            headers={["SDOP", "पात्र कैडर", "इस अवधि में भरा", "अवधि बीत गई", "कभी नहीं भरा", "स्वीकृति लंबित", "कुल फ़ाइलिंग"]}
            rows={[
              ...data.subDivisions.map((r) => [r.subDivision, r.eligible, r.filedCurrent, r.overdue, r.neverFiled, r.pendingApproval, r.filings]),
              ["कुल", t.eligible, t.filedCurrent, t.overdue, t.neverFiled, t.pendingApproval, t.filings],
            ]}
          />
        }
      />

      <div className="dash-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--space-4)", flexWrap: "wrap", marginBottom: "var(--space-5)" }}>
          <div>
            <h3 className="t-h4">थाना-वार B प्रोफ़ार्मा</h3>
            <p className="t-caption" style={{ marginTop: 2 }}>हर थाने के पात्र कैडर और उनकी स्थिति। जिन थानों में कोई पात्र कैडर नहीं, वे भी 0 के साथ दिखते हैं।</p>
          </div>
          {data.subDivisions.length > 1 && (
            <select className="input" value={sd} onChange={(e) => setSd(e.target.value)} aria-label="SDOP चुनें" style={{ width: "auto", minWidth: 160 }}>
              <option value="">सभी SDOP</option>
              {data.subDivisions.map((r) => (
                <option key={r.subDivision} value={r.subDivision}>{r.subDivision}</option>
              ))}
            </select>
          )}
        </div>
        <ChartTable
          caption="थाना-वार B प्रोफ़ार्मा"
          headers={["थाना", "SDOP", "पात्र कैडर", "इस अवधि में भरा", "अवधि बीत गई", "कभी नहीं भरा", "स्वीकृति लंबित", "कुल फ़ाइलिंग"]}
          rows={thanaRows.map((r) => [r.thana, r.subDivision ?? "—", r.eligible, r.filedCurrent, r.overdue, r.neverFiled, r.pendingApproval, r.filings])}
        />
        {data.outsideStations > 0 && (
          <p className="t-caption" style={{ marginTop: "var(--space-3)", color: "var(--amber)" }}>
            {formatCount(data.outsideStations)} पात्र कैडर ऐसे थाने के हैं जो 23 थानों में नहीं है — कुल में गिने गए हैं, किसी थाने की पंक्ति में नहीं।
          </p>
        )}
      </div>

      <ChartCard
        title="मासिक दाखिल B प्रोफ़ार्मा"
        sub="पिछले 6 महीनों में कितनी फ़ाइलिंग स्वीकृत होकर दर्ज हुईं (IST माह)।"
        chart={<MonthlyBars data={data.monthly} />}
        table={
          <ChartTable
            caption="मासिक दाखिल B प्रोफ़ार्मा"
            headers={["माह", "फ़ाइलिंग"]}
            rows={data.monthly.map((m) => [monthLabel(m.month), m.filings])}
          />
        }
      />
    </div>
  );
}
