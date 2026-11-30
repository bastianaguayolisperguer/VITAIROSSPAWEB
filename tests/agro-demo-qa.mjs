import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.AGRO_DEMO_QA_PORT || 4182);
const baseUrl = `http://127.0.0.1:${port}`;
const demoUrl = `${baseUrl}/agro-intelligence/demo/`;
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const failures = [];
const results = [];
let browser;

const check = (condition, message) => { if (!condition) failures.push(message); };
const server = spawn('python', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], {
  cwd: repoRoot,
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true
});

const waitForServer = async () => {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      await new Promise((resolve, reject) => {
        const request = http.get(demoUrl, (response) => {
          response.resume();
          response.on('end', () => response.statusCode === 200 ? resolve() : reject(new Error(String(response.statusCode))));
        });
        request.setTimeout(1000, () => request.destroy(new Error('timeout')));
        request.on('error', reject);
      });
      return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error('No fue posible iniciar el servidor local de la demo.');
};

try {
  const html = await readFile(path.join(repoRoot, 'agro-intelligence', 'demo', 'index.html'), 'utf8');
  const script = await readFile(path.join(repoRoot, 'agro-intelligence', 'demo', 'demo.js'), 'utf8');
  const readme = await readFile(path.join(repoRoot, 'agro-intelligence', 'demo', 'README.md'), 'utf8');

  check(/name="robots" content="noindex,follow"/.test(html), 'Falta noindex,follow.');
  check(/href="\/agro-intelligence\/"/.test(html), 'Falta retorno relativo a la landing.');
  check(/href="\/agro-intelligence\/#diagnostico"/.test(html), 'Falta CTA al anchor real de diagnóstico.');
  check(!/localhost|127\.0\.0\.1/.test(html), 'El HTML hardcodea un host local.');
  check(!/navigator\.serviceWorker|serviceWorker\.register/.test(script), 'La demo registra un service worker.');
  check(/Ver demo interactiva/.test(readme) && /no se modifica/i.test(readme), 'No se documentó el CTA futuro sin modificar la landing.');

  await waitForServer();
  browser = await chromium.launch({ headless: true, executablePath: edgePath });

  for (const viewport of [
    { name: 'desktop', width: 1440, height: 960 },
    { name: 'tablet', width: 768, height: 1024 },
    { name: 'mobile', width: 390, height: 844 },
    { name: 'mobile-small', width: 320, height: 720 }
  ]) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion: 'reduce', locale: 'es-CL' });
    const page = await context.newPage();
    await page.addInitScript(() => { window.dataLayer = []; });
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('requestfailed', (request) => failedRequests.push(request.url()));
    const response = await page.goto(demoUrl, { waitUntil: 'networkidle' });

    const audit = await page.evaluate(() => ({
      title: document.title,
      robots: document.querySelector('meta[name="robots"]')?.content,
      h1Count: document.querySelectorAll('h1').length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      brokenImages: Array.from(document.images).filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.src),
      unnamedControls: Array.from(document.querySelectorAll('a,button,select')).filter((node) => node.getClientRects().length && !(node.getAttribute('aria-label') || node.textContent || '').trim()).length,
      minControlHeight: Math.min(...Array.from(document.querySelectorAll('button,a.button,select')).filter((node) => node.getClientRects().length).map((node) => node.getBoundingClientRect().height)),
      openEvents: window.dataLayer.filter((item) => item.event === 'agro_demo_open').length
    }));

    check(response?.status() === 200, `${viewport.name}: HTTP ${response?.status()}.`);
    check(audit.title === 'Demo | VITAIROS Agro Intelligence', `${viewport.name}: title incorrecto.`);
    check(audit.robots === 'noindex,follow', `${viewport.name}: robots incorrecto.`);
    check(audit.h1Count === 1, `${viewport.name}: H1 count ${audit.h1Count}.`);
    check(audit.overflow <= 1, `${viewport.name}: overflow horizontal ${audit.overflow}px.`);
    check(audit.brokenImages.length === 0, `${viewport.name}: imágenes rotas.`);
    check(audit.unnamedControls === 0, `${viewport.name}: controles sin nombre.`);
    check(audit.minControlHeight >= 40, `${viewport.name}: control menor a 40px (${audit.minControlHeight}).`);
    check(audit.openEvents === 1, `${viewport.name}: agro_demo_open no se emitió una vez.`);
    check(consoleErrors.length === 0 && pageErrors.length === 0 && failedRequests.length === 0, `${viewport.name}: errores runtime o red.`);
    results.push({ viewport: viewport.name, ...audit, consoleErrors, pageErrors, failedRequests });
    await context.close();
  }

  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference', locale: 'es-CL' });
  const page = await context.newPage();
  await page.addInitScript(() => { window.dataLayer = []; });
  await page.goto(`${demoUrl}?view=alerts&scenario=water-stress`, { waitUntil: 'networkidle' });
  check((await page.locator('#viewAlerts').getAttribute('aria-selected')) === 'true', 'Deep link view=alerts no activa Alertas.');
  check((await page.locator('#scenarioSelect').inputValue()) === 'water-stress', 'Deep link scenario=water-stress no se aplica.');
  check((await page.locator('#insightSector').textContent()) === 'N2', 'El escenario de estrés no actualiza el contexto.');

  await page.locator('#scenarioSelect').selectOption('pressure-drop');
  check(new URL(page.url()).searchParams.get('scenario') === 'pressure-drop', 'El escenario no sincroniza la URL.');
  await page.locator('[data-decision="field-check"]').click();
  check(await page.locator('#decisionResult').isVisible(), 'La decisión no entrega confirmación visible.');

  await page.locator('#presentationToggle').click();
  check(await page.locator('body').evaluate((node) => node.classList.contains('is-presentation')), 'Modo presentación no se activa.');
  check(new URL(page.url()).searchParams.get('mode') === 'presentation', 'Modo presentación no sincroniza la URL.');
  await page.locator('#presentationToggle').click();

  await page.locator('#guidedStart').click();
  check(await page.locator('#guidedPanel').isVisible(), 'El recorrido guiado no inicia.');
  for (let step = 0; step < 4; step += 1) await page.locator('#guidedNext').click();
  check(await page.locator('#demoComplete').isVisible(), 'El recorrido no muestra el cierre comercial.');
  check((await page.locator('#demoComplete a[href="/agro-intelligence/"]').count()) === 1, 'El cierre no enlaza a la landing.');
  check((await page.locator('#demoComplete a[href="/agro-intelligence/#diagnostico"]').count()) === 1, 'El cierre no enlaza al diagnóstico.');

  const events = await page.evaluate(() => window.dataLayer.map((item) => item.event));
  for (const event of ['agro_demo_open', 'agro_demo_scenario', 'agro_demo_decision', 'agro_demo_guided_start', 'agro_demo_complete']) {
    check(events.includes(event), `Falta evento ${event}.`);
  }
  await context.close();

  const presentationContext = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce', locale: 'es-CL' });
  const presentationPage = await presentationContext.newPage();
  await presentationPage.goto(`${demoUrl}?mode=presentation`, { waitUntil: 'networkidle' });
  check(await presentationPage.locator('body.is-presentation').isVisible(), 'Deep link de presentación no activa el modo feria.');
  check(await presentationPage.locator('#guidedPanel').isVisible(), 'Modo feria no inicia el recorrido.');
  await presentationContext.close();
} finally {
  if (browser) await browser.close();
  server.kill();
}

console.log(JSON.stringify({ ok: failures.length === 0, failures, results }, null, 2));
if (failures.length) process.exitCode = 1;
