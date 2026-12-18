import sharp from "sharp";
import { REGISTRATION_FIELDS } from "@/lib/registration/fields";
import type { ReceiptReading } from "@/lib/receipts/schema";
import { EMPTY_RECEIPT } from "@/lib/receipts/fields";
import type { ExtractionInput, ExtractionProvider, ExtractionRun, ProviderRun, ReceiptInput, ReceiptProvider } from "./provider";
import type { FieldReading } from "./schema";

/** Uncertain readings, so that the review form can be tried out without a real model. */
const MOCK_CONFIDENCE: Record<string, number> = { "23": 0.62, "27": 0.7 };

const MOCK_HOLDER: Record<string, string | null> = {
  "01-06": "MUSTER ANNA, Musterweg 1, 8000 Zürich",
  "07": "01.01.1980",
  "08": "CH",
  "09": "MUSTER-VERSICHERUNG",
  "13": null,
  "14": null,
};

/**
 * Test provider without external calls. It answers with the example values of the
 * field catalogue. Behaviour depends only on the image size, so tests can steer it:
 * - long edge below 300 px: "not a registration document"
 * - aspect ratio of 1.8 or wider: both halves visible, holder data detected
 *
 * Receipts: long edge below 300 px is no receipt, a tall image (height at least
 * 1.3 × width) a fuel receipt, anything else a garage invoice. The date is today.
 */
export class MockProvider implements ExtractionProvider, ReceiptProvider {
  readonly name = "mock";
  readonly model = "mock";

  async extract(input: ExtractionInput): Promise<ExtractionRun> {
    const meta = await sharp(input.image).metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;
    const usage = { inputTokens: null, outputTokens: null };
    if (Math.max(width, height) < 300) {
      return {
        result: { isRegistrationDocument: false, holderDataVisible: false, fields: {} },
        usage,
        attempts: 1,
        model: this.model,
      };
    }
    const holderDataVisible = height > 0 && width / height >= 1.8;
    const fields: Record<string, FieldReading> = {};
    for (const f of REGISTRATION_FIELDS) {
      if (f.side !== "vehicle") continue;
      fields[f.nr] = f.example ? { text: f.example, confidence: MOCK_CONFIDENCE[f.nr] ?? 0.96 } : { text: null, confidence: 0 };
    }
    return {
      result: {
        isRegistrationDocument: true,
        holderDataVisible,
        fields,
        holder: input.includeHolder && holderDataVisible ? { ...MOCK_HOLDER } : undefined,
      },
      usage,
      attempts: 1,
      model: this.model,
    };
  }

  async readReceipt(input: ReceiptInput): Promise<ProviderRun<ReceiptReading>> {
    const meta = await sharp(input.image).metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;
    const run = (result: ReceiptReading) => ({ result, usage: { inputTokens: null, outputTokens: null }, attempts: 1, model: this.model });
    if (Math.max(width, height) < 300) return run({ isReceipt: false, fields: { ...EMPTY_RECEIPT }, confidence: {} });
    if (height >= width * 1.3) {
      return run({
        isReceipt: true,
        fields: {
          ...EMPTY_RECEIPT,
          kind: "fuel",
          date: input.today,
          total: 79.62,
          currency: "CHF",
          quantity: 42.15,
          unit: "l",
          pricePerUnit: 1.889,
          vendor: "Mock Tankstelle",
          category: "fuel",
        },
        confidence: { kind: 0.98, date: 0.95, total: 0.97, quantity: 0.72, category: 0.95 },
      });
    }
    return run({
      isReceipt: true,
      fields: { ...EMPTY_RECEIPT, kind: "cost", date: input.today, total: 486.94, currency: "CHF", vendor: "Garage Muster AG", category: "service" },
      confidence: { kind: 0.95, date: 0.93, total: 0.96, category: 0.85 },
    });
  }
}
