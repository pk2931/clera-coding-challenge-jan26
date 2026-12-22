import { readFile } from "node:fs/promises";
import type { Fruit } from "../supabase/functions/_shared/generateFruit.ts";
import { surreal } from "../supabase/functions/_shared/surreal.ts";

const query = surreal((name) => process.env[name]);
const fruits: Fruit[] = JSON.parse(await readFile(
  new URL("../data/raw_apples_and_oranges.json", import.meta.url),
  "utf8",
));

await query(`
  DEFINE TABLE IF NOT EXISTS fruit SCHEMALESS;
  DEFINE TABLE IF NOT EXISTS match_run SCHEMALESS;
  DEFINE INDEX IF NOT EXISTS fruit_type ON fruit FIELDS type;
  DEFINE INDEX IF NOT EXISTS match_run_created ON match_run FIELDS createdAt;
`);

await query(`
  BEGIN TRANSACTION;
  FOR $seed IN $fruits {
    UPSERT type::thing("fruit", $seed.key) CONTENT $seed.fruit;
  };
  COMMIT TRANSACTION;
`, { fruits: fruits.map((fruit, index) => ({ key: `seed_${index + 1}`, fruit })) });

console.log(`Seeded ${fruits.length} fruits without changing existing matchmaking runs.`);
