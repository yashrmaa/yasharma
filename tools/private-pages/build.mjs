#!/usr/bin/env node
// Builds a link-only private page: the page and its photos are encrypted with
// AES-256-GCM, and only the encrypted file is committed (the repo is public).
// The key lives in the URL fragment (#k=...), which browsers never send to the
// server, so only people holding the full link can read the page.
//
//   node tools/private-pages/build.mjs                 # build, print the link
//   node tools/private-pages/build.mjs --preview out.html   # also write the plain page
//   node tools/private-pages/build.mjs --rotate        # new URL and key; old link stops working
//
// Source lives in private/moving-sale/ (gitignored): sale.json, images/, secret.json.

import { randomBytes, webcrypto } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const args = process.argv.slice(2);
const flag = name => args.includes(name);
const option = name => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

const src = resolve(option("--src") ?? join(root, "private/moving-sale"));
const template = resolve(option("--template") ?? join(root, "tools/private-pages/moving-sale.html"));
const secretPath = join(src, "secret.json");
const b64url = buf => Buffer.from(buf).toString("base64url");

if (!existsSync(join(src, "sale.json"))) {
  console.error(`No sale.json in ${src}. Put the private source there first.`);
  process.exit(1);
}

let secret = existsSync(secretPath) ? JSON.parse(await readFile(secretPath, "utf8")) : null;
if (!secret || flag("--rotate")) {
  const old = secret?.slug;
  secret = { slug: randomBytes(9).toString("base64url").replace(/[-_]/g, "x").toLowerCase(), key: b64url(randomBytes(32)) };
  await writeFile(secretPath, JSON.stringify(secret, null, 2) + "\n", { mode: 0o600 });
  if (old) await rm(join(root, "static/p", old), { recursive: true, force: true });
  console.log(old ? `Rotated: removed static/p/${old}/` : "Created a new link secret in " + secretPath);
}

// Inline the photos so the whole page (and every photo) sits inside the ciphertext.
const sale = JSON.parse(await readFile(join(src, "sale.json"), "utf8"));
const mime = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" };
const cache = new Map();
for (const item of sale.items) {
  for (const photo of item.photos) {
    if (!cache.has(photo.file)) {
      const type = mime[extname(photo.file).toLowerCase()];
      if (!type) throw new Error(`Unsupported photo type: ${photo.file}`);
      cache.set(photo.file, `data:${type};base64,` + (await readFile(join(src, "images", photo.file))).toString("base64"));
    }
    photo.src = cache.get(photo.file);
  }
}
const json = JSON.stringify(sale).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
const page = (await readFile(template, "utf8")).replace("/*__SALE__*/null", () => json);

if (option("--preview")) {
  await writeFile(resolve(option("--preview")), page);
  console.log("Wrote plain preview to " + resolve(option("--preview")) + " (do not commit it)");
}

const iv = randomBytes(12);
const key = await webcrypto.subtle.importKey("raw", Buffer.from(secret.key, "base64url"), "AES-GCM", false, ["encrypt"]);
const sealed = Buffer.from(await webcrypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(page)));

const shell = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light dark">
<title>Moving sale</title>
<style>
  html,body{height:100%;margin:0}
  body{display:grid;place-items:center;background:#f4eee4;color:#221d17;font:17px/1.5 ui-sans-serif,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
  @media (prefers-color-scheme:dark){body{background:#16130f;color:#f3ece1}}
  .box{width:56px;height:56px;margin:0 auto 18px;border-radius:12px;background:#d9b48a;box-shadow:inset 0 -18px 0 #c9a074;animation:b 1.2s ease-in-out infinite}
  @keyframes b{50%{transform:translateY(-6px) rotate(-4deg)}}
  p{max-width:26em;margin:0 auto}
</style>
</head>
<body data-pagefind-ignore="all">
<main><div class="box" aria-hidden="true"></div><p id="msg">Opening…</p>
<noscript><p>This page needs JavaScript to open.</p></noscript></main>
<script>var DATA = "${b64url(sealed)}";</script>
<script>
(async () => {
  const say = t => { document.getElementById("msg").textContent = t; document.querySelector(".box").style.animation = "none"; };
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const k = new URLSearchParams(location.hash.slice(1)).get("k");
  if (!k) return say("This page only opens from its full link. Ask the person who shared it to send it again.");
  if (!window.crypto || !crypto.subtle) return say("Your browser can't open this page. Try a recent Safari or Chrome.");
  try {
    const key = await crypto.subtle.importKey("raw", bytes(k), "AES-GCM", false, ["decrypt"]);
    const page = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes("${b64url(iv)}") }, key, bytes(DATA));
    // document.open() only replaces the page once parsing has finished.
    if (document.readyState === "loading") await new Promise(r => document.addEventListener("DOMContentLoaded", r));
    document.open(); document.write(new TextDecoder().decode(page)); document.close();
  } catch (e) {
    say("This link looks incomplete or out of date. Ask for a fresh one.");
  }
})();
</script>
</body>
</html>
`;

const outDir = join(root, "static/p", secret.slug);
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, "index.html"), shell);

const baseURL = (await readFile(join(root, "config.yml"), "utf8")).match(/^baseURL:\s*"?([^"\n]+)"?/m)?.[1] ?? "https://example.com/";
console.log(`Wrote static/p/${secret.slug}/index.html (${(shell.length / 1024 / 1024).toFixed(2)} MB)`);
console.log(`\nPrivate link:\n${baseURL.replace(/\/?$/, "/")}p/${secret.slug}/#k=${secret.key}\n`);
