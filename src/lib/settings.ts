import { getDb } from "@/lib/scope";

export type Recipient = { id: string; name: string | null; address: string };

/** Everyone orders can be emailed to, most recently used first. */
export async function mailRecipients(): Promise<Recipient[]> {
  const db = await getDb();
  return db.mailRecipient.findMany({
    orderBy: [{ lastUsedAt: "desc" }],
    select: { id: true, name: true, address: true },
  });
}
