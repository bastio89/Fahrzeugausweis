import OpenAI from "openai";
import type { ChatCompletionCreateParamsNonStreaming } from "openai/resources/chat/completions";
import { buildSystemPrompt, USER_INSTRUCTION } from "./prompt";
import { extractionJsonSchema, toExtractionResult } from "./schema";
import { ExtractionError, type ExtractionInput, type ExtractionProvider, type ExtractionRun } from "./provider";

export type OpenAiProviderConfig = {
  baseURL?: string;
  apiKey: string;
  model: string;
  jsonMode: "json_schema" | "json_object";
  timeoutMs: number;
  temperature: number | null;
  maxTokens: number | null;
};

export function openAiConfigFromEnv(env: NodeJS.ProcessEnv = process.env): OpenAiProviderConfig {
  const temp = env.AI_TEMPERATURE;
  return {
    baseURL: env.AI_BASE_URL || undefined,
    apiKey: env.AI_API_KEY ?? "",
    model: env.AI_MODEL ?? "",
    jsonMode: env.AI_JSON_MODE === "json_object" ? "json_object" : "json_schema",
    timeoutMs: Number(env.AI_TIMEOUT_MS ?? 60_000),
    temperature: temp === "none" ? null : temp ? Number(temp) : 0,
    maxTokens: env.AI_MAX_TOKENS ? Number(env.AI_MAX_TOKENS) : null,
  };
}

/** Extracts the first JSON object from a model answer (tolerates ```json fences and prose). */
export function parseJsonAnswer(content: string): unknown {
  const trimmed = content.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1] : trimmed.slice(trimmed.indexOf("{"), trimmed.lastIndexOf("}") + 1);
    return JSON.parse(candidate);
  }
}

/**
 * Any provider with an OpenAI-compatible Chat Completions API and image input.
 * Answers are validated with Zod; one retry on an invalid answer.
 */
export class OpenAiCompatibleProvider implements ExtractionProvider {
  readonly name = "openai";
  readonly model: string;
  private client: OpenAI;

  constructor(private config: OpenAiProviderConfig) {
    if (!config.apiKey || !config.model) {
      throw new ExtractionError("not_configured", "AI_API_KEY and AI_MODEL must be set");
    }
    this.model = config.model;
    this.client = new OpenAI({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
      timeout: config.timeoutMs,
      maxRetries: 1,
    });
  }

  private request(input: ExtractionInput): ChatCompletionCreateParamsNonStreaming {
    const { jsonMode } = this.config;
    const params: ChatCompletionCreateParamsNonStreaming = {
      model: this.model,
      messages: [
        { role: "system", content: buildSystemPrompt({ includeHolder: input.includeHolder, jsonMode }) },
        {
          role: "user",
          content: [
            { type: "text", text: USER_INSTRUCTION },
            {
              type: "image_url",
              image_url: { url: `data:${input.mimeType};base64,${input.image.toString("base64")}`, detail: "high" },
            },
          ],
        },
      ],
      response_format:
        jsonMode === "json_schema"
          ? {
              type: "json_schema",
              json_schema: { name: "fahrzeugausweis", strict: true, schema: extractionJsonSchema(input.includeHolder) },
            }
          : { type: "json_object" },
    };
    if (this.config.temperature !== null) params.temperature = this.config.temperature;
    if (this.config.maxTokens) params.max_tokens = this.config.maxTokens;
    return params;
  }

  async extract(input: ExtractionInput): Promise<ExtractionRun> {
    const params = this.request(input);
    let inputTokens = 0;
    let outputTokens = 0;
    let lastError = "";
    for (let attempt = 1; attempt <= 2; attempt++) {
      let content: string | null | undefined;
      try {
        const res = await this.client.chat.completions.create(params);
        inputTokens += res.usage?.prompt_tokens ?? 0;
        outputTokens += res.usage?.completion_tokens ?? 0;
        content = res.choices[0]?.message?.content;
      } catch (err) {
        if (err instanceof OpenAI.APIConnectionTimeoutError) throw new ExtractionError("timeout", "Provider timed out");
        const status = err instanceof OpenAI.APIError ? err.status : undefined;
        throw new ExtractionError("provider_error", `Provider request failed${status ? ` (HTTP ${status})` : ""}`);
      }
      try {
        if (!content) throw new Error("empty answer");
        const result = toExtractionResult(parseJsonAnswer(content), input.includeHolder);
        return {
          result,
          usage: { inputTokens: inputTokens || null, outputTokens: outputTokens || null },
          attempts: attempt,
          model: this.model,
        };
      } catch (err) {
        lastError = err instanceof Error ? err.message.slice(0, 300) : "invalid answer";
      }
    }
    throw new ExtractionError("invalid_response", `Invalid answer after 2 attempts: ${lastError}`);
  }
}
