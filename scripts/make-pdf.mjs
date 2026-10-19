// Prints the /#/document page to public/Leadline-Product-Document.pdf with
// headless Chrome. Needs `npm run dev` running (default http://localhost:5173).
//   node scripts/make-pdf.mjs [base-url]
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const base = process.argv[2] || "http://localhost:5173/";
const chrome = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium"
].find(existsSync);
if (!chrome) throw new Error("Chrome not found");

const out = new URL("../public/Leadline-Product-Document.pdf", import.meta.url).pathname;
execFileSync(chrome, [
  "--headless=new",
  "--disable-gpu",
  "--no-pdf-header-footer",
  "--virtual-time-budget=8000",
  `--print-to-pdf=${out}`,
  `${base}#/document`
], { stdio: "inherit" });
console.log(`wrote ${out}`);
