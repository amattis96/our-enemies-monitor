import { z } from "zod";
import type { DiscoveryGenerator, GeneratorContext } from "./generators/interface.ts";

/** Results of shadow generators kept for an evaluation: not queue items, not findings. */
export const SAMPLE_SIZE = 20;

export const StructuralSampleSchema = z.strictObject({
  schema_version: z.literal("1.0.0"),
  generated_at: z.iso.datetime(),
  /** Commit of the data the results come from. */
  commit: z.string().nullable(),
  note: z.string().min(1),
  methods: z.array(
    z.strictObject({
      id: z.string().min(1),
      version: z.string().min(1),
      /** Results found, before the sample was cut. */
      total: z.int().min(0),
      results: z
        .array(
          z.strictObject({
            question: z.string().min(1),
            refs: z.array(z.string().min(1)).min(1),
            evidences: z.array(z.string().min(1)).min(1),
            alternative_explanations: z.array(z.string().min(1)).min(1),
            falsifiers: z.array(z.string().min(1)).min(1),
            /** Set by a reviewer of a provider other than the author's. */
            evaluation: z.enum(["useful", "not_useful"]).nullable(),
          }),
        )
        .max(SAMPLE_SIZE),
    }),
  ),
});
export type StructuralSample = z.infer<typeof StructuralSampleSchema>;

export async function buildStructuralSample(
  generators: readonly DiscoveryGenerator[],
  context: GeneratorContext,
  commit: string | null,
): Promise<StructuralSample> {
  const methods = await Promise.all(
    generators.map(async (generator) => {
      const candidates = await generator.generate(context);
      return {
        id: generator.metadata.id,
        version: generator.metadata.version,
        total: candidates.length,
        results: candidates.slice(0, SAMPLE_SIZE).map((c) => ({
          question: c.question,
          refs: c.refs,
          evidences: c.evidences ?? [],
          alternative_explanations: c.alternative_explanations ?? [],
          falsifiers: c.falsifiers ?? [],
          evaluation: null,
        })),
      };
    }),
  );
  return StructuralSampleSchema.parse({
    schema_version: "1.0.0",
    generated_at: context.generated_at,
    commit,
    note: "Research questions of generators in shadow mode, from public records and without natural persons. No result is a relationship, a finding or a queue item.",
    methods,
  });
}
