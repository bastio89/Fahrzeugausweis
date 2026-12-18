import type { ReceiptReading } from "@/lib/receipts/schema";
import type { ExtractionResult } from "./schema";

export type ExtractionInput = { image: Buffer; mimeType: string; includeHolder: boolean };

export type ProviderRun<T> = {
  result: T;
  usage: { inputTokens: number | null; outputTokens: number | null };
  attempts: number;
  model: string;
};

export type ExtractionRun = ProviderRun<ExtractionResult>;

/** A vision model that reads the fields of a Fahrzeugausweis. */
export interface ExtractionProvider {
  readonly name: string;
  readonly model: string;
  extract(input: ExtractionInput): Promise<ExtractionRun>;
}

export type ReceiptInput = { image: Buffer; mimeType: string; today: string };

/** A vision model that reads receipts (fuel receipts, invoices). */
export interface ReceiptProvider {
  readonly name: string;
  readonly model: string;
  readReceipt(input: ReceiptInput): Promise<ProviderRun<ReceiptReading>>;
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
