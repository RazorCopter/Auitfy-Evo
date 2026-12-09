import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("../../", import.meta.url));
const build = resolve(root, "frontend/out");
const shots = process.argv[2] && resolve(process.argv[2]);
if (shots) await mkdir(shots, { recursive: true });

const markdown = await readFile(join(root, "backend/app/terms_bundle/2.0.md"), "utf8");
const manifest = JSON.parse(await readFile(join(root, "backend/app/terms_bundle/manifest.json"), "utf8"));
const release = manifest.find((entry) => entry.version === "2.0");
const document = { ...release, id: "autify_terms:2.0", sha256: "sha256:" + release.sha256, markdown, state: "published" };
const acknowledgementDate = "2026-12-09T15:40:00Z";
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".svg": "image/svg+xml" };

const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    const file = resolve(build, "." + (path.endsWith("/") ? path + "index.html" : path));
    assert(file.startsWith(build + sep));
    res.setHeader("Content-Type", mime[extname(file)] || "application/octet-stream");
    res.end(await readFile(file));
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const url = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch();

async function open(viewport, { malicious = false, dark = false } = {}) {
  const page = await browser.newPage({ viewport, acceptDownloads: true });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  let required = true;
  let active = malicious ? { ...document, markdown: document.markdown +
    "\n\n<script>window.unsafeTerms = true</script>\n\n" +
    "<img src=x onerror=window.unsafeTerms=true>\n\n" +
    "[Link dimostrativo](javascript:window.unsafeTerms=true)\n\n![Remota](https://example.invalid/x.png)" } : document;
  await page.addInitScript((darkMode) => {
    if (darkMode) localStorage.setItem("autify_evo_theme_mode_v1", "dark");
    sessionStorage.setItem("jwt_token", "synthetic-browser-session");
    sessionStorage.setItem("auth_role", "admin");
    sessionStorage.setItem("auth_username", "admin");
  }, dark);
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = (body, status = 200) => route.fulfill({ json: body, status });
    const status = () => ({ document: active, required, acknowledged_at: required ? null : acknowledgementDate });
    if (path.endsWith("/license/status")) return json({ valid: true, status: "active" });
    if (path.endsWith("/terms/current")) return json(status());
    if (path.endsWith("/terms/acknowledge")) {
      const sent = route.request().postDataJSON();
      assert.equal(sent.sha256, active.sha256);
      assert.equal(sent.document_id, active.id);
      assert.equal(sent.version, active.version);
      assert.equal(sent.acknowledged, true);
      required = false;
      return json(status());
    }
    if (path.endsWith("/terms/history/2.0")) return json(document);
    if (path.endsWith("/terms/history")) return json([document]);
    if (path.endsWith("/terms/registry")) return json({
      version: "2.0", published_at: release.published_at, active_operators: 2, acknowledged: 1, pending: 1, coverage: 50,
      operators: [
        { username: "admin", role: "admin", terms_version: "2.0", acknowledged_at: acknowledgementDate, current_confirmed: true },
        { username: "operatore", role: "viewer", terms_version: null, acknowledged_at: null, current_confirmed: false },
      ],
    });
    if (path.endsWith("/terms/registry.csv")) return route.fulfill({ contentType: "text/csv", body: "Operatore,Ruolo\nadmin,admin\n" });
    if (path.includes("notifications") && required) {
      return json({ detail: { code: "terms_acknowledgement_required", message: "Presa visione richiesta" } }, 403);
    }
    if (path.includes("notifications")) return json(path.includes("count") ? { unread_count: 0 } : []);
    return json({ detail: "Risposta simulata indisponibile" }, 503);
  });
  await page.goto(url);
  await page.getByRole("heading", { name: "Termini e Condizioni di Utilizzo", exact: true }).waitFor();
  return { page, errors, publish() {
    active = { ...document, id: "autify_terms:2.1", version: "2.1", sha256: "sha256:" + "1".repeat(64) };
    required = true;
  } };
}

try {
  const desktop = await open({ width: 1440, height: 1000 });
  const { page } = desktop;
  const confirm = page.getByRole("button", { name: "Conferma e continua" });
  assert(await confirm.isDisabled());
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  assert(await page.locator("#terms-title").evaluate((element) => element === document.activeElement));
  assert.equal(await page.getByRole("navigation", { name: "Indice degli articoli" }).getByRole("link").count(), 16);
  if (shots) await page.screenshot({ path: join(shots, "presa-visione-desktop.png") });
  const [, downloaded] = await Promise.all([
    page.getByRole("button", { name: "Scarica Markdown" }).click(),
    page.waitForEvent("download"),
  ]);
  assert.equal(await readFile(await downloaded.path(), "utf8"), markdown);
  await page.evaluate(() => {
    const append = document.body.appendChild;
    document.body.appendChild = function (node) {
      const result = append.call(this, node);
      if (node instanceof HTMLIFrameElement && node.title === "Anteprima di stampa dei termini") {
        node.contentWindow.print = () => {
          window.printedTerms = node.contentDocument.body.textContent;
          node.contentWindow.dispatchEvent(new Event("afterprint"));
        };
      }
      return result;
    };
  });
  await page.getByRole("button", { name: "Stampa", exact: true }).click();
  assert.match(await page.evaluate(() => window.printedTerms), /16\. Contatti/);
  assert.equal(await page.locator('iframe[title="Anteprima di stampa dei termini"]').count(), 0);
  await page.getByRole("link", { name: "16. Contatti" }).click();
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "16. Contatti");
  await page.getByRole("checkbox").check();
  await confirm.click();
  await page.getByRole("button", { name: "Cambia tema chiaro o scuro" }).waitFor();
  await page.getByRole("button", { name: "About & Termini" }).click();
  const about = page.getByRole("dialog", { name: "About & Termini" });
  await about.getByText("Presa visione confermata il", { exact: false }).waitFor();
  if (shots) await page.screenshot({ path: join(shots, "about-e-termini.png") });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Impostazioni", exact: true }).click();
  await page.getByRole("tab", { name: "Termini e Condizioni" }).click();
  await page.getByText("Registro delle prese visioni").waitFor();
  if (shots) await page.screenshot({ path: join(shots, "registro-amministrativo.png") });
  await Promise.all([page.getByRole("button", { name: "Esporta CSV" }).click(), page.waitForEvent("download")]);
  await page.getByRole("button", { name: "Consulta versione 2.0" }).click();
  await page.getByRole("dialog").getByRole("navigation", { name: "Indice degli articoli" }).waitFor();
  await page.keyboard.press("Escape");
  desktop.publish();
  await confirm.waitFor({ timeout: 22_000 });
  assert(await confirm.isDisabled());
  await page.getByText(/Versione 2.1/).waitFor();
  assert.deepEqual(desktop.errors, []);

  const mobile = await open({ width: 390, height: 844 }, { dark: true });
  assert(await mobile.page.locator("html").evaluate((root) => root.classList.contains("dark")));
  assert(await mobile.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  assert(await mobile.page.getByRole("button", { name: "Conferma e continua" }).isDisabled());
  if (shots) await mobile.page.screenshot({ path: join(shots, "presa-visione-mobile.png") });
  await mobile.page.getByRole("button", { name: "Esci", exact: true }).click();
  assert.equal(await mobile.page.evaluate(() => sessionStorage.getItem("jwt_token")), null);
  assert.deepEqual(mobile.errors, []);

  const unsafe = await open({ width: 390, height: 844 }, { malicious: true });
  const article = unsafe.page.locator("article");
  assert.equal(await article.locator("script, img").count(), 0);
  const href = await article.getByRole("link", { name: "Link dimostrativo" }).getAttribute("href");
  assert(!href || !href.startsWith("javascript:"));
  assert.equal(await unsafe.page.evaluate(() => window.unsafeTerms), undefined);
  assert.deepEqual(unsafe.errors, []);
  console.log("Browser Terms: desktop, dark mobile, session change, About, registry, exact download, print view and safe Markdown passed.");
} finally {
  await browser.close();
  await new Promise((done) => server.close(done));
}
