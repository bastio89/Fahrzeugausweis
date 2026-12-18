import { createHash, randomBytes } from "node:crypto";
import { and, asc, count, eq, gt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { getLimits } from "@/lib/limits";
import type { Vehicle } from "@/lib/vehicles/service";

/**
 * Household sharing. The owner invites people by email; members see the vehicle and record
 * fuel, costs, service, tyres and documents. Everything they record belongs to the owner's
 * account (storage quota, export, deletion), so pages and actions resolve the vehicle and
 * then work with `vehicle.userId` as the data owner. Vehicle data, photo, holder data,
 * scans, offers, the sale dossier and sharing itself stay with the owner.
 */
export type VehicleRole = "owner" | "member";
export type VehicleAccess = { vehicle: Vehicle; role: VehicleRole; ownerName: string };

export const INVITE_DAYS = 14;
const UUID = /^[0-9a-f-]{36}$/i;

export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Members are only let in while the owner's plan includes household sharing. */
async function ownerShares(ownerId: string): Promise<boolean> {
  const { limits } = await getLimits(ownerId);
  return limits.householdMembers > 0;
}

/** The vehicle and the user's role, or null when it is neither theirs nor shared with them. */
export async function getVehicleAccess(userId: string, vehicleId: string): Promise<VehicleAccess | null> {
  if (!UUID.test(vehicleId)) return null;
  const [row] = await db
    .select({ vehicle: schema.vehicle, ownerName: schema.user.name })
    .from(schema.vehicle)
    .innerJoin(schema.user, eq(schema.user.id, schema.vehicle.userId))
    .leftJoin(schema.vehicleMember, and(eq(schema.vehicleMember.vehicleId, schema.vehicle.id), eq(schema.vehicleMember.userId, userId)))
    .where(and(eq(schema.vehicle.id, vehicleId), or(eq(schema.vehicle.userId, userId), eq(schema.vehicleMember.userId, userId))))
    .limit(1);
  if (!row) return null;
  if (row.vehicle.userId === userId) return { vehicle: row.vehicle, role: "owner", ownerName: row.ownerName };
  return (await ownerShares(row.vehicle.userId)) ? { vehicle: row.vehicle, role: "member", ownerName: row.ownerName } : null;
}

/** Shorthand for pages and actions that owners and members may both use. */
export async function getAccessibleVehicle(userId: string, vehicleId: string): Promise<Vehicle | null> {
  return (await getVehicleAccess(userId, vehicleId))?.vehicle ?? null;
}

export type SharedVehicle = Vehicle & { ownerName: string };

/** Vehicles other people share with the user. */
export async function listSharedVehicles(userId: string): Promise<SharedVehicle[]> {
  const rows = await db
    .select({ vehicle: schema.vehicle, ownerName: schema.user.name })
    .from(schema.vehicleMember)
    .innerJoin(schema.vehicle, eq(schema.vehicle.id, schema.vehicleMember.vehicleId))
    .innerJoin(schema.user, eq(schema.user.id, schema.vehicle.userId))
    .where(eq(schema.vehicleMember.userId, userId))
    .orderBy(asc(schema.vehicleMember.createdAt));
  const owners = new Map<string, boolean>();
  for (const id of new Set(rows.map((r) => r.vehicle.userId))) owners.set(id, await ownerShares(id));
  return rows.filter((r) => owners.get(r.vehicle.userId)).map((r) => ({ ...r.vehicle, ownerName: r.ownerName }));
}

export type Member = { userId: string; name: string; email: string; since: Date };

export async function listMembers(vehicleId: string): Promise<Member[]> {
  return db
    .select({ userId: schema.user.id, name: schema.user.name, email: schema.user.email, since: schema.vehicleMember.createdAt })
    .from(schema.vehicleMember)
    .innerJoin(schema.user, eq(schema.user.id, schema.vehicleMember.userId))
    .where(eq(schema.vehicleMember.vehicleId, vehicleId))
    .orderBy(asc(schema.vehicleMember.createdAt));
}

export async function listOpenInvites(vehicleId: string, now = new Date()) {
  return db
    .select({ id: schema.vehicleInvite.id, email: schema.vehicleInvite.email, expiresAt: schema.vehicleInvite.expiresAt })
    .from(schema.vehicleInvite)
    .where(and(eq(schema.vehicleInvite.vehicleId, vehicleId), gt(schema.vehicleInvite.expiresAt, now)))
    .orderBy(asc(schema.vehicleInvite.createdAt));
}

/** Members plus open invitations, optionally without one email (an invitation being renewed). */
async function usedSlots(vehicleId: string, now: Date, exceptEmail?: string): Promise<number> {
  const [m] = await db.select({ n: count() }).from(schema.vehicleMember).where(eq(schema.vehicleMember.vehicleId, vehicleId));
  const [i] = await db
    .select({ n: count() })
    .from(schema.vehicleInvite)
    .where(
      and(
        eq(schema.vehicleInvite.vehicleId, vehicleId),
        gt(schema.vehicleInvite.expiresAt, now),
        exceptEmail ? ne(schema.vehicleInvite.email, exceptEmail) : undefined,
      ),
    );
  return Number(m?.n ?? 0) + Number(i?.n ?? 0);
}

export type InviteError = "invalidEmail" | "self" | "already" | "limit" | "plan";

/** Creates (or renews) an invitation; the token goes only into the email. */
export async function createInvite(
  owner: { id: string; email: string },
  vehicle: Vehicle,
  emailInput: string,
  now = new Date(),
): Promise<{ ok: true; token: string; email: string } | { ok: false; error: InviteError }> {
  if (vehicle.userId !== owner.id) return { ok: false, error: "plan" };
  const email = normalizeEmail(emailInput);
  if (!z.email().safeParse(email).success) return { ok: false, error: "invalidEmail" };
  if (email === normalizeEmail(owner.email)) return { ok: false, error: "self" };
  const { limits } = await getLimits(owner.id);
  if (limits.householdMembers === 0) return { ok: false, error: "plan" };
  const [member] = await db
    .select({ id: schema.user.id })
    .from(schema.vehicleMember)
    .innerJoin(schema.user, eq(schema.user.id, schema.vehicleMember.userId))
    .where(and(eq(schema.vehicleMember.vehicleId, vehicle.id), sql`lower(${schema.user.email}) = ${email}`))
    .limit(1);
  if (member) return { ok: false, error: "already" };
  if ((await usedSlots(vehicle.id, now, email)) >= limits.householdMembers) return { ok: false, error: "limit" };

  const token = randomBytes(32).toString("base64url");
  const values = { tokenHash: hashInviteToken(token), expiresAt: new Date(now.getTime() + INVITE_DAYS * 86_400_000), createdAt: now, invitedBy: owner.id };
  await db
    .insert(schema.vehicleInvite)
    .values({ vehicleId: vehicle.id, email, ...values })
    .onConflictDoUpdate({ target: [schema.vehicleInvite.vehicleId, schema.vehicleInvite.email], set: values });
  return { ok: true, token, email };
}

export async function revokeInvite(ownerId: string, inviteId: string) {
  if (!UUID.test(inviteId)) return;
  await db
    .delete(schema.vehicleInvite)
    .where(
      and(
        eq(schema.vehicleInvite.id, inviteId),
        sql`${schema.vehicleInvite.vehicleId} in (select id from vehicle where user_id = ${ownerId})`,
      ),
    );
}

/** The owner removes someone, or a member leaves (userId = memberId). */
export async function removeMember(actorId: string, vehicleId: string, memberId: string) {
  if (!UUID.test(vehicleId)) return;
  if (actorId !== memberId) {
    // Only the owner removes other people; anyone can leave.
    const [own] = await db
      .select({ id: schema.vehicle.id })
      .from(schema.vehicle)
      .where(and(eq(schema.vehicle.id, vehicleId), eq(schema.vehicle.userId, actorId)))
      .limit(1);
    if (!own) return;
  }
  await db.delete(schema.vehicleMember).where(and(eq(schema.vehicleMember.vehicleId, vehicleId), eq(schema.vehicleMember.userId, memberId)));
}

export type InviteDetails = { inviteId: string; email: string; vehicle: Vehicle; ownerName: string };

export async function findInvite(token: string, now = new Date()): Promise<InviteDetails | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [row] = await db
    .select({ invite: schema.vehicleInvite, vehicle: schema.vehicle, ownerName: schema.user.name })
    .from(schema.vehicleInvite)
    .innerJoin(schema.vehicle, eq(schema.vehicle.id, schema.vehicleInvite.vehicleId))
    .innerJoin(schema.user, eq(schema.user.id, schema.vehicle.userId))
    .where(and(eq(schema.vehicleInvite.tokenHash, hashInviteToken(token)), gt(schema.vehicleInvite.expiresAt, now)))
    .limit(1);
  return row ? { inviteId: row.invite.id, email: row.invite.email, vehicle: row.vehicle, ownerName: row.ownerName } : null;
}

export type AcceptError = "invalid" | "wrongEmail" | "own" | "plan" | "limit";

/** Accepts an invitation for the signed-in user; the address must be the invited one. */
export async function acceptInvite(
  user: { id: string; email: string },
  token: string,
  now = new Date(),
): Promise<{ ok: true; vehicleId: string } | { ok: false; error: AcceptError }> {
  const invite = await findInvite(token, now);
  if (!invite) return { ok: false, error: "invalid" };
  if (invite.vehicle.userId === user.id) return { ok: false, error: "own" };
  if (normalizeEmail(user.email) !== invite.email) return { ok: false, error: "wrongEmail" };
  const { limits } = await getLimits(invite.vehicle.userId);
  if (limits.householdMembers === 0) return { ok: false, error: "plan" };
  const [m] = await db.select({ n: count() }).from(schema.vehicleMember).where(eq(schema.vehicleMember.vehicleId, invite.vehicle.id));
  if (Number(m?.n ?? 0) >= limits.householdMembers) return { ok: false, error: "limit" };
  await db.transaction(async (tx) => {
    await tx.insert(schema.vehicleMember).values({ vehicleId: invite.vehicle.id, userId: user.id }).onConflictDoNothing();
    await tx.delete(schema.vehicleInvite).where(eq(schema.vehicleInvite.id, invite.inviteId));
  });
  return { ok: true, vehicleId: invite.vehicle.id };
}
