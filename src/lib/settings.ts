import { getDb } from "@/lib/scope";

/** Reads a remembered setting, or null when it has never been set. */
export async function readSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.setting.findUnique({ where: { key } });
  return row?.value ?? null;
}

export const ORDER_EMAIL_TO = "orderEmailTo";
