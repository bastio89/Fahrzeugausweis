import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { toExtractionResult, extractionJsonSchema, fieldKey, SCAN_VEHICLE_FIELDS } from "@/lib/scan/schema";
import { buildSystemPrompt } from "@/lib/scan/prompt";
import { correctedFields, reviewIssues, reviewValues } from "@/lib/scan/review";
import { OpenAiCompatibleProvider, parseJsonAnswer, type OpenAiProviderConfig } from "@/lib/scan/openai-provider";
import { ExtractionError } from "@/lib/scan/provider";
import { guessVehicleType } from "@/lib/vehicles/guess";

const IMAGE = Buffer.from("fake-jpeg");

function answer(fields: Record<string, { text: string | null; confidence: number }> = {}, extra: Record<string, unknown> = {}) {
  const all = Object.fromEntries(SCAN_VEHICLE_FIELDS.map((nr) => [fieldKey(nr), fields[nr] ?? { text: null, confidence: 0 }]));
  return { isRegistrationDocument: true, holderDataVisible: false, fields: all, ...extra };
}

describe("extraction schema", () => {
  it("maps keys to field numbers and tolerates sloppy answers", () => {
    const r = toExtractionResult(
      {
        isRegistrationDocument: "true",
        fields: {
          f18: { text: "123456789", confidence: 97 }, // percent
          f21: "VW Golf", // bare string
          f30: { text: 1350, confidence: "0.9" }, // number and string confidence
          f26: { text: "—", confidence: 0.9 }, // empty marker
        },
      },
      false,
    );
    expect(r.isRegistrationDocument).toBe(true);
    expect(r.holderDataVisible).toBe(false);
    expect(r.fields["18"]).toEqual({ text: "123456789", confidence: 0.97 });
    expect(r.fields["21"]).toEqual({ text: "VW Golf", confidence: 0.5 });
    expect(r.fields["30"]).toEqual({ text: "1350", confidence: 0.9 });
    expect(r.fields["26"]).toEqual({ text: null, confidence: 0 });
    expect(r.fields["76"]).toEqual({ text: null, confidence: 0 }); // missing
    expect(r.holder).toBeUndefined();
  });

  it("drops holder data unless it was requested", () => {
    const json = answer({}, { holderDataVisible: true, holder: { f01_06: { text: "MUSTER ANNA", confidence: 0.9 } } });
    expect(toExtractionResult(json, false).holder).toBeUndefined();
    expect(toExtractionResult(json, true).holder?.["01-06"]).toBe("MUSTER ANNA");
  });

  it("rejects answers without the document flag", () => {
    expect(() => toExtractionResult({ fields: {} }, false)).toThrow();
  });

  it("JSON schema is strict-mode compatible", () => {
    const s = extractionJsonSchema(false) as { required: string[]; properties: Record<string, { required?: string[] }> };
    expect(s.required).toEqual(["isRegistrationDocument", "holderDataVisible", "fields"]);
    expect(s.properties.fields.required).toContain("f18");
    expect(JSON.stringify(s)).not.toContain("f01_06");
    expect(JSON.stringify(extractionJsonSchema(true))).toContain("f01_06");
  });
});

describe("prompt", () => {
  it("asks for holder data only when the user opted in", () => {
    const off = buildSystemPrompt({ includeHolder: false, jsonMode: "json_schema" });
    expect(off).toContain("Do NOT read or output any names");
    expect(off).not.toContain("f01_06");
    expect(off).toContain("f18: field 18");
    const on = buildSystemPrompt({ includeHolder: true, jsonMode: "json_schema" });
    expect(on).toContain("f01_06");
  });

  it("embeds the schema in json_object mode", () => {
    expect(buildSystemPrompt({ includeHolder: false, jsonMode: "json_object" })).toContain('"additionalProperties":false');
  });
});

describe("review values and corrections", () => {
  it("normalizes parsable values and keeps unparsable raw text", () => {
    const v = reviewValues({ "18": "123456789", "36": "15.3.19", "15": "zh123456", "76": "110", "39": "irgendwas" });
    expect(v["18"]).toBe("123.456.789");
    expect(v["36"]).toBe("15.03.2019");
    expect(v["15"]).toBe("ZH 123456");
    expect(v["39"]).toBe("irgendwas");
    expect(reviewIssues({ "18": "12345" }).some((i) => i.field === "18" && i.level === "error")).toBe(true);
  });

  it("counts only real changes as corrections", () => {
    const scanned = reviewValues({ "18": "123456789", "21": "VW Golf", "30": "1350" });
    expect(correctedFields(scanned, { ...scanned, "18": "123 456 789" })).toEqual([]);
    expect(correctedFields(scanned, { ...scanned, "30": "1355", "26": "grau" }).sort()).toEqual(["26", "30"]);
  });
});

describe("vehicle type from field 19", () => {
  it.each([
    ["Personenwagen", "pw"],
    ["Voiture automobile", "pw"],
    ["Autovettura", "pw"],
    ["Motorrad", "motorrad"],
    ["Motocycle", "motorrad"],
    ["Anhänger", "anhaenger"],
    ["Wohnmobil", "wohnmobil"],
    ["Lieferwagen", "lieferwagen"],
    ["Motorfahrrad", "andere"],
    ["Lastwagen", "andere"],
    [null, "pw"],
  ])("%s -> %s", (input, expected) => {
    expect(guessVehicleType(input)).toBe(expected);
  });
});

describe("parseJsonAnswer", () => {
  it("accepts fenced and prose-wrapped JSON", () => {
    expect(parseJsonAnswer('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(parseJsonAnswer('Here it is: {"a":1} Done.')).toEqual({ a: 1 });
    expect(() => parseJsonAnswer("no json")).toThrow();
  });
});

describe("OpenAI-compatible provider (fake server)", () => {
  type Reply = { status?: number; content?: string; delayMs?: number };
  let replies: Reply[] = [];
  const requests: { auth?: string; body: Record<string, unknown> }[] = [];
  let server: http.Server;
  let baseURL = "";

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      let data = "";
      req.on("data", (c) => (data += c));
      req.on("end", async () => {
        requests.push({ auth: req.headers.authorization, body: JSON.parse(data) });
        const reply = replies.shift() ?? { content: "{}" };
        if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs));
        res.setHeader("content-type", "application/json");
        if (reply.status && reply.status >= 400) {
          res.statusCode = reply.status;
          res.end(JSON.stringify({ error: { message: "boom" } }));
          return;
        }
        res.end(
          JSON.stringify({
            id: "x",
            object: "chat.completion",
            created: 0,
            model: "test-model",
            choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: reply.content } }],
            usage: { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200 },
          }),
        );
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  });

  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  beforeEach(() => {
    replies = [];
    requests.length = 0;
  });

  const config = (over: Partial<OpenAiProviderConfig> = {}): OpenAiProviderConfig => ({
    baseURL,
    apiKey: "test-key",
    model: "test-model",
    jsonMode: "json_schema",
    timeoutMs: 2000,
    temperature: 0,
    maxTokens: null,
    ...over,
  });

  it("sends the image with a JSON schema and parses the answer", async () => {
    replies.push({ content: JSON.stringify(answer({ "18": { text: "123.456.789", confidence: 0.99 } })) });
    const run = await new OpenAiCompatibleProvider(config()).extract({ image: IMAGE, mimeType: "image/jpeg", includeHolder: false });
    expect(run.attempts).toBe(1);
    expect(run.result.fields["18"].text).toBe("123.456.789");
    expect(run.usage).toEqual({ inputTokens: 1000, outputTokens: 200 });
    const body = requests[0].body as {
      model: string;
      temperature: number;
      response_format: { type: string; json_schema: { strict: boolean } };
      messages: { role: string; content: unknown }[];
    };
    expect(requests[0].auth).toBe("Bearer test-key");
    expect(body.model).toBe("test-model");
    expect(body.temperature).toBe(0);
    expect(body.response_format.type).toBe("json_schema");
    expect(body.response_format.json_schema.strict).toBe(true);
    expect(JSON.stringify(body.messages[1].content)).toContain(`data:image/jpeg;base64,${IMAGE.toString("base64")}`);
  });

  it("retries once after an invalid answer and adds up the tokens", async () => {
    replies.push({ content: "Sorry, I cannot help." }, { content: "```json\n" + JSON.stringify(answer()) + "\n```" });
    const run = await new OpenAiCompatibleProvider(config()).extract({ image: IMAGE, mimeType: "image/jpeg", includeHolder: false });
    expect(run.attempts).toBe(2);
    expect(run.usage.inputTokens).toBe(2000);
    expect(requests).toHaveLength(2);
  });

  it("fails with invalid_response after two bad answers", async () => {
    replies.push({ content: "nope" }, { content: '{"fields":{}}' });
    await expect(
      new OpenAiCompatibleProvider(config()).extract({ image: IMAGE, mimeType: "image/jpeg", includeHolder: false }),
    ).rejects.toMatchObject({ code: "invalid_response" });
  });

  it("uses json_object mode with the schema in the prompt and can omit temperature", async () => {
    replies.push({ content: JSON.stringify(answer()) });
    await new OpenAiCompatibleProvider(config({ jsonMode: "json_object", temperature: null, maxTokens: 1500 })).extract({
      image: IMAGE,
      mimeType: "image/jpeg",
      includeHolder: false,
    });
    const body = requests[0].body as { response_format: { type: string }; temperature?: number; max_tokens?: number; messages: { content: string }[] };
    expect(body.response_format.type).toBe("json_object");
    expect(body.temperature).toBeUndefined();
    expect(body.max_tokens).toBe(1500);
    expect(body.messages[0].content).toContain('"additionalProperties":false');
  });

  it("reports provider errors and timeouts", async () => {
    replies.push({ status: 401 });
    await expect(
      new OpenAiCompatibleProvider(config()).extract({ image: IMAGE, mimeType: "image/jpeg", includeHolder: false }),
    ).rejects.toMatchObject({ code: "provider_error" });

    replies.push({ delayMs: 500, content: "{}" }, { delayMs: 500, content: "{}" });
    await expect(
      new OpenAiCompatibleProvider(config({ timeoutMs: 100 })).extract({ image: IMAGE, mimeType: "image/jpeg", includeHolder: false }),
    ).rejects.toMatchObject({ code: "timeout" });
  });

  it("reads a receipt with its own prompt and schema", async () => {
    replies.push({
      content: JSON.stringify({
        isReceipt: true,
        kind: "fuel",
        date: "2026-12-12",
        total: 85.44,
        currency: "CHF",
        quantity: 45.23,
        unit: "l",
        pricePerUnit: 1.889,
        vendor: "Shell",
        category: "fuel",
        odometerKm: null,
        confidence: { kind: 0.98, date: 0.95, total: 0.97, quantity: 0.9, category: 0.9 },
      }),
    });
    const run = await new OpenAiCompatibleProvider(config()).readReceipt({ image: IMAGE, mimeType: "image/jpeg", today: "2026-12-18" });
    expect(run.result.isReceipt).toBe(true);
    expect(run.result.fields).toMatchObject({ kind: "fuel", date: "2026-12-12", total: 85.44, quantity: 45.23, unit: "l", vendor: "Shell" });
    expect(run.result.confidence.total).toBe(0.97);
    const body = requests[0].body as { response_format: { json_schema: { name: string; strict: boolean } }; messages: { content: string }[] };
    expect(body.response_format.json_schema).toMatchObject({ name: "beleg", strict: true });
    expect(body.messages[0].content).toContain("Today is 2026-12-18");
  });

  it("refuses to start without key or model", () => {
    expect(() => new OpenAiCompatibleProvider(config({ apiKey: "" }))).toThrow(ExtractionError);
  });
});
