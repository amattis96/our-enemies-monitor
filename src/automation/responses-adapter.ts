import { z } from "zod";
import { RunFailure } from "./worker.ts";

const responseSchema = z.object({
  status: z.string(),
  output: z.array(
    z.object({
      type: z.string(),
      status: z.string().optional(),
      content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
    }),
  ),
});
const endpoint = "https://api.openai.com/v1/responses";

/** Construct without network activity. Invoke only after a persistent budget reservation. */
export function responsesAdapter(options: {
  apiKey: string;
  model: string;
  instructions: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  maxOutputTokens: number;
  requireWebSearch: boolean;
  reserve: (signal: AbortSignal) => Promise<boolean>;
  send?: typeof fetch;
}) {
  if (
    !options.apiKey.trim() ||
    !options.model.trim() ||
    !options.instructions.trim() ||
    !/^[a-zA-Z0-9_-]{1,64}$/.test(options.schemaName) ||
    !Number.isSafeInteger(options.maxOutputTokens) ||
    options.maxOutputTokens < 64 ||
    options.maxOutputTokens > 16_384
  )
    throw new RunFailure("PROVIDER_CONFIGURATION_INVALID", false);
  return async (payload: unknown, signal: AbortSignal) => {
    signal.throwIfAborted();
    if (!(await options.reserve(signal))) throw new RunFailure("PROVIDER_BUDGET_DENIED", false);
    signal.throwIfAborted();
    let result: Response;
    try {
      result = await (options.send ?? fetch)(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${options.apiKey}`,
          "Content-Type": "application/json",
        },
        redirect: "error",
        signal,
        body: JSON.stringify({
          model: options.model,
          instructions: options.instructions,
          input: JSON.stringify(payload),
          store: false,
          max_output_tokens: options.maxOutputTokens,
          text: {
            format: {
              type: "json_schema",
              name: options.schemaName,
              strict: true,
              schema: options.jsonSchema,
            },
          },
          ...(options.requireWebSearch
            ? { tools: [{ type: "web_search" }], max_tool_calls: 5 }
            : {}),
        }),
      });
    } catch (error) {
      if (signal.aborted) throw error;
      throw new RunFailure("PROVIDER_UNREACHABLE", true);
    }
    if (!result.ok) {
      const after = result.headers.get("retry-after");
      const date = after === null ? Number.NaN : Date.parse(after);
      const ms =
        after && /^\d{1,5}$/.test(after)
          ? Number(after) * 1000
          : Number.isFinite(date)
            ? Math.min(86_400_000, Math.max(0, date - Date.now()))
            : 0;
      throw new RunFailure(
        `PROVIDER_HTTP_${result.status}`,
        result.status === 429 || result.status >= 500,
        ms,
      );
    }
    const response = responseSchema.parse(await result.json());
    const messages = response.output.filter((item) => item.type === "message");
    if (response.status !== "completed" || messages.some((item) => item.status !== "completed"))
      throw new RunFailure("PROVIDER_OUTPUT_INCOMPLETE", true);
    if (
      options.requireWebSearch &&
      !response.output.some(
        (item) => item.type === "web_search_call" && item.status === "completed",
      )
    )
      throw new RunFailure("PROVIDER_SEARCH_NOT_OBSERVED", true);
    const blocks = messages.flatMap((item) => item.content ?? []);
    if (blocks.some((item) => item.type === "refusal"))
      throw new RunFailure("PROVIDER_REFUSAL", false);
    const output = blocks.filter((item) => item.type === "output_text");
    if (output.length !== 1 || !output[0]?.text)
      throw new RunFailure("PROVIDER_OUTPUT_MISSING", true);
    try {
      return JSON.parse(output[0].text) as unknown;
    } catch {
      throw new RunFailure("PROVIDER_OUTPUT_INVALID", true);
    }
  };
}
