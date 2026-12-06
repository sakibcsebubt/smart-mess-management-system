// Draws the app icons from the same mark as web/src/app/icon.svg. Needs `npm ci` in web/ for sharp.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const sharp = createRequire(`${root}web/package.json`)("sharp");
const bowl = (color, accent) => `<path d="M14 33h36a18 18 0 0 1-10 15.500V51H24v-2.500A18 18 0 0 1 14 33Z" fill="${color}"/><path d="M19 28a13 13 0 0 1 26 0Z" fill="${accent}"/>`;
// scale < 1 leaves the safe zone that Android masks need.
const svg = (background, mark, scale) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 64 64">${background ? `<rect width="64" height="64" fill="${background}"/>` : ""}<g transform="translate(32 32) scale(${scale}) translate(-32 -33)">${mark}</g></svg>`;

const files = {
  "icon.png": svg("#0f5c43", bowl("#fff", "#f0a63a"), 1.1),
  "android-icon-foreground.png": svg(null, bowl("#fff", "#f0a63a"), 0.8),
  "android-icon-monochrome.png": svg(null, bowl("#fff", "#fff"), 0.8),
  "splash-icon.png": svg(null, bowl("#fff", "#f0a63a"), 1.2),
};
for (const [name, source] of Object.entries(files)) await sharp(Buffer.from(source)).png().toFile(`${root}mobile/assets/${name}`);
await sharp(Buffer.from(files["icon.png"])).resize(48).png().toFile(`${root}mobile/assets/favicon.png`);
