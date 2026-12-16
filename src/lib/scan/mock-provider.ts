import sharp from "sharp";
import { REGISTRATION_FIELDS } from "@/lib/registration/fields";
import type { ExtractionInput, ExtractionProvider, ExtractionRun } from "./provider";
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
 */
export class MockProvider implements ExtractionProvider {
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
}
