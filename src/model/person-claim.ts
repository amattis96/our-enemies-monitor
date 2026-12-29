import { z } from "zod";
import {
  DENIAL_STATES,
  IDENTITY_STATES,
  LEGAL_STATUSES,
  LINK_ORIGINS,
  OBJECTION_STATES,
  PERSON_CLAIM_BASES,
  PERSON_ROLES,
} from "./vocabularies.ts";

const IsoDay = z.iso.date();

/**
 * What must be known about one statement on one natural person before it can
 * be published. The shape only records the facts; the publication decision is
 * a separate rule. Complete fields do not prove that their content is true:
 * comparing the status with the act is the work of the second verification.
 */
export const PersonClaimSchema = z.strictObject({
  id: z.string().min(1).describe("ID of the person entity the statement concerns."),
  role: z
    .enum(PERSON_ROLES)
    .describe(
      "Role of the person in this statement; it may differ in another one. Definitions: vocabulary.json#/person_roles.",
    ),
  legal_status: z
    .enum(LEGAL_STATUSES)
    .describe(
      "Exact status in the act, never a stronger or weaker one. Definitions: vocabulary.json#/legal_statuses.",
    ),
  asserted_by: z
    .string()
    .min(1)
    .nullable()
    .describe("Authority or publisher that states the fact, named in the text; null when unknown."),
  link_origin: z
    .enum(LINK_ORIGINS)
    .describe(
      "Whether a source states the link or it was derived from the graph. Definitions: vocabulary.json#/link_origins.",
    ),
  basis: z
    .enum(PERSON_CLAIM_BASES)
    .describe("Kind of document behind it. Definitions: vocabulary.json#/person_claim_bases."),
  independent_origins: z
    .number()
    .int()
    .nonnegative()
    .describe("Number of distinct origins, not of articles: a relayed statement counts once."),
  act_date: IsoDay.nullable().describe("Date of the act (YYYY-MM-DD); null when unknown."),
  act_wording: z
    .string()
    .min(1)
    .nullable()
    .describe("Offence or grounds as worded in the act; null when not acquired."),
  jurisdiction: z
    .string()
    .min(1)
    .nullable()
    .describe("Jurisdiction of the act; null when unknown."),
  identity: z
    .enum(IDENTITY_STATES)
    .describe(
      "Whether the person is identified without a possible namesake. Definitions: vocabulary.json#/identity_states.",
    ),
  name_as_published: z
    .boolean()
    .describe("True when the name goes no further than the official source, which may shorten it."),
  denial: z
    .enum(DENIAL_STATES)
    .describe(
      "Whether a denial or reply was searched and found. Definitions: vocabulary.json#/denial_states.",
    ),
  minor_or_relative: z
    .boolean()
    .describe("True when the person is a minor or appears only as a relative of someone."),
  checked_at: IsoDay.nullable().describe(
    "Day the status was last checked with the authority (YYYY-MM-DD); null when never.",
  ),
  proposer: z.string().min(1).describe("Provider that proposed the statement."),
  verifier: z
    .string()
    .min(1)
    .nullable()
    .describe("Provider that verified it, different from the proposer; null when not verified."),
  objection: z
    .enum(OBJECTION_STATES)
    .describe(
      "Whether the person contests the statement. Definitions: vocabulary.json#/objection_states.",
    ),
});
export type PersonClaim = z.infer<typeof PersonClaimSchema>;
