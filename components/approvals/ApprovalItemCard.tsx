"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, X, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import {
  approveCadreChange,
  rejectCadreChange,
  approveCadreCreateRequest,
  rejectCadreCreateRequest,
  getRole,
  type WireCadreChange,
  type WireCadreCreateRequest,
} from "@/lib/api";
import { fieldLabel, displayValue, ROLE_LABELS, STATUS_LABELS, STATUS_TONE, isActionable } from "@/lib/approvals";
import { formatDate } from "@/lib/cadres";

export type ApprovalItem =
  | { kind: "change"; data: WireCadreChange }
  | { kind: "create"; data: WireCadreCreateRequest };

// Every draft field worth showing on the create-request card, in a fixed,
// readable order -- required core first, then the optional facts. Deliberately
// excludes avatarKey/2/3 (rendered as photo previews instead) and avatarUrl/2/3
// (the preview source, not a fact to list).
const DRAFT_FIELD_ORDER = [
  "name",
  "phone",
  "thana",
  "currentAddress",
  "designation",
  "category",
  "permanentAddress",
  "residingVillage",
  "subDivision",
  "district",
  "gender",
  "caste",
  "dateOfBirth",
  "fatherName",
  "motherName",
  "spouseName",
  "surrenderDate",
  "surrenderLocation",
  "surrenderOrigin",
  "otherOriginType",
  "surrenderYear",
  "verificationOffice",
  "supervisoryOffice",
  "incident",
  "familyGroupInfo",
  "priorityCategory",
  "hasAadhaar",
  "hasBankAccount",
  "hasAbProforma",
  "hasAgreementLetter",
] as const;

function metaRow(label: string, value: string) {
  return (
    <div key={label} style={{ display: "flex", gap: "var(--space-3)", padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
      <span style={{ width: 180, flexShrink: 0, fontSize: "0.75rem", color: "var(--text-tertiary)" }}>{label}</span>
      <span style={{ fontSize: "0.8125rem", color: "var(--text-primary)", fontWeight: 500 }}>{value}</span>
    </div>
  );
}

function ApprovalChain({ item }: { item: ApprovalItem }) {
  const d = item.data;
  const rungs: { label: string; needed: boolean; by?: { id: number; name: string }; at?: string }[] = [
    { label: "प्रशासक", needed: d.needsAdmin, by: d.adminApprovedBy, at: d.adminApprovedAt },
    { label: "वरिष्ठ प्रशासक", needed: d.needsSuperAdmin, by: d.superAdminApprovedBy, at: d.superAdminApprovedAt },
  ].filter((r) => r.needed);

  if (rungs.length === 0) return null;

  return (
    <div style={{ display: "flex", gap: "var(--space-4)", flexWrap: "wrap" }}>
      {rungs.map((r) => (
        <div key={r.label} style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span
            style={{
              width: 18,
              height: 18,
              borderRadius: "var(--radius-full)",
              background: r.at ? "var(--emerald-soft)" : "var(--surface-sunken)",
              color: r.at ? "var(--emerald)" : "var(--text-disabled)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            {r.at && <Check size={11} strokeWidth={2.5} />}
          </span>
          <span style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>
            {r.label}
            {r.by && r.at ? ` — ${r.by.name} (${formatDate(r.at)})` : " — लंबित"}
          </span>
        </div>
      ))}
    </div>
  );
}

interface Props {
  item: ApprovalItem;
  onChanged: () => void;
  /** Checkbox state for the list page's select-all/bulk-approve bar. Omitted entirely (no checkbox rendered) when the item isn't actionable by this caller. */
  selected?: boolean;
  onToggleSelect?: () => void;
}

export default function ApprovalItemCard({ item, onChanged, selected, onToggleSelect }: Props) {
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  // Collapsed by default -- a change/create with many fields would otherwise
  // push its own action buttons (and every card after it) off screen.
  const [expanded, setExpanded] = useState(false);

  const d = item.data;
  const status = STATUS_LABELS[d.status] ?? d.status;
  const tone = STATUS_TONE[d.status] ?? "neutral";
  const myRole = getRole();
  const canAct = isActionable(d, myRole);
  const bodyCount =
    item.kind === "change"
      ? Object.keys(item.data.changes).length
      : DRAFT_FIELD_ORDER.filter((f) => {
          const v = item.data.draft[f];
          return v !== undefined && v !== null && v !== "";
        }).length;

  function approve() {
    setBusy(true);
    setActionError(null);
    const req = item.kind === "change" ? approveCadreChange(d.id) : approveCadreCreateRequest(d.id);
    req
      .then(onChanged)
      .catch(() => setActionError("स्वीकृति विफल रही। पुनः प्रयास करें।"))
      .finally(() => setBusy(false));
  }

  function confirmReject() {
    if (!reason.trim()) return;
    setBusy(true);
    setActionError(null);
    const req =
      item.kind === "change"
        ? rejectCadreChange(d.id, reason.trim())
        : rejectCadreCreateRequest(d.id, reason.trim());
    req
      .then(() => {
        setRejecting(false);
        setReason("");
        onChanged();
      })
      .catch(() => setActionError("अस्वीकृति विफल रही। पुनः प्रयास करें।"))
      .finally(() => setBusy(false));
  }

  return (
    <div className="dash-card" style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--space-3)" }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-3)" }}>
          {canAct && onToggleSelect && (
            <input
              type="checkbox"
              checked={selected ?? false}
              onChange={onToggleSelect}
              aria-label="स्वीकृति हेतु चुनें"
              style={{ width: 18, height: 18, marginTop: 3, accentColor: "var(--brand)", cursor: "pointer", flexShrink: 0 }}
            />
          )}
          {item.kind === "create" && item.data.draft.avatarUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.data.draft.avatarUrl} alt="" style={{ width: 40, height: 40, borderRadius: "var(--radius-md)", objectFit: "cover", flexShrink: 0 }} />
          )}
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexWrap: "wrap" }}>
              <span className="t-h4">{item.kind === "change" ? (item.data.cadre?.name ?? `कैडर #${item.data.cadreId}`) : item.data.draft.name}</span>
              <Badge tone={item.kind === "create" ? "brand" : "neutral"}>{item.kind === "create" ? "नया कैडर अनुरोध" : "परिवर्तन अनुरोध"}</Badge>
              <Badge tone={tone}>{status}</Badge>
            </div>
            {item.kind === "change" && item.data.cadre?.serialNumber && (
              <p className="t-caption" style={{ marginTop: "2px" }}>क्रमांक: {item.data.cadre.serialNumber}</p>
            )}
          </div>
        </div>
        <span className="t-caption tabular-nums" style={{ whiteSpace: "nowrap" }}>{formatDate(d.submittedAt)}</span>
      </div>

      {/* Submitter */}
      <div style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>
        <span style={{ fontWeight: 600 }}>{d.submittedBy.name}</span>
        <span style={{ color: "var(--text-tertiary)" }}> ({ROLE_LABELS[d.submittedBy.role] ?? d.submittedBy.role}) ने प्रस्तावित किया</span>
      </div>

      {d.note && (
        <p style={{ fontSize: "0.8125rem", color: "var(--text-secondary)", fontStyle: "italic" }}>“{d.note}”</p>
      )}

      {/* Approval chain */}
      <ApprovalChain item={item} />

      {d.status === "rejected" && d.decidedReason && (
        <p style={{ fontSize: "0.8125rem", color: "var(--rose)" }}>
          <strong>अस्वीकृति का कारण:</strong> {d.decidedReason}
        </p>
      )}
      {d.status === "stale" && (
        <p style={{ fontSize: "0.8125rem", color: "var(--rose)" }}>
          मूल कैडर का मान इस अनुरोध के बाद बदल चुका है — यह लागू नहीं किया गया।
        </p>
      )}

      {/* Duplicate warning (create requests only) */}
      {item.kind === "create" && item.data.duplicateWarning && (
        <div style={{ background: "var(--amber-soft)", borderRadius: "var(--radius-md)", padding: "var(--space-3)" }}>
          <p style={{ fontSize: "0.8125rem", fontWeight: 700, color: "var(--amber)", marginBottom: "var(--space-2)" }}>
            ⚠ संभावित डुप्लिकेट मिला
          </p>
          {item.data.duplicateWarning.cadres.map((c) => (
            <div
              key={`c${c.id}`}
              style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "var(--space-2)", padding: "4px 0", fontSize: "0.75rem", color: "var(--text-secondary)" }}
            >
              <span>
                मौजूदा कैडर: <strong>{c.name}</strong> {c.serialNumber ? `(${c.serialNumber})` : ""} — {c.thana}
                {c.fatherName ? ` — पिता: ${c.fatherName}` : ""}
              </span>
              {c.matchedFather && <Badge tone="pending">पिता का नाम मेल खाता है</Badge>}
              {c.samePhone && <Badge tone="pending">मोबाइल नंबर वही है</Badge>}
              {/* The existing record opens in a new tab so the approval screen keeps its place. */}
              <Link
                href={`/records/${c.id}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--brand-strong)", fontWeight: 600 }}
              >
                पूरा रिकॉर्ड देखें <ExternalLink size={12} strokeWidth={2} />
              </Link>
            </div>
          ))}
          {item.data.duplicateWarning.createRequests.map((r) => (
            <p key={`r${r.id}`} style={{ fontSize: "0.75rem", color: "var(--text-secondary)", padding: "4px 0" }}>
              अन्य लंबित अनुरोध: <strong>{r.name}</strong>
              {r.fatherName ? ` — पिता: ${r.fatherName}` : ""}
              {r.phone ? ` — मोबाइल: ${r.phone}` : ""} — {r.submittedBy} द्वारा
              <span style={{ color: "var(--text-tertiary)" }}> (अनुरोध #{r.id} — अनुरोध सूची में खोजें)</span>
            </p>
          ))}
        </div>
      )}

      {actionError && <p style={{ fontSize: "0.8125rem", color: "var(--rose)" }}>{actionError}</p>}

      {/* Actions -- only when this caller's role matches the outstanding rung.
          Kept above the (often long) diff/draft body so approving/rejecting
          never requires expanding it first. */}
      {canAct && (
        rejecting ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            <textarea
              className="input"
              placeholder="अस्वीकृति का कारण लिखें..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              style={{ resize: "vertical", fontFamily: "inherit" }}
            />
            <div style={{ display: "flex", gap: "var(--space-2)" }}>
              <Button variant="danger" size="sm" disabled={!reason.trim() || busy} onClick={confirmReject}>
                {busy ? "भेजा जा रहा है..." : "अस्वीकृति की पुष्टि करें"}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => { setRejecting(false); setReason(""); }}>
                रद्द करें
              </Button>
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", gap: "var(--space-2)" }}>
            <Button variant="primary" size="sm" disabled={busy} onClick={approve}>
              <Check size={14} strokeWidth={2} /> स्वीकृत करें
            </Button>
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => { setRejecting(true); setActionError(null); }}>
              <X size={14} strokeWidth={2} /> अस्वीकार करें
            </Button>
          </div>
        )
      )}

      {/* Body toggle -- collapsed by default; the full diff/draft is one click away. */}
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        style={{ display: "flex", alignItems: "center", gap: "var(--space-1)", alignSelf: "flex-start", background: "none", border: "none", padding: 0, cursor: "pointer", color: "var(--brand-strong)", fontSize: "0.8125rem", fontWeight: 600 }}
      >
        {expanded ? <ChevronUp size={16} strokeWidth={2} /> : <ChevronDown size={16} strokeWidth={2} />}
        {expanded ? "विवरण छुपाएं" : `पूरा विवरण देखें (${bodyCount} ${item.kind === "change" ? "परिवर्तन" : "फ़ील्ड"})`}
      </button>

      {/* Body: diff table for a change, full draft for a create */}
      {expanded && (item.kind === "change" ? (
        <div>
          {Object.entries(item.data.changes).map(([field, entry]) => (
            <div key={field} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
              <div style={{ fontSize: "0.75rem", color: "var(--text-tertiary)", marginBottom: "4px" }}>{fieldLabel(field)}</div>
              {entry.oldUrl !== undefined || entry.newUrl !== undefined ? (
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {entry.oldUrl ? <img src={entry.oldUrl} alt="पुरानी फ़ोटो" style={{ width: 56, height: 56, borderRadius: "var(--radius-md)", objectFit: "cover", opacity: 0.6 }} /> : <span className="t-caption">कोई फ़ोटो नहीं</span>}
                  <span style={{ color: "var(--text-tertiary)" }}>→</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {entry.newUrl ? <img src={entry.newUrl} alt="नई फ़ोटो" style={{ width: 72, height: 72, borderRadius: "var(--radius-md)", objectFit: "cover" }} /> : <span className="t-caption">हटाई गई</span>}
                </div>
              ) : (
                <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                  <span style={{ fontSize: "0.8125rem", color: "var(--text-tertiary)", textDecoration: "line-through" }}>
                    {displayValue(field, entry.old)}
                  </span>
                  <span style={{ color: "var(--text-tertiary)" }}>→</span>
                  <span style={{ fontSize: "0.8125rem", color: "var(--text-primary)", fontWeight: 600 }}>
                    {displayValue(field, entry.new)}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div>
          {(item.data.draft.avatarUrl || item.data.draft.avatarUrl2 || item.data.draft.avatarUrl3) && (
            <div style={{ display: "flex", gap: "var(--space-3)", marginBottom: "var(--space-3)" }}>
              {[item.data.draft.avatarUrl, item.data.draft.avatarUrl2, item.data.draft.avatarUrl3]
                .filter((u): u is string => Boolean(u))
                // eslint-disable-next-line @next/next/no-img-element
                .map((u, i) => <img key={i} src={u} alt="कैडर फ़ोटो" style={{ width: 72, height: 72, borderRadius: "var(--radius-md)", objectFit: "cover" }} />)}
            </div>
          )}
          {DRAFT_FIELD_ORDER.filter((f) => {
            const v = item.data.draft[f];
            return v !== undefined && v !== null && v !== "";
          }).map((f) => metaRow(fieldLabel(f), displayValue(f, item.data.draft[f])))}
        </div>
      ))}
    </div>
  );
}
