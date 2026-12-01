"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/lib/scope";
import { requireUser } from "@/auth";
import type { ActionState } from "./customers";

/**
 * The list of people orders get emailed to.
 *
 * Rows rather than one remembered value: there is usually more than one, and
 * an address book that silently replaces the last entry is not an address
 * book. Kept on the server, so the list is the same on the phone and the
 * laptop and for whoever else signs in.
 */

const schema = z.object({
  address: z.string().trim().min(1, "Enter an email address.").email("That doesn't look like an email address."),
  name: z.string().trim().max(80).optional(),
});

export async function saveRecipient(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const db = await getDb();

  const parsed = schema.safeParse({
    address: String(formData.get("address") ?? ""),
    name: String(formData.get("name") ?? "") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const address = parsed.data.address.toLowerCase();
  const name = parsed.data.name || null;

  // Saving an address already on the list updates the name rather than
  // refusing: the second attempt is usually someone correcting it.
  await db.mailRecipient.upsert({
    where: { address },
    update: { name, lastUsedAt: new Date() },
    create: { address, name },
  });

  revalidatePath("/orders", "layout");
  return { ok: true, message: `${name ?? address} is on the list` };
}

export async function forgetRecipient(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await db.mailRecipient.deleteMany({ where: { id } });
  revalidatePath("/orders", "layout");
}

/** Moves an address to the front of the list when it is actually used. */
export async function noteRecipientUsed(formData: FormData): Promise<void> {
  await requireUser();
  const db = await getDb();

  const address = String(formData.get("address") ?? "").trim().toLowerCase();
  if (!address) return;

  await db.mailRecipient.updateMany({ where: { address }, data: { lastUsedAt: new Date() } });
  revalidatePath("/orders", "layout");
}
