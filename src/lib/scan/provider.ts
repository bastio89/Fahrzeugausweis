import type { ExtractionResult } from "./schema";

export type ExtractionInput = { image: Buffer; mimeType: string; includeHolder: boolean };

export type ExtractionRun = {
  result: ExtractionResult;
  usage: { inputTokens: number | null; outputTokens: number | null };
  attempts: number;
  model: string;
};

/** A vision model that reads the fields of a Fahrzeugausweis. */
export interface ExtractionProvider {
  readonly name: string;
  readonly model: string;
  extract(input: ExtractionInput): Promise<ExtractionRun>;
}

export type ExtractionErrorCode = "not_configured" | "invalid_response" | "provider_error" | "timeout";

export class ExtractionError extends Error {
  constructor(
    public readonly code: ExtractionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ExtractionError";
  }
}
