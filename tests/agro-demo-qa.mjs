import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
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
const screenshotDir = path.join(repoRoot, 'artifacts', 'agro-intelligence-demo-v2');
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
  for (let attempt = 0; attempt < 60; attempt += 1) {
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

const observePage = (page) => {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('requestfailed', (request) => failedRequests.push(`${request.method()} ${request.url()}`));
  return { consoleErrors, pageErrors, failedRequests };
};

const screenshotState = async (page, name, progress, options = {}) => {
  await page.goto(options.url || demoUrl, { waitUntil: 'networkidle' });
  if (progress !== null) await page.evaluate(({ p, decision }) => window.__agroDemo.setProgress(p, { decision, running: false }), { p: progress, decision: options.decision });
  if (options.scrollTo) await page.evaluate((selector) => {
    const node = document.querySelector(selector);
    if (!node) return;
    const offset = window.innerWidth <= 760 ? 12 : 84;
    window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - offset);
  }, options.scrollTo);
  await page.waitForTimeout(120);
  const target = path.join(screenshotDir, name);
  await page.screenshot({ path: target, fullPage: Boolean(options.fullPage), animations: 'disabled' });
  return target;
};

try {
  const [html, script, readme, landingHtml] = await Promise.all([
    readFile(path.join(repoRoot, 'agro-intelligence', 'demo', 'index.html'), 'utf8'),
    readFile(path.join(repoRoot, 'agro-intelligence', 'demo', 'demo.js'), 'utf8'),
    readFile(path.join(repoRoot, 'agro-intelligence', 'demo', 'README.md'), 'utf8'),
    readFile(path.join(repoRoot, 'agro-intelligence', 'index.html'), 'utf8')
  ]);

  check(/name="robots" content="noindex,follow"/.test(html), 'Falta noindex,follow.');
  check(/Predio Demostrativo VITAIROS/.test(html), 'Falta el nombre neutro del predio.');
  check(/Paltos 02/.test(html), 'Paltos 02 no es protagonista.');
  check(/Agua · Ambiente · Planta/.test(html), 'Falta la firma Agua + Ambiente + Planta.');
  check(/href="\/agro-intelligence\/#diagnostico"/.test(html), 'Falta CTA al diagnóstico.');
  check(/class="attract-core"><img src="\.\.\/vitairos-logo\.webp"/.test(html) && !/class="attract-core"><span>V<\/span>/.test(html), 'El modo de atracción no usa el isotipo real de VITAIROS.');
  check(/class="context-core"><img src="\.\.\/vitairos-logo\.webp"/.test(html) && !/class="context-core"><span>V<\/span>/.test(html), 'El núcleo de Agro Intelligence no usa el isotipo real de VITAIROS.');
  check(!/localhost|127\.0\.0\.1/.test(html), 'El HTML hardcodea un host local.');
  check(!/Math\.random/.test(script), 'La simulación usa valores aleatorios.');
  check(!/navigator\.serviceWorker|serviceWorker\.register/.test(script), 'La demo registra un service worker.');
  check(/simulationEngine/.test(script) && /scenarioEngine/.test(script) && /demoData/.test(script), 'No se preservó la separación simulationEngine/scenarioEngine/demoData.');
  check(/realSensorAdapter/.test(readme), 'README no documenta el reemplazo futuro por realSensorAdapter.');
  check(/class="button button--secondary button--demo" href="\.\/demo\/" data-analytics="demo_cta"/.test(landingHtml), 'La landing no contiene el CTA visible hacia la demo.');

  await mkdir(screenshotDir, { recursive: true });
  await waitForServer();
  browser = await chromium.launch({ headless: true, executablePath: edgePath });

  const viewports = [
    { name: 'presentation-1920', width: 1920, height: 1080 },
    { name: 'desktop-1440', width: 1440, height: 960 },
    { name: 'tablet-1024', width: 1024, height: 768 },
    { name: 'tablet-768', width: 768, height: 1024 },
    { name: 'mobile-390', width: 390, height: 844 },
    { name: 'mobile-320', width: 320, height: 720 }
  ];

  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height }, reducedMotion: 'reduce', locale: 'es-CL', hasTouch: viewport.width <= 1024 });
    const page = await context.newPage();
    await page.addInitScript(() => { window.dataLayer = []; });
    const observed = observePage(page);
    const response = await page.goto(demoUrl, { waitUntil: 'networkidle' });
    const baselinePerformance = await page.evaluate(() => ({
      domNodes: document.querySelectorAll('*').length,
      resources: performance.getEntriesByType('resource').length,
      encodedBytes: performance.getEntriesByType('resource').reduce((total, entry) => total + (entry.encodedBodySize || 0), 0),
      loadDuration: Math.round(performance.getEntriesByType('navigation')[0]?.duration || 0)
    }));
    await page.evaluate(() => window.__agroDemo.setProgress(.765, { running: false }));
    await page.waitForTimeout(80);
    const audit = await page.evaluate(() => ({
      title: document.title,
      robots: document.querySelector('meta[name="robots"]')?.content,
      visibleH1: Array.from(document.querySelectorAll('h1')).filter((node) => node.getClientRects().length).length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      brokenImages: Array.from(document.images).filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.src),
      unnamedControls: Array.from(document.querySelectorAll('a,button,select')).filter((node) => node.getClientRects().length && !(node.getAttribute('aria-label') || node.textContent || '').trim()).length,
      primaryControlHeight: document.querySelector('#simulateDay').getBoundingClientRect().height,
      phase: document.body.dataset.phase,
      decisionVisible: document.querySelector('#decisionZone').getClientRects().length > 0,
      openEvents: window.dataLayer.filter((item) => item.event === 'agro_demo_open').length
    }));

    check(response?.status() === 200, `${viewport.name}: HTTP ${response?.status()}.`);
    check(audit.title === 'Demo | VITAIROS Agro Intelligence', `${viewport.name}: title incorrecto.`);
    check(audit.robots === 'noindex,follow', `${viewport.name}: robots incorrecto.`);
    check(audit.visibleH1 === 1, `${viewport.name}: H1 visibles ${audit.visibleH1}.`);
    check(audit.overflow <= 1, `${viewport.name}: overflow horizontal ${audit.overflow}px.`);
    check(audit.brokenImages.length === 0, `${viewport.name}: imágenes rotas.`);
    check(audit.unnamedControls === 0, `${viewport.name}: controles sin nombre.`);
    check(audit.primaryControlHeight >= 40, `${viewport.name}: CTA principal menor a 40px.`);
    check(audit.phase === 'recommendation' && audit.decisionVisible, `${viewport.name}: recomendación o decisión no visible.`);
    check(audit.openEvents === 1, `${viewport.name}: agro_demo_open no se emitió una vez.`);
    check(observed.consoleErrors.length === 0 && observed.pageErrors.length === 0 && observed.failedRequests.length === 0, `${viewport.name}: errores runtime/red ${JSON.stringify(observed)}.`);
    results.push({ viewport: viewport.name, ...audit, performance: baselinePerformance, ...observed });
    await context.close();
  }

  const interactionContext = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', locale: 'es-CL', hasTouch: true });
  const interactionPage = await interactionContext.newPage();
  const interactionObserved = observePage(interactionPage);
  await interactionPage.addInitScript(() => { window.dataLayer = []; });
  await interactionPage.goto(`${demoUrl}?view=events&scenario=rain-next`, { waitUntil: 'networkidle' });
  check(await interactionPage.locator('#eventsView').isVisible(), 'Deep link view=events no activa Eventos.');
  check((await interactionPage.locator('#scenarioSelect').inputValue()) === 'rain-next', 'Deep link scenario=rain-next no se aplica.');
  await interactionPage.locator('[data-return-field]').first().click();
  check(await interactionPage.locator('#fieldView').isVisible(), 'Volver al predio no funciona con touch.');

  const firstRun = await interactionPage.evaluate(() => window.__agroDemo.setProgress(.67, { running: false }).values);
  await interactionPage.evaluate(() => window.__agroDemo.reset());
  const secondRun = await interactionPage.evaluate(() => window.__agroDemo.setProgress(.67, { running: false }).values);
  check(JSON.stringify(firstRun) === JSON.stringify(secondRun), 'La simulación no es reproducible.');

  await interactionPage.locator('#scenarioSelect').selectOption('water-stress');
  await interactionPage.evaluate(() => window.__agroDemo.setProgress(.78, { running: false }));
  await interactionPage.locator('[data-decision="approve"]').click();
  await interactionPage.evaluate(() => window.__agroDemo.setProgress(.84, { decision: 'approve', running: false }));
  check((await interactionPage.locator('body').getAttribute('data-phase')) === 'irrigation', 'Aprobar no conduce a riego activo.');
  check(await interactionPage.locator('#irrigationCard').isVisible(), 'Tarjeta Riego activo no aparece.');
  check((await interactionPage.locator('#valueDecision').textContent()) === '1', 'La decisión no se registra en valor visible.');

  await interactionPage.locator('[data-sector="paltos-01"]').click();
  check((await interactionPage.locator('#stateTitle').textContent()) === 'Paltos 01', 'La selección de sector no contextualiza el estado.');
  await interactionPage.locator('#focusP02').click();
  check((await interactionPage.locator('#stateTitle').textContent()) === 'Paltos 02', 'No se puede volver a Paltos 02.');
  await interactionPage.locator('[data-sensor="P02-A"]').click();
  check(await interactionPage.locator('#sensorPopover').isVisible(), 'El sensor no abre detalle con touch.');
  await interactionPage.locator('#sensorClose').click();

  await interactionPage.evaluate(() => window.__agroDemo.reset());
  const resetAudit = await interactionPage.evaluate(() => ({ progress: window.__agroDemo.simulationEngine.progress, phase: document.body.dataset.phase, timeline: document.querySelectorAll('#liveTimeline li').length, decision: document.querySelector('#valueDecision').textContent }));
  check(resetAudit.progress === 0 && resetAudit.phase === 'stable' && resetAudit.timeline === 1 && resetAudit.decision === '0', `Reset incoherente: ${JSON.stringify(resetAudit)}.`);
  check(interactionObserved.consoleErrors.length === 0 && interactionObserved.pageErrors.length === 0 && interactionObserved.failedRequests.length === 0, `Interacciones: errores runtime/red ${JSON.stringify(interactionObserved)}.`);
  await interactionContext.close();

  const presentationContext = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'no-preference', locale: 'es-CL' });
  const presentationPage = await presentationContext.newPage();
  const presentationObserved = observePage(presentationPage);
  await presentationPage.goto(`${demoUrl}?mode=presentation`, { waitUntil: 'networkidle' });
  await presentationPage.waitForTimeout(1350);
  const presentationAudit = await presentationPage.evaluate(() => ({ presentation: document.body.classList.contains('is-presentation'), running: window.__agroDemo.simulationEngine.running, automatic: window.__agroDemo.simulationEngine.automatic, progress: window.__agroDemo.simulationEngine.progress }));
  check(presentationAudit.presentation && presentationAudit.running && presentationAudit.automatic && presentationAudit.progress > 0, `Modo presentación no inicia demo automática: ${JSON.stringify(presentationAudit)}.`);
  check(presentationObserved.consoleErrors.length === 0 && presentationObserved.pageErrors.length === 0 && presentationObserved.failedRequests.length === 0, `Presentación: errores runtime/red ${JSON.stringify(presentationObserved)}.`);
  await presentationContext.close();

  const reducedContext = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce', locale: 'es-CL' });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.goto(demoUrl, { waitUntil: 'networkidle' });
  const reducedAudit = await reducedPage.evaluate(() => ({ reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, animation: getComputedStyle(document.querySelector('.context-core'),'::after').animationDuration }));
  check(reducedAudit.reduced && Number.parseFloat(reducedAudit.animation) <= .001, `Reduced motion no reduce animaciones: ${JSON.stringify(reducedAudit)}.`);
  await reducedContext.close();

  const landingContext = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce', locale: 'es-CL' });
  const landingPage = await landingContext.newPage();
  const landingObserved = observePage(landingPage);
  await landingPage.goto(`${baseUrl}/agro-intelligence/`, { waitUntil: 'networkidle' });
  await landingPage.waitForTimeout(900);
  const landingAudit = await landingPage.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    href: document.querySelector('.button--demo')?.getAttribute('href'),
    text: document.querySelector('.button--demo')?.textContent?.trim(),
    visible: Boolean(document.querySelector('.button--demo')?.getClientRects().length)
  }));
  check(landingAudit.overflow <= 1 && landingAudit.href === './demo/' && landingAudit.text.includes('Ver demo interactiva') && landingAudit.visible, `CTA landing inválido: ${JSON.stringify(landingAudit)}.`);
  check(landingObserved.consoleErrors.length === 0 && landingObserved.pageErrors.length === 0 && landingObserved.failedRequests.length === 0, `Landing: errores runtime/red ${JSON.stringify(landingObserved)}.`);
  await landingPage.screenshot({ path: path.join(screenshotDir, '08-landing-demo-cta.png'), animations: 'disabled' });
  await Promise.all([landingPage.waitForURL('**/agro-intelligence/demo/'), landingPage.locator('.button--demo').click()]);
  check(landingPage.url().endsWith('/agro-intelligence/demo/'), 'El CTA de la landing no navega a la demo.');
  await landingContext.close();

  const attractContext = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce', locale: 'es-CL' });
  const attractPage = await attractContext.newPage();
  await attractPage.goto(`${demoUrl}?attract=1`, { waitUntil: 'networkidle' });
  const attractAudit = await attractPage.evaluate(() => {
    const core = document.querySelector('.attract-core');
    const logo = core?.querySelector('img');
    return { visible: Boolean(core?.getClientRects().length), logoLoaded: Boolean(logo?.complete && logo?.naturalWidth), legacyV: core?.textContent?.trim() === 'V' };
  });
  check(attractAudit.visible && attractAudit.logoLoaded && !attractAudit.legacyV, `Logo del attract mode inválido: ${JSON.stringify(attractAudit)}.`);
  await attractPage.screenshot({ path: path.join(screenshotDir, '09-attract-logo.png'), animations: 'disabled' });
  await attractContext.close();

  const shotContext = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce', locale: 'es-CL', deviceScaleFactor: 1 });
  const shotPage = await shotContext.newPage();
  const shots = [];
  shots.push(await screenshotState(shotPage, '01-command-center.png', 0));
  shots.push(await screenshotState(shotPage, '02-water-stress.png', .72));
  shots.push(await screenshotState(shotPage, '03-agro-intelligence.png', .765, { scrollTo: '#intelligenceCard' }));
  shots.push(await screenshotState(shotPage, '04-irrigation-active.png', .84, { decision: 'approve', scrollTo: '#irrigationCard' }));
  shots.push(await screenshotState(shotPage, '05-after-irrigation.png', .965, { decision: 'approve', scrollTo: '#outcomeCard' }));
  await shotContext.close();

  const mobileShotContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', locale: 'es-CL', deviceScaleFactor: 1 });
  const mobileShotPage = await mobileShotContext.newPage();
  shots.push(await screenshotState(mobileShotPage, '06-mobile.png', .765, { scrollTo: '#intelligenceCard' }));
  await mobileShotContext.close();

  const presentationShotContext = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce', locale: 'es-CL', deviceScaleFactor: 1 });
  const presentationShotPage = await presentationShotContext.newPage();
  shots.push(await screenshotState(presentationShotPage, '07-presentation.png', .755, { url: `${demoUrl}?mode=presentation` }));
  await presentationShotContext.close();

  const contactContext = await browser.newContext({ viewport: { width: 1800, height: 1400 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  const contactPage = await contactContext.newPage();
  const images = await Promise.all(shots.map(async (shot) => ({ name: path.basename(shot), data: (await readFile(shot)).toString('base64') })));
  await contactPage.setContent(`<!doctype html><html><head><style>*{box-sizing:border-box}body{margin:0;padding:48px;background:#031319;color:#eff8f4;font:18px Arial}h1{margin:0 0 28px;font-size:34px}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:24px}.item{padding:14px;background:#09232a;border:1px solid #1b4646;border-radius:16px}.item img{width:100%;height:310px;display:block;object-fit:cover;object-position:top;border-radius:10px}.item b{display:block;padding:12px 4px 2px;color:#8fe0ba;font-size:15px;letter-spacing:.03em}</style></head><body><h1>VITAIROS Agro Intelligence · Demo V2</h1><div class="grid">${images.map((image) => `<div class="item"><img src="data:image/png;base64,${image.data}"><b>${image.name}</b></div>`).join('')}</div></body></html>`, { waitUntil: 'load' });
  await contactPage.screenshot({ path: path.join(screenshotDir, 'contact-sheet.png'), fullPage: true, animations: 'disabled' });
  await contactContext.close();
} finally {
  if (browser) await browser.close();
  server.kill();
}

console.log(JSON.stringify({ ok: failures.length === 0, failures, results, screenshotDir }, null, 2));
if (failures.length) process.exitCode = 1;
