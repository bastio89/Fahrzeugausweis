import { createECDH, randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { generateRequestDetails, generateVAPIDKeys } from "web-push";
import { completionPlan } from "@/lib/reminders/complete";
import { reminderTitle } from "@/lib/reminders/titles";

vi.mock("@/lib/db", () => ({ db: {}, schema: {} }));
const send = vi.hoisted(() => vi.fn());
vi.mock("web-push", async (orig) => ({ ...(await orig<typeof import("web-push")>()), sendNotification: send }));

const t = (key: string, values?: Record<string, string | number>) => (values ? `${key}:${JSON.stringify(values)}` : key);

describe("reminder titles", () => {
  it("prefers the user's title", () => {
    expect(reminderTitle({ type: "service", title: "Grosser Service", dueDate: "2027-05-01" }, t)).toBe("Grosser Service");
  });
  it("uses auto titles per type", () => {
    expect(reminderTitle({ type: "mfk", title: null, dueDate: "2027-05-01" }, t)).toBe("autoTitles.mfk");
    expect(reminderTitle({ type: "mfk", title: null, dueDate: "2027-05-01", vehicleNextInspectionDate: "2027-05-01" }, t)).toBe(
      "autoTitles.mfkAufgebot",
    );
    expect(reminderTitle({ type: "vignette", title: null, dueDate: "2027-01-31" }, t)).toBe('autoTitles.vignette:{"year":2027}');
    expect(reminderTitle({ type: "tires", title: null, dueDate: "2027-10-15" }, t)).toBe("autoTitles.tiresWinter");
    expect(reminderTitle({ type: "tires", title: null, dueDate: "2027-04-15" }, t)).toBe("autoTitles.tiresSummer");
    expect(reminderTitle({ type: "service", title: null, dueDate: "2027-04-15" }, t)).toBe("types.service");
  });
});

describe("completing reminders", () => {
  it("advances recurring reminders", () => {
    expect(completionPlan({ type: "vignette", dueDate: "2027-01-31", repeat: "yearly", autoManaged: false })).toEqual({
      kind: "advance",
      dueDate: "2028-01-31",
    });
    expect(completionPlan({ type: "service", dueDate: "2027-08-31", repeat: "semiannual", autoManaged: false })).toEqual({
      kind: "advance",
      dueDate: "2028-02-29",
    });
  });
  it("records a passed MFK on the vehicle", () => {
    expect(completionPlan({ type: "mfk", dueDate: "2027-03-15", repeat: "none", autoManaged: true }, { inspectionDate: "2027-03-02" })).toEqual({
      kind: "mfkPassed",
      inspectionDate: "2027-03-02",
    });
  });
  it("closes one-off reminders", () => {
    expect(completionPlan({ type: "custom", dueDate: "2027-03-15", repeat: "none", autoManaged: false })).toEqual({ kind: "done" });
    expect(completionPlan({ type: "insurance", dueDate: "2027-09-30", repeat: "none", autoManaged: true })).toEqual({ kind: "done" });
  });
});

describe("web push", () => {
  function browserKeys() {
    const ecdh = createECDH("prime256v1");
    ecdh.generateKeys();
    return { p256dh: ecdh.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") };
  }

  it("encrypts the payload and signs the request with VAPID", () => {
    const vapid = generateVAPIDKeys();
    const keys = browserKeys();
    const details = generateRequestDetails(
      { endpoint: "https://push.example.test/abc", keys },
      JSON.stringify({ title: "MFK", body: "15.03.2027", url: "/de/app/reminders" }),
      { vapidDetails: { subject: "mailto:hallo@example.ch", publicKey: vapid.publicKey, privateKey: vapid.privateKey } },
    );
    expect(details.headers["Content-Encoding"]).toBe("aes128gcm");
    expect(String(details.headers.Authorization)).toMatch(/^vapid t=.+, k=.+/);
    expect(Buffer.from(details.body as Buffer).includes(Buffer.from("MFK"))).toBe(false);
  });

  it("maps push service answers: 410 = subscription gone, other errors = failed", async () => {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = generateVAPIDKeys().publicKey;
    process.env.VAPID_PRIVATE_KEY = generateVAPIDKeys().privateKey;
    const { deliverPush } = await import("@/lib/push");
    const target = { endpoint: "https://push.example.test/abc", ...browserKeys() };
    const payload = { title: "MFK", body: "x", url: "/" };
    send.mockResolvedValueOnce({ statusCode: 201 });
    expect(await deliverPush(target, payload)).toBe("sent");
    send.mockRejectedValueOnce(Object.assign(new Error("gone"), { statusCode: 410 }));
    expect(await deliverPush(target, payload)).toBe("gone");
    send.mockRejectedValueOnce(Object.assign(new Error("boom"), { statusCode: 500 }));
    expect(await deliverPush(target, payload)).toBe("failed");
  });
});
