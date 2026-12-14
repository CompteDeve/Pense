import "server-only";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { readResetToken } from "@/lib/auth/session";

/** Le jeton est-il encore valable (code non utilisé et non expiré) ? */
export async function getValidReset() {
  const token = await readResetToken();
  if (!token) return null;
  const [reset] = await db
    .select({ id: schema.passwordResetCodes.id })
    .from(schema.passwordResetCodes)
    .where(
      and(
        eq(schema.passwordResetCodes.id, token.resetId),
        eq(schema.passwordResetCodes.userId, token.userId),
        isNull(schema.passwordResetCodes.usedAt),
        gt(schema.passwordResetCodes.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return reset ? token : null;
}
