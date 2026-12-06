// Copies the shared API types and formatting from the web app to the mobile app.
// With --check it only fails when they differ.
import { readFileSync, writeFileSync } from "node:fs";

for (const file of ["types.ts", "format.ts"]) {
  const source = readFileSync(new URL(`../web/src/lib/${file}`, import.meta.url), "utf8");
  const target = new URL(`../mobile/src/${file}`, import.meta.url);
  if (!process.argv.includes("--check")) writeFileSync(target, source);
  else if (readFileSync(target, "utf8") !== source) throw new Error(`mobile/src/${file} is out of date. Run "npm run sync-types" in mobile/.`);
}
