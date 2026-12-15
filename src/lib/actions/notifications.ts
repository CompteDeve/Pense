"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";

/** Marque toutes les notifications comme lues. */
export async function markNotificationsSeenAction() {
  const user = await getCurrentUser();
  if (!user) return;
  await db.update(schema.users).set({ notificationsSeenAt: new Date() }).where(eq(schema.users.id, user.id));
  revalidatePath(user.role === "teacher" ? "/prof" : "/eleve", "layout");
}
