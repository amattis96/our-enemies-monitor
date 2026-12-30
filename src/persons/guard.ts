import { z } from "zod";
import { type PersonClaim, PersonClaimSchema, providerOf } from "../model/index.ts";

/**
 * Publication rule for one statement on one natural person. Pure: no network,
 * no clock, and no input about the name, the country or the party of the
 * person. It checks that the recorded facts are complete and consistent, not
 * that they are true: comparing the status with the act is the work of the
 * second verification. Protocol: docs/automation/PERSON_GUARD.md.
 */

export type Outcome = "publish" | "publish_notice" | "suspend" | "hold";
export type Decision = {
  outcome: Outcome;
  /** False for open statuses and favourable outcomes, even when a notice is shown. */
  indexable: boolean;
  reasons: string[];
  next_check: string | null;
};
type LegalStatus = PersonClaim["legal_status"];

/** Days between two checks of a status. */
export const CHECK_DAYS: Readonly<Record<LegalStatus, number>> = {
  under_investigation: 14,
  charged: 14,
  convicted_not_final: 30,
  designation_active: 30,
  not_applicable: 90,
  designation_lifted: 180,
  time_barred: 365,
  acquitted: 365,
  dismissed: 365,
  convicted_final: 365,
};
/** Proceedings not concluded: the person is presumed innocent. */
export const OPEN_STATUSES: ReadonlySet<LegalStatus> = new Set([
  "under_investigation",
  "charged",
  "convicted_not_final",
]);
/** Outcomes in favour of the person. */
export const CLEARED_STATUSES: ReadonlySet<LegalStatus> = new Set([
  "acquitted",
  "dismissed",
  "time_barred",
  "designation_lifted",
]);
const DAY = 86_400_000;

export function decidePersonClaim(raw: PersonClaim, today: string): Decision {
  const c = PersonClaimSchema.parse(raw);
  const now = Date.parse(z.iso.date().parse(today));
  const hold: string[] = [];

  if (c.minor_or_relative) hold.push("minor_or_relative");
  if (c.link_origin === "graph_derived") hold.push("graph_derived_link");
  if (c.identity !== "confirmed") hold.push("ambiguous_identity");
  if (!c.name_as_published) hold.push("name_beyond_source");
  if (c.asserted_by === null) hold.push("missing_attribution");
  if (c.basis === "press_only") hold.push("press_only");
  // Two origins protect from an unproven conduct. A victim is blamed for nothing.
  if (
    c.basis === "independent_reporting" &&
    c.independent_origins < 2 &&
    c.role !== "victim_or_target"
  )
    hold.push("single_independent_origin");
  if (c.denial === "not_searched") hold.push("denial_not_searched");
  const proposer = providerOf(c.proposer);
  const verifier = c.verifier === null ? null : providerOf(c.verifier);
  if (proposer === null || verifier === null || proposer === verifier)
    hold.push("no_independent_verifier");

  const legal = c.role === "judicial_subject" || c.role === "designated";
  if (legal !== (c.legal_status !== "not_applicable")) hold.push("role_status_mismatch");
  if (legal && c.basis !== "official_act") hold.push("legal_status_without_official_act");
  if (legal && (!c.act_date || !c.act_wording || !c.jurisdiction)) hold.push("incomplete_act");
  if (c.act_date && Date.parse(c.act_date) > now) hold.push("future_act_date");
  if (!c.checked_at) hold.push("never_checked");
  if (c.checked_at && Date.parse(c.checked_at) > now) hold.push("future_check_date");
  if (hold.length > 0 || !c.checked_at)
    return { outcome: "hold", indexable: false, reasons: hold, next_check: null };

  const every = CHECK_DAYS[c.legal_status];
  const due = Date.parse(c.checked_at) + every * DAY;
  const next_check = new Date(due).toISOString().slice(0, 10);
  const open = OPEN_STATUSES.has(c.legal_status);

  // A documented objection suspends; a plain one is only signalled, so that
  // nobody can make a record disappear with an email.
  const suspended: string[] = [];
  if (c.objection === "documented") suspended.push("documented_objection");
  // Overdue check: a notice first, then suspension, only while the case is open.
  if (open && now > due + every * DAY) suspended.push("open_status_unchecked");
  if (suspended.length > 0)
    return { outcome: "suspend", indexable: false, reasons: suspended, next_check };

  const notices: string[] = [];
  if (now > due) notices.push("check_overdue");
  if (c.objection === "received") notices.push("objection_under_review");
  return {
    outcome: notices.length > 0 ? "publish_notice" : "publish",
    indexable: !open && !CLEARED_STATUSES.has(c.legal_status),
    reasons: notices,
    next_check,
  };
}
