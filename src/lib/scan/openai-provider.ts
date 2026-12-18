import OpenAI from "openai";
import type { ChatCompletionCreateParamsNonStreaming } from "openai/resources/chat/completions";
import { buildReceiptPrompt, RECEIPT_USER_INSTRUCTION } from "@/lib/receipts/prompt";
import { receiptJsonSchema, toReceiptReading, type ReceiptReading } from "@/lib/receipts/schema";
import { buildSystemPrompt, USER_INSTRUCTION } from "./prompt";
import { extractionJsonSchema, toExtractionResult } from "./schema";
import {
  ExtractionError,
  type ExtractionInput,
  type ExtractionProvider,
  type ExtractionRun,
  type ProviderRun,
  type ReceiptInput,
  type ReceiptProvider,
} from "./provider";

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
export class OpenAiCompatibleProvider implements ExtractionProvider, ReceiptProvider {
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

  private request(opts: { system: string; instruction: string; image: Buffer; mimeType: string; schemaName: string; schema: object }) {
    const { jsonMode } = this.config;
    const params: ChatCompletionCreateParamsNonStreaming = {
      model: this.model,
      messages: [
        { role: "system", content: opts.system },
        {
          role: "user",
          content: [
            { type: "text", text: opts.instruction },
            {
              type: "image_url",
              image_url: { url: `data:${opts.mimeType};base64,${opts.image.toString("base64")}`, detail: "high" },
            },
          ],
        },
      ],
      response_format:
        jsonMode === "json_schema"
          ? { type: "json_schema", json_schema: { name: opts.schemaName, strict: true, schema: opts.schema as Record<string, unknown> } }
          : { type: "json_object" },
    };
    if (this.config.temperature !== null) params.temperature = this.config.temperature;
    if (this.config.maxTokens) params.max_tokens = this.config.maxTokens;
    return params;
  }

  /** Sends the request; on an answer that does not parse, asks once more. */
  private async complete<T>(params: ChatCompletionCreateParamsNonStreaming, parse: (json: unknown) => T): Promise<ProviderRun<T>> {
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
        return {
          result: parse(parseJsonAnswer(content)),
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

  async extract(input: ExtractionInput): Promise<ExtractionRun> {
    const params = this.request({
      system: buildSystemPrompt({ includeHolder: input.includeHolder, jsonMode: this.config.jsonMode }),
      instruction: USER_INSTRUCTION,
      image: input.image,
      mimeType: input.mimeType,
      schemaName: "fahrzeugausweis",
      schema: extractionJsonSchema(input.includeHolder),
    });
    return this.complete(params, (json) => toExtractionResult(json, input.includeHolder));
  }

  async readReceipt(input: ReceiptInput): Promise<ProviderRun<ReceiptReading>> {
    const params = this.request({
      system: buildReceiptPrompt({ jsonMode: this.config.jsonMode, today: input.today }),
      instruction: RECEIPT_USER_INSTRUCTION,
      image: input.image,
      mimeType: input.mimeType,
      schemaName: "beleg",
      schema: receiptJsonSchema(),
    });
    return this.complete(params, (json) => toReceiptReading(json, input.today));
  }
}
