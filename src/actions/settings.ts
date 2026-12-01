"use server";

import { z } from "zod";
import { getDb } from "@/lib/scope";
import { requireUser } from "@/auth";
import type { ActionState } from "./customers";

/**
 * Remember who orders get emailed to.
 *
 * Saved rather than typed each time, and saved on the server rather than in
 * the browser, so the address is the same on the phone and the laptop and for
 * whoever else signs in.
 */
export async function rememberOrderEmail(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const db = await getDb();

  const raw = String(formData.get("email") ?? "").trim();

  // An empty box means "stop remembering", not "that address is wrong".
  if (!raw) {
    await db.setting.deleteMany({ where: { key: "orderEmailTo" } });
    return { ok: true, message: "Address forgotten" };
  }

  const parsed = z.string().email().safeParse(raw);
  if (!parsed.success) return { error: "That doesn't look like an email address." };

  await db.setting.upsert({
    where: { key: "orderEmailTo" },
    update: { value: parsed.data },
    create: { key: "orderEmailTo", value: parsed.data },
  });

  return { ok: true, message: `Orders will be addressed to ${parsed.data}` };
}
