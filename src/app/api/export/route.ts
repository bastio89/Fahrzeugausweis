import { NextResponse, type NextRequest } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { decrypt } from "@/lib/crypto";
import { toCsv } from "@/lib/csv";
import { todayIso } from "@/lib/utils";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const userId = session.user.id;
  const format = request.nextUrl.searchParams.get("format");

  const vehicles = await db.select().from(schema.vehicle).where(eq(schema.vehicle.userId, userId));
  const names = new Map(vehicles.map((v) => [v.id, v.nickname || v.makeModel || v.id]));
  const [costs, fuel] = await Promise.all([
    db.select().from(schema.costEntry).where(eq(schema.costEntry.userId, userId)),
    db.select().from(schema.fuelEntry).where(eq(schema.fuelEntry.userId, userId)),
  ]);

  if (format === "csv") {
    // Optional: only one vehicle (link on the costs tab), also one shared with the user
    const only = request.nextUrl.searchParams.get("vehicle");
    const shared = only && !names.has(only) ? await getAccessibleVehicle(userId, only) : null;
    if (shared) {
      names.set(shared.id, shared.nickname || shared.makeModel || shared.id);
      const [sharedCosts, sharedFuel] = await Promise.all([
        db.select().from(schema.costEntry).where(eq(schema.costEntry.vehicleId, shared.id)),
        db.select().from(schema.fuelEntry).where(eq(schema.fuelEntry.vehicleId, shared.id)),
      ]);
      costs.push(...sharedCosts);
      fuel.push(...sharedFuel);
    }
    const keep = (vehicleId: string) => !only || (vehicleId === only && names.has(only));
    const rows = [
      ...costs.filter((c) => keep(c.vehicleId)).map((c) => ({ type: "cost", vehicle: names.get(c.vehicleId), date: c.date, category: c.category, amount_chf: c.amountChf, quantity: "", unit: "", odometer_km: c.odometerKm, note: c.note })),
      ...fuel.filter((f) => keep(f.vehicleId)).map((f) => ({ type: "fuel", vehicle: names.get(f.vehicleId), date: f.date, category: "fuel", amount_chf: f.totalChf, quantity: f.quantity, unit: f.unit, odometer_km: f.odometerKm, note: f.note })),
    ].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const csv = toCsv(rows, ["type", "vehicle", "date", "category", "amount_chf", "quantity", "unit", "odometer_km", "note"]);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="kosten-${todayIso()}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const vehicleIds = vehicles.map((v) => v.id);
  const [user] = await db.select().from(schema.user).where(eq(schema.user.id, userId));
  const [reminders, documents, odometer, holders, sub, clicks, listings, messages, services, tires, memberships, invites] = await Promise.all([
    db.select().from(schema.reminder).where(eq(schema.reminder.userId, userId)),
    db.select().from(schema.document).where(eq(schema.document.userId, userId)),
    db.select().from(schema.odometerEntry).where(eq(schema.odometerEntry.userId, userId)),
    vehicleIds.length ? db.select().from(schema.holderData).where(inArray(schema.holderData.vehicleId, vehicleIds)) : Promise.resolve([]),
    db.select().from(schema.subscription).where(eq(schema.subscription.userId, userId)),
    db.select().from(schema.offerClick).where(eq(schema.offerClick.userId, userId)),
    db.select().from(schema.vehicleListing).where(eq(schema.vehicleListing.userId, userId)),
    db.select().from(schema.contactMessage).where(eq(schema.contactMessage.userId, userId)),
    db.select().from(schema.serviceEntry).where(eq(schema.serviceEntry.userId, userId)),
    db.select().from(schema.tireSet).where(eq(schema.tireSet.userId, userId)),
    db.select().from(schema.vehicleMember).where(eq(schema.vehicleMember.userId, userId)),
    db
      .select({ vehicleId: schema.vehicleInvite.vehicleId, email: schema.vehicleInvite.email, createdAt: schema.vehicleInvite.createdAt, expiresAt: schema.vehicleInvite.expiresAt })
      .from(schema.vehicleInvite)
      .where(eq(schema.vehicleInvite.invitedBy, userId)),
  ]);
  const holderByVehicle = new Map(
    holders.map((h) => {
      try {
        return [h.vehicleId, JSON.parse(decrypt(h.ciphertext))];
      } catch {
        return [h.vehicleId, null];
      }
    }),
  );

  const payload = {
    exportedAt: new Date().toISOString(),
    account: {
      name: user.name,
      email: user.email,
      locale: user.locale,
      createdAt: user.createdAt,
      settings: {
        emailReminders: user.emailReminders,
        pushReminders: user.pushReminders,
        storeHolderData: user.storeHolderData,
        keepScanImages: user.keepScanImages,
        offersInApp: user.offersInApp,
        offersEmail: user.offersEmail,
        offersEmailConsentAt: user.offersEmailConsentAt,
        offersDataSharing: user.offersDataSharing,
      },
    },
    subscription: sub[0] ? { plan: sub[0].plan, status: sub[0].status, interval: sub[0].interval, currentPeriodEnd: sub[0].currentPeriodEnd } : null,
    vehicles: vehicles.map((v) => ({ ...v, userId: undefined, holderData: holderByVehicle.get(v.id) ?? undefined })),
    reminders: reminders.map((r) => ({ ...r, userId: undefined })),
    documents: documents.map((d) => ({ ...d, userId: undefined, fileKey: undefined })),
    costs: costs.map((c) => ({ ...c, userId: undefined })),
    fuel: fuel.map((f) => ({ ...f, userId: undefined })),
    odometer: odometer.map((o) => ({ ...o, userId: undefined })),
    // Dossier and share link per vehicle (the token is the access key, so it stays out of the file)
    listings: listings.map((l) => ({
      ...l,
      userId: undefined,
      shareToken: undefined,
      vehicle: names.get(l.vehicleId),
      shareLinkActive: !!l.shareToken,
    })),
    contactMessages: messages.map((m) => ({ date: m.createdAt, name: m.name, email: m.email, message: m.message, plan: m.plan, priority: m.priority })),
    serviceBook: services.map((e) => ({ ...e, userId: undefined })),
    tireSets: tires.map((x) => ({ ...x, userId: undefined })),
    // Household: vehicles others share with this account, and invitations it sent
    sharedWithMe: memberships.map((m) => ({ vehicleId: m.vehicleId, since: m.createdAt })),
    invitationsSent: invites,
    // Clicks on partner offers: date, partner and the names of the fields handed over (docs/AFFILIATE.md 5.8)
    offerClicks: clicks.map((c) => ({
      date: c.createdAt,
      partner: c.partnerId,
      placement: c.placement,
      vehicle: c.vehicleId ? names.get(c.vehicleId) : undefined,
      dataShared: c.dataShared,
      sharedFields: c.sharedFields ?? [],
    })),
  };
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="veholio-export-${todayIso()}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
