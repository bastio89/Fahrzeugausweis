import OpenAI from "openai";
import sharp from "sharp";
import type { ChatCompletionCreateParamsNonStreaming } from "openai/resources/chat/completions";
import { DOC_USER_INSTRUCTION, docJsonSchema, docSystemPrompt, toDocReadResult, type DocKind, type DocReadResult } from "./documents";
import { parseJsonAnswer, type OpenAiProviderConfig } from "./openai-provider";
import { ExtractionError } from "./provider";

export type DocReadInput = {
  kind: DocKind;
  image: Buffer;
  mimeType: string;
  /** Which form asked: a fuel receipt is likelier on the fuel log. Only the mock uses it. */
  hint?: "fuel" | "cost" | "service";
};

export type DocReadRun = {
  result: DocReadResult;
  usage: { inputTokens: number | null; outputTokens: number | null };
  model: string;
};

export interface DocumentReader {
  readonly name: string;
  readonly model: string;
  read(input: DocReadInput): Promise<DocReadRun>;
}

/** Any OpenAI-compatible vision model, like the registration scan. One retry on an invalid answer. */
export class OpenAiDocumentReader implements DocumentReader {
  readonly name = "openai";
  readonly model: string;
  private client: OpenAI;

  constructor(private config: OpenAiProviderConfig) {
    if (!config.apiKey || !config.model) throw new ExtractionError("not_configured", "AI_API_KEY and AI_MODEL must be set");
    this.model = config.model;
    this.client = new OpenAI({ apiKey: config.apiKey, baseURL: config.baseURL, timeout: config.timeoutMs, maxRetries: 1 });
  }

  async read(input: DocReadInput): Promise<DocReadRun> {
    const params: ChatCompletionCreateParamsNonStreaming = {
      model: this.model,
      messages: [
        { role: "system", content: docSystemPrompt(input.kind) },
        {
          role: "user",
          content: [
            { type: "text", text: DOC_USER_INSTRUCTION },
            { type: "image_url", image_url: { url: `data:${input.mimeType};base64,${input.image.toString("base64")}`, detail: "high" } },
          ],
        },
      ],
      response_format:
        this.config.jsonMode === "json_schema"
          ? { type: "json_schema", json_schema: { name: `vehicle_${input.kind}`, strict: true, schema: docJsonSchema(input.kind) } }
          : { type: "json_object" },
    };
    if (this.config.temperature !== null) params.temperature = this.config.temperature;
    if (this.config.maxTokens) params.max_tokens = this.config.maxTokens;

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
          result: toDocReadResult(input.kind, parseJsonAnswer(content)),
          usage: { inputTokens: inputTokens || null, outputTokens: outputTokens || null },
          model: this.model,
        };
      } catch (err) {
        lastError = err instanceof Error ? err.message.slice(0, 300) : "invalid answer";
      }
    }
    throw new ExtractionError("invalid_response", `Invalid answer after 2 attempts: ${lastError}`);
  }
}

/** Example values from the mock, so the forms can be tried and tested without a model. */
export const MOCK_READINGS = {
  fuel: { type: "fuel", vendor: "Tankstelle Muster", date: "2026-03-14", totalChf: 80.75, quantity: 42.5, unit: "l", odometerKm: null, description: "Bleifrei 95" },
  invoice: {
    type: "service",
    vendor: "Garage Muster AG",
    date: "2026-03-14",
    totalChf: 486.35,
    quantity: null,
    unit: null,
    odometerKm: 84500,
    description: "Jahresservice mit Ölwechsel",
  },
  policy: { insurer: "Muster Versicherung AG", coverage: "full", premiumChf: 1180.4, renewalDate: "2027-12-31", noticeMonths: 3 },
  mfkNotice: { appointmentDate: "2027-02-15", deadlineDate: "2027-03-31", plate: "ZH 123456" },
} as const;

/** Test reader without external calls. Images with a long edge below 300 px are "not a document". */
export class MockDocumentReader implements DocumentReader {
  readonly name = "mock";
  readonly model = "mock";

  async read(input: DocReadInput): Promise<DocReadRun> {
    const meta = await sharp(input.image).metadata();
    const usage = { inputTokens: null, outputTokens: null };
    if (Math.max(meta.width ?? 0, meta.height ?? 0) < 300) {
      return { result: toDocReadResult(input.kind, { isDocument: false, data: null }), usage, model: this.model };
    }
    const data =
      input.kind === "receipt" ? (input.hint === "fuel" ? MOCK_READINGS.fuel : MOCK_READINGS.invoice) : input.kind === "policy" ? MOCK_READINGS.policy : MOCK_READINGS.mfkNotice;
    return { result: toDocReadResult(input.kind, { isDocument: true, data }), usage, model: this.model };
  }
}
