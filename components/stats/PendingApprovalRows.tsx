"use client";

import { useState } from "react";
import type { PendingApprovalsStats, PendingBucket } from "@/lib/api";
import { formatCount } from "./chartUtils";

// The four ladders a request can be waiting in. Nominal categories -> the categorical series
// tokens (same four hues the rest of /stats uses), every one named in the legend.
export const PENDING_QUEUES = [
  { key: "changes", label: "कैडर जानकारी में बदलाव", color: "var(--chart-cat-1)" },
  { key: "create", label: "नए कैडर जोड़ने के अनुरोध", color: "var(--chart-cat-2)" },
  { key: "proformaA", label: "AB प्रोफ़ार्मा", color: "var(--chart-cat-3)" },
  { key: "proformaB", label: "B प्रोफ़ार्मा", color: "var(--chart-cat-4)" },
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days since `iso` (0 = today), or null for an empty bucket. */
export function waitingDays(iso: string | null): number | null {
  if (iso === null) return null;
  return Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / DAY_MS));
}

export const formatWait = (days: number | null) => (days === null ? "—" : days === 0 ? "आज" : `${formatCount(days)} दिन`);

interface DisplayRow {
  key: string;
  label: string;
  caption?: string;
  bucket: PendingBucket;
}

interface PendingApprovalRowsProps {
  data: PendingApprovalsStats;
  ariaLabel: string;
}

/** The SDOP rows as the chart draws them (name + sub-division); shared with the table twin. */
export function sdopRows(data: PendingApprovalsStats): DisplayRow[] {
  return data.rows.map((r) => ({
    key: r.subDivision,
    label: r.admins.length > 0 ? r.admins.map((a) => a.name).join(", ") : "कोई SDOP नियुक्त नहीं",
    caption: r.subDivision,
    bucket: r,
  }));
}

// One bar per SDOP, all on ONE scale (the largest backlog fills the track), so a longer bar is
// always a bigger backlog -- unlike a 100% bar, which would hide exactly the size that tells
// you whom to call. Each bar is split by request type; the oldest wait is printed beside it
// because a small-but-ancient backlog is as good a reason to phone someone as a large one.
// HQ's own queue is drawn apart from the SDOPs: it is the same backlog one rung up, not
// another person to call.
export default function PendingApprovalRows({ data, ariaLabel }: PendingApprovalRowsProps) {
  const [active, setActive] = useState<string | null>(null);
  const rows = sdopRows(data);
  const scaleMax = Math.max(1, ...rows.map((r) => r.bucket.total), data.hq.total);

  const bar = (b: PendingBucket) => (
    <div style={{ flex: 1, height: 14, background: "var(--track)", borderRadius: "var(--radius-sm)", overflow: "hidden" }}>
      <div style={{ display: "flex", gap: 2, height: "100%", width: `${(b.total / scaleMax) * 100}%`, transition: "width 0.5s var(--ease)" }}>
        {PENDING_QUEUES.map((q) => (b[q.key] > 0 ? <div key={q.key} style={{ flexGrow: b[q.key], flexBasis: 0, minWidth: 2, background: q.color }} /> : null))}
      </div>
    </div>
  );

  const line = (r: DisplayRow, hq = false) => {
    const wait = waitingDays(r.bucket.oldestSubmittedAt);
    return (
      <li
        key={r.key}
        tabIndex={0}
        onPointerEnter={() => setActive(r.key)}
        onFocus={() => setActive(r.key)}
        onBlur={() => setActive(null)}
        aria-label={`${r.label}${r.caption ? `, ${r.caption}` : ""}: ${PENDING_QUEUES.map((q) => `${q.label} ${r.bucket[q.key]}`).join(", ")}, कुल ${r.bucket.total}, सबसे पुराना ${formatWait(wait)}`}
        style={{ position: "relative", outline: "none", display: "flex", alignItems: "center", gap: "var(--space-3)", opacity: active === null || active === r.key ? 1 : 0.6, transition: "opacity 0.15s var(--ease)" }}
      >
        <span style={{ width: 168, flexShrink: 0, lineHeight: 1.25 }}>
          <span style={{ display: "block", fontSize: "0.8125rem", fontWeight: 600, color: hq ? "var(--text-secondary)" : "var(--text-primary)" }}>{r.label}</span>
          {r.caption && <span className="t-caption">{r.caption}</span>}
        </span>
        {bar(r.bucket)}
        <span className="tabular-nums" style={{ width: 36, textAlign: "right", fontSize: "0.8125rem", fontWeight: 700, color: "var(--text-primary)" }}>
          {formatCount(r.bucket.total)}
        </span>
        <span className="t-caption tabular-nums" style={{ width: 76, textAlign: "right" }} title="सबसे पुराना लंबित अनुरोध">
          {r.bucket.total === 0 ? "—" : formatWait(wait)}
        </span>

        {active === r.key && r.bucket.total > 0 && (
          <div className="chart-tooltip" style={{ left: "55%", top: 0 }}>
            <div className="t-caption">
              {r.label}
              {r.caption ? ` · ${r.caption}` : ""} · कुल {formatCount(r.bucket.total)}
            </div>
            {PENDING_QUEUES.map((q) => (
              <div key={q.key} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginTop: 2 }}>
                <span style={{ width: 12, height: 3, borderRadius: 2, background: q.color, flexShrink: 0 }} />
                <strong className="tabular-nums" style={{ fontSize: "0.875rem", color: "var(--text-primary)" }}>
                  {formatCount(r.bucket[q.key])}
                </strong>
                <span className="t-caption">{q.label}</span>
              </div>
            ))}
          </div>
        )}
      </li>
    );
  };

  return (
    <div>
      <ul style={{ listStyle: "none", margin: 0, padding: 0, marginBottom: "var(--space-4)", display: "flex", flexWrap: "wrap", gap: "var(--space-2) var(--space-5)" }}>
        {PENDING_QUEUES.map((q) => (
          <li key={q.key} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: q.color, flexShrink: 0 }} />
            <span className="t-caption" style={{ fontWeight: 500 }}>{q.label}</span>
          </li>
        ))}
      </ul>

      <div style={{ display: "flex", gap: "var(--space-3)", marginBottom: "var(--space-2)" }} aria-hidden>
        <span className="t-overline" style={{ width: 168, flexShrink: 0 }}>SDOP</span>
        <span className="t-overline" style={{ flex: 1 }}>लंबित अनुरोध</span>
        <span className="t-overline" style={{ width: 36, textAlign: "right" }}>कुल</span>
        <span className="t-overline" style={{ width: 76, textAlign: "right" }}>सबसे पुराना</span>
      </div>

      <ul aria-label={ariaLabel} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "var(--space-3)" }} onPointerLeave={() => setActive(null)}>
        {rows.map((r) => line(r))}
      </ul>

      <ul aria-label="HQ की कतार" style={{ listStyle: "none", margin: 0, padding: 0, marginTop: "var(--space-4)", paddingTop: "var(--space-4)", borderTop: "1px solid var(--border)" }} onPointerLeave={() => setActive(null)}>
        {line({ key: "hq", label: "HQ (मुख्यालय)", caption: "SDOP के बाद की कतार", bucket: data.hq }, true)}
      </ul>
    </div>
  );
}
