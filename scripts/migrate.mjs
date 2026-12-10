// Applique les migrations SQL du dossier ./drizzle (attend que la base soit prête).
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL n'est pas défini.");
  process.exit(1);
}

const sql = postgres(url, { max: 1, onnotice: () => {} });

for (let attempt = 1; ; attempt++) {
  try {
    await sql`select 1`;
    break;
  } catch (e) {
    if (attempt >= 30) {
      console.error("Base de données injoignable :", e.message);
      process.exit(1);
    }
    console.log(`En attente de la base de données… (${attempt})`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}

await migrate(drizzle({ client: sql }), { migrationsFolder: new URL("../drizzle", import.meta.url).pathname });
console.log("✓ Migrations appliquées");
await sql.end();
