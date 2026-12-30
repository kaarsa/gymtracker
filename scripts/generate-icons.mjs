// Renders the PNG app icons from public/icons/icon.svg. Run: node scripts/generate-icons.mjs
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const dir = new URL("../public/icons/", import.meta.url);
const svg = await readFile(new URL("icon.svg", dir), "utf8");
// iOS and Android apply their own corner mask, so those icons fill the whole square.
const square = svg.replace(' rx="112"', "");
const maskable = square.replace('viewBox="0 0 512 512"', 'viewBox="-64 -64 640 640"').replace('<rect width="512" height="512"', '<rect x="-64" y="-64" width="640" height="640"');

const render = (source, size, name) =>
  sharp(Buffer.from(source), { density: 300 }).resize(size, size).png().toFile(new URL(name, dir).pathname.replace(/^\/(\w:)/, "$1"));

await Promise.all([
  render(svg, 192, "icon-192.png"),
  render(svg, 512, "icon-512.png"),
  render(maskable, 512, "icon-maskable-512.png"),
  render(square, 180, "apple-touch-icon.png"),
]);
