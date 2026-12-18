/**
 * Demo-Daten für die lokale Entwicklung: ein bestätigtes Konto mit drei erfundenen
 * Fahrzeugen (MUSTER-Werte), Erinnerungen, Kosten, Tankbuch und Kilometerständen.
 *
 *   npm run db:seed                 → demo@example.ch / demo-Passwort-2026
 *   npm run db:seed -- --reset      → bestehendes Demo-Konto vorher löschen
 *
 * Läuft nur gegen lokale Datenbanken (localhost, 127.0.0.1, postgres, db); sonst mit --force.
 */
import { randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

const EMAIL = "demo@example.ch";
const PASSWORD = "demo-Passwort-2026";
const args = process.argv.slice(2);

/** Invented vehicles; same values as the synthetic sample documents (scripts/generate-samples.ts). */
type SeedVehicle = {
  extras: import("../src/lib/vehicles/service").VehicleExtras;
  raw: Record<string, string>;
  fuel: { unit: "l" | "kwh"; per100: number; price: number } | null;
};

const VEHICLES: SeedVehicle[] = [
  {
    extras: {
      nickname: "Familienauto",
      vehicleType: "pw",
      fuelType: "benzin",
      insuranceCompany: "Muster Versicherung",
      // Policy renews on 1 January; notice period 3 months
      insuranceRenewalDate: `${new Date().getFullYear() + 1}-01-01`,
      insuranceNoticeMonths: 3,
      insuranceCoverage: "partial",
      insurancePremiumChf: 1240,
      nextInspectionDate: null,
      leasingStartDate: null,
      leasingEndDate: null,
      leasingKmPerYear: null,
      leasingStartKm: null,
      leasingExcessChfPerKm: null,
    },
    raw: {
      "15": "AG 333444", "18": "12.345.678", "19": "Personenwagen", "21": "Classic 1.6 Kombi", "23": "WF0AXXGCDA1234567",
      "24": "1FA789", "25": "Kombi", "26": "blau", "27": "5 / 2", "30": "1180", "31": "1200", "32": "520",
      "33": "1700", "35": "2900", "36": "22.08.2004", "37": "1596", "38": "AG 30.01.2019", "39": "AG 15.02.2022",
      "72": "EURO 4", "76": "74",
    },
    fuel: { unit: "l", per100: 6.8, price: 1.89 },
  },
  {
    extras: { nickname: "Elektro", vehicleType: "pw", fuelType: "elektrisch", insuranceCompany: null, insuranceRenewalDate: null, insuranceNoticeMonths: null, insuranceCoverage: null, insurancePremiumChf: null, nextInspectionDate: null, leasingStartDate: null, leasingEndDate: null, leasingKmPerYear: null, leasingStartKm: null, leasingExcessChfPerKm: null },
    raw: {
      "15": "TI 98765", "18": "555.123.456", "19": "Personenwagen", "21": "Elettra E5 Long Range", "23": "XMU5E5ABCPF012345",
      "24": "IVI", "25": "Limousine", "26": "weiss", "27": "5 / 2", "30": "1850", "31": "1000", "32": "420",
      "33": "2270", "35": "3270", "36": "20.11.2022", "38": "TI 01.12.2022", "76": "239",
    },
    fuel: { unit: "kwh", per100: 17.5, price: 0.32 },
  },
  {
    extras: { nickname: "Töff", vehicleType: "motorrad", fuelType: "benzin", insuranceCompany: null, insuranceRenewalDate: null, insuranceNoticeMonths: null, insuranceCoverage: null, insurancePremiumChf: null, nextInspectionDate: null, leasingStartDate: null, leasingEndDate: null, leasingKmPerYear: null, leasingStartKm: null, leasingExcessChfPerKm: null },
    raw: {
      "15": "BE 45678", "18": "987.654.321", "19": "Motorrad", "21": "Fantasia M 700", "23": "JYARN00E0PA012345",
      "24": "1MA123", "26": "rot", "27": "2", "30": "190", "32": "160", "33": "350", "36": "01.07.2021",
      "37": "689", "38": "BE 14.07.2021", "72": "EURO 5", "76": "35",
    },
    fuel: null,
  },
];

function isLocalDatabase(url: string) {
  try {
    return ["localhost", "127.0.0.1", "::1", "postgres", "db"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000));

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL ist nicht gesetzt.");
  if ((process.env.NODE_ENV === "production" || !isLocalDatabase(url)) && !args.includes("--force")) {
    throw new Error("Seed läuft nur gegen eine lokale Datenbank. Mit --force trotzdem ausführen.");
  }

  const { eq } = await import("drizzle-orm");
  const { hashPassword } = await import("better-auth/crypto");
  const { db, schema } = await import("../src/lib/db");
  const { createVehicle } = await import("../src/lib/vehicles/service");
  const { parseRawFields } = await import("../src/lib/registration/validation");
  const { setupDefaultReminders } = await import("../src/lib/reminders/service");

  const [existing] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.email, EMAIL)).limit(1);
  if (existing && !args.includes("--reset")) {
    console.log(`${EMAIL} existiert bereits. Mit --reset neu anlegen.`);
    return;
  }
  if (existing) await db.delete(schema.user).where(eq(schema.user.id, existing.id));

  const userId = randomUUID().replace(/-/g, "");
  await db.insert(schema.user).values({ id: userId, name: "Demo Muster", email: EMAIL, emailVerified: true, locale: "de" });
  await db.insert(schema.account).values({
    id: randomUUID().replace(/-/g, ""),
    accountId: userId,
    providerId: "credential",
    userId,
    password: await hashPassword(PASSWORD),
  });

  for (const [i, def] of VEHICLES.entries()) {
    const { data } = parseRawFields(def.raw);
    const v = await createVehicle(userId, def.extras, data, { kind: "manual", rawFields: def.raw });
    await setupDefaultReminders(userId, v.id);

    // A year of fuel-ups (full tank every ~3 weeks) and odometer readings
    let km = 40_000 + i * 25_000;
    if (def.fuel) {
      const rows = [];
      for (let d = 360; d >= 0; d -= 21) {
        km += 600 + ((d * 7) % 250);
        const quantity = Math.round(((600 * def.fuel.per100) / 100) * 10) / 10;
        rows.push({
          userId,
          vehicleId: v.id,
          date: daysAgo(d),
          quantity: String(quantity),
          unit: def.fuel.unit,
          totalChf: String(Math.round(quantity * def.fuel.price * 20) / 20),
          odometerKm: km,
          fullTank: true,
        });
      }
      await db.insert(schema.fuelEntry).values(rows);
    } else {
      for (let d = 300; d >= 0; d -= 100) {
        km += 1200;
        await db.insert(schema.odometerEntry).values({ userId, vehicleId: v.id, date: daysAgo(d), km });
      }
    }

    const costs = [
      { category: "insurance", amountChf: String(980 - i * 300), date: daysAgo(200), note: "Jahresprämie (Muster)" },
      { category: "tax", amountChf: String(420 - i * 150), date: daysAgo(150), note: null },
      { category: "service", amountChf: "385.40", date: daysAgo(90), note: "Service mit Ölwechsel (Muster)" },
      { category: "vignette", amountChf: "40", date: daysAgo(320), note: null },
    ];
    await db.insert(schema.costEntry).values(costs.map((c) => ({ ...c, userId, vehicleId: v.id })));
  }

  console.log("Demo-Konto angelegt:");
  console.log(`  E-Mail:   ${EMAIL}`);
  console.log(`  Passwort: ${PASSWORD}`);
  console.log(`  ${VEHICLES.length} Fahrzeuge mit Erinnerungen, Kosten und Tankbuch (alle Werte erfunden).`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
