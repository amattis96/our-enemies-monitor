import type { LocalizedText, PersonClaim, Relationship } from "../model/index.ts";
import type { PersonCheck } from "../persons/gate.ts";
import { OPEN_STATUSES } from "../persons/guard.ts";
import { formatPartialDate } from "./format.ts";
import type { ReadModel } from "./read-model.ts";
import { LEGAL_STATUS_ENTRIES } from "./vocabulary.ts";

/**
 * Notices on natural persons, in both languages. One place for their wording:
 * pages, boards, Markdown, CSV, STIX and MCP all read it from here. Texts of
 * docs/automation/PERSON_GUARD.md#notices.
 */

type Text = { it: string; en: string };
export type PersonNotice = Text & {
  kind: "pending" | "open" | "status" | "victim" | "denial" | "overdue" | "objection";
};

export const PERSON_NOTICE = {
  card: {
    it: "Questa scheda raccoglie affermazioni di fonti pubbliche. La presenza nel progetto non indica colpevolezza, ostilità o coordinamento. Chi è indagato, imputato o condannato in via non definitiva è presunto innocente.",
    en: "This profile collects statements from public sources. Being in the project does not indicate guilt, hostility or coordination. Anyone under investigation, charged or convicted by a non-final decision is presumed innocent.",
  },
  victim: {
    it: "Persona indicata come bersaglio o parte lesa. Non le è attribuita alcuna responsabilità.",
    en: "Person named as a target or injured party. No responsibility is attributed to them.",
  },
  ai: {
    it: "Raccolta e verifica sono svolte da sistemi di intelligenza artificiale, senza revisione umana del singolo record salvo diversa indicazione. L'IA può commettere errori di identità, traduzione o aggiornamento. Fa fede la fonte collegata.",
    en: "Collection and verification are carried out by artificial intelligence systems, without human review of the single record unless stated otherwise. AI can make mistakes of identity, translation or updating. The linked source prevails.",
  },
  purpose: {
    it: "Progetto indipendente di informazione su interferenze, minacce ibride e dipendenze che riguardano l'Europa. Non è un registro giudiziario, non assegna punteggi alle persone e non è destinato a selezione del personale, credito, sicurezza o decisioni su singoli individui.",
    en: "Independent information project on interference, hybrid threats and dependencies affecting Europe. It is not a court register, it assigns no scores to people and it is not intended for hiring, credit, security or decisions on individuals.",
  },
  pending: {
    it: "Controllo in corso: lo stato e le fonti di questa affermazione sono in verifica.",
    en: "Check in progress: the status and the sources of this statement are being verified.",
  },
  overdue: {
    it: "Il controllo dello stato è in ritardo: l'informazione può non essere aggiornata.",
    en: "The status check is overdue: the information may be out of date.",
  },
  objection: {
    it: "Una contestazione su questa affermazione è in esame.",
    en: "An objection to this statement is under review.",
  },
  denial: {
    it: "Risulta una smentita o una replica.",
    en: "A denial or a reply is on record.",
  },
} satisfies Record<string, Text>;

const both = (text: (lang: "it" | "en") => string): Text => ({ it: text("it"), en: text("en") });
const day = (date: string | null, lang: "it" | "en") => (date ? formatPartialDate(date, lang) : "");

function claimNotices(
  claim: PersonClaim,
  check: PersonCheck,
  name: ((lang: "it" | "en") => string) | null,
): PersonNotice[] {
  const about = (text: Text): Text =>
    name ? both((lang) => `${name(lang)}. ${text[lang]}`) : text;
  const notices: PersonNotice[] = [];
  if (claim.role === "victim_or_target")
    notices.push({ kind: "victim", ...about(PERSON_NOTICE.victim) });
  if (claim.legal_status !== "not_applicable") {
    const open = OPEN_STATUSES.has(claim.legal_status);
    const status = both((lang) => {
      const who = [claim.asserted_by, day(claim.act_date, lang)].filter(Boolean).join(", ");
      const label = LEGAL_STATUS_ENTRIES[claim.legal_status].label[lang];
      return `${who}: ${label.charAt(0).toLowerCase()}${label.slice(1)}.`;
    });
    const tail = both((lang) =>
      lang === "it"
        ? ` Procedimento non concluso. Prossimo controllo entro il ${day(check.next_check, lang)}.`
        : ` Proceedings not concluded. Next check by ${day(check.next_check, lang)}.`,
    );
    notices.push({
      kind: open ? "open" : "status",
      ...about(open ? both((lang) => status[lang] + tail[lang]) : status),
    });
  }
  if (claim.denial === "recorded") notices.push({ kind: "denial", ...about(PERSON_NOTICE.denial) });
  return notices;
}

/** Notices to show beside a relationship; empty when it concerns no person. */
export function personNotices(
  r: Relationship,
  model: Pick<ReadModel, "personCheck" | "nodeLabel">,
): PersonNotice[] {
  const check = model.personCheck(r);
  if (!check) return [];
  if (check.outcome === "pending") return [{ kind: "pending", ...PERSON_NOTICE.pending }];
  const claims = r.person_claims ?? [];
  const several = claims.length > 1;
  return [
    ...claims.flatMap((claim) =>
      claimNotices(claim, check, several ? (lang) => model.nodeLabel(claim.id, lang) : null),
    ),
    ...(check.reasons.includes("check_overdue")
      ? [{ kind: "overdue" as const, ...PERSON_NOTICE.overdue }]
      : []),
    ...(check.reasons.includes("objection_under_review")
      ? [{ kind: "objection" as const, ...PERSON_NOTICE.objection }]
      : []),
  ];
}

export const personTexts = (
  r: Relationship,
  model: Pick<ReadModel, "personCheck" | "nodeLabel">,
): LocalizedText[] => personNotices(r, model).map(({ it, en }) => ({ it, en }));

/** Status of the persons tied to an event, each with the ID of its relationship. */
export function eventPersonTexts(eventId: string, model: ReadModel): Text[] {
  const own = [...model.relationshipsOf(eventId), ...model.relationshipsCiting(eventId)];
  return [...new Set(own)]
    .filter((r) => !model.isRestricted(r))
    .flatMap((r) =>
      personNotices(r, model).map((notice) => both((lang) => `${r.id}: ${notice[lang]}`)),
    );
}

/** What a profile says about its own checks. */
export function profileChecks(model: ReadModel, personId: string) {
  const own = model.relationshipsOf(personId);
  const checks = own.flatMap((r) => model.personCheck(r) ?? []);
  const claims = own.flatMap((r) => r.person_claims?.filter((c) => c.id === personId) ?? []);
  return {
    pending: checks.filter((c) => c.outcome === "pending").length,
    /** Oldest check among the statements: the profile is as fresh as its stalest one. */
    checked_at: checks.flatMap((c) => c.checked_at ?? []).sort()[0] ?? null,
    /** Only a target: with another role too, the notice stays beside each statement. */
    victim:
      claims.length > 0 &&
      claims.length === own.length &&
      claims.every((c) => c.role === "victim_or_target"),
  };
}

export type CheckQueueItem = {
  id: string;
  next_check: string;
  overdue: boolean;
  legal_statuses: PersonClaim["legal_status"][];
};

/** Statements on persons by due date, earliest first: relationship IDs only, no names. */
export function personCheckQueue(
  model: ReadModel,
  today: string,
): { pending: number; items: CheckQueueItem[] } {
  let pending = 0;
  const items: CheckQueueItem[] = [];
  for (const r of model.dataset.relationships) {
    const check = model.personCheck(r);
    if (check?.outcome === "pending") pending += 1;
    if (!check?.next_check) continue;
    items.push({
      id: r.id,
      next_check: check.next_check,
      overdue: check.next_check < today,
      legal_statuses: [...new Set((r.person_claims ?? []).map((c) => c.legal_status))],
    });
  }
  items.sort((a, b) => a.next_check.localeCompare(b.next_check) || a.id.localeCompare(b.id));
  return { pending, items };
}
