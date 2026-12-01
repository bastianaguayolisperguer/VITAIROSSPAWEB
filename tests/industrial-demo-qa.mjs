import { mkdir, readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.INDUSTRIAL_DEMO_QA_PORT || 4186);
const baseUrl = `http://127.0.0.1:${port}`;
const demoUrl = `${baseUrl}/vitairos-industrial-ai/demo/`;
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const screenshotDir = path.join(repoRoot, 'artifacts', 'mining-intelligence-demo');
const failures = [];
const results = [];
let browser;

const check = (condition, message) => { if (!condition) failures.push(message); };
const mimeTypes = { '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.webp':'image/webp','.svg':'image/svg+xml' };
const server = http.createServer(async (request,response) => {
  try {
    let pathname = decodeURIComponent(new URL(request.url,baseUrl).pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const target = path.resolve(repoRoot,`.${pathname}`);
    if (!target.startsWith(repoRoot)) throw new Error('Ruta inválida');
    const body = await readFile(target);
    response.writeHead(200,{ 'Content-Type':mimeTypes[path.extname(target).toLowerCase()] || 'application/octet-stream' });
    response.end(body);
  } catch (error) {
    if (process.env.INDUSTRIAL_DEMO_DEBUG === '1') console.error('SERVER_404',request.url,error.message);
    response.writeHead(404,{ 'Content-Type':'text/plain; charset=utf-8' });
    response.end('Not found');
  }
});
await new Promise((resolve,reject) => {
  server.once('error',reject);
  server.listen(port,'127.0.0.1',resolve);
});

const waitForServer = async () => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      await new Promise((resolve,reject) => {
        const request = http.get(demoUrl,(response) => { response.resume(); response.on('end',() => response.statusCode === 200 ? resolve() : reject(new Error(String(response.statusCode)))); });
        request.setTimeout(1000,() => request.destroy(new Error('timeout')));
        request.on('error',reject);
      });
      return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve,150));
  }
  throw new Error('No fue posible iniciar el servidor local de la demo industrial.');
};

const observePage = (page) => {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on('console',(message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('pageerror',(error) => pageErrors.push(error.message));
  page.on('requestfailed',(request) => failedRequests.push(`${request.method()} ${request.url()}`));
  return { consoleErrors,pageErrors,failedRequests };
};

const screenshotState = async (page,name,progress,options = {}) => {
  await page.goto(options.url || demoUrl,{ waitUntil:'networkidle' });
  if (progress !== null) await page.evaluate(({ p,decision,humanSimulated }) => window.__industrialDemo.setProgress(p,{ decision,running:false,humanSimulated }),{ p:progress,decision:options.decision,humanSimulated:options.humanSimulated });
  if (options.scrollTo) await page.evaluate((selector) => { const node = document.querySelector(selector); if (!node) return; const offset = window.innerWidth <= 768 ? 12 : 80; window.scrollTo(0,node.getBoundingClientRect().top + window.scrollY - offset); },options.scrollTo);
  await page.waitForTimeout(140);
  const target = path.join(screenshotDir,name);
  await page.screenshot({ path:target,fullPage:Boolean(options.fullPage),animations:'disabled' });
  return target;
};

try {
  const [html,script,readme,landingHtml,css] = await Promise.all([
    readFile(path.join(repoRoot,'vitairos-industrial-ai','demo','index.html'),'utf8'),
    readFile(path.join(repoRoot,'vitairos-industrial-ai','demo','demo.js'),'utf8'),
    readFile(path.join(repoRoot,'vitairos-industrial-ai','demo','README.md'),'utf8'),
    readFile(path.join(repoRoot,'vitairos-industrial-ai','index.html'),'utf8'),
    readFile(path.join(repoRoot,'vitairos-industrial-ai','demo','demo.css'),'utf8')
  ]);

  check(/name="robots" content="noindex,follow"/.test(html),'Falta noindex,follow.');
  check(/Operación Demostrativa VITAIROS/.test(html),'Falta el nombre ficticio de la operación.');
  check(/Correa transportadora CV-02/.test(html),'CV-02 no es protagonista.');
  check(/ACTIVO[\s\S]+PROCESO[\s\S]+OPERACIÓN/.test(html),'Falta la firma Activo + Proceso + Operación.');
  check(/Datos simulados/.test(html),'Falta el rótulo de datos simulados.');
  check(/class="intelligence-core"[\s\S]*assets\/vitairos-isotipo\.webp/.test(html) && !/class="intelligence-core"[\s\S]{0,120}>V</.test(html),'El núcleo no utiliza el isotipo oficial.');
  check(!/Math\.random/.test(script),'La simulación usa Math.random.');
  check(/const demoData/.test(script) && /scenarioEngine/.test(script) && /simulationEngine/.test(script) && /const UI/.test(script),'No se separaron demoData, scenarioEngine, simulationEngine y UI.');
  check(/realTelemetryAdapter/.test(readme),'README no documenta realTelemetryAdapter.');
  check(/href="\.\/demo\/" data-analytics="industrial_demo_cta"/.test(landingHtml),'La landing no contiene el CTA visible a la demo.');
  check(!/\bROI\b|porcentaje de ahorro|reducción de detenciones|predicción garantizada/i.test(html),'La demo contiene claims no permitidos.');
  check(/prefers-reduced-motion/.test(css),'Falta soporte reduced motion.');

  await mkdir(screenshotDir,{ recursive:true });
  await waitForServer();
  browser = await chromium.launch({ headless:true,executablePath:edgePath });

  const viewports = [
    { name:'presentation-1920',width:1920,height:1080 },
    { name:'desktop-1440',width:1440,height:960 },
    { name:'tablet-1024',width:1024,height:768 },
    { name:'tablet-768',width:768,height:1024 },
    { name:'mobile-390',width:390,height:844 },
    { name:'mobile-320',width:320,height:720 }
  ];

  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport:{ width:viewport.width,height:viewport.height },reducedMotion:'reduce',locale:'es-CL',hasTouch:viewport.width <= 1024 });
    const page = await context.newPage();
    await page.addInitScript(() => { window.dataLayer = []; });
    const observed = observePage(page);
    const response = await page.goto(demoUrl,{ waitUntil:'networkidle' });
    const performance = await page.evaluate(() => ({ domNodes:document.querySelectorAll('*').length,resources:performance.getEntriesByType('resource').length,encodedBytes:performance.getEntriesByType('resource').reduce((total,entry) => total + (entry.encodedBodySize || 0),0),loadDuration:Math.round(performance.getEntriesByType('navigation')[0]?.duration || 0) }));
    await page.evaluate(() => window.__industrialDemo.setProgress(.79,{ running:false }));
    await page.waitForTimeout(80);
    const audit = await page.evaluate(() => ({
      title:document.title,
      robots:document.querySelector('meta[name="robots"]')?.content,
      visibleH1:Array.from(document.querySelectorAll('h1')).filter((node) => node.getClientRects().length).length,
      overflow:document.documentElement.scrollWidth - document.documentElement.clientWidth,
      brokenImages:Array.from(document.images).filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.src),
      unnamedControls:Array.from(document.querySelectorAll('a,button,select')).filter((node) => node.getClientRects().length && !(node.getAttribute('aria-label') || node.textContent || '').trim()).length,
      primaryControlHeight:document.querySelector('#simulateShift').getBoundingClientRect().height,
      phase:document.body.dataset.phase,
      decisionVisible:document.querySelector('#decisionZone').getClientRects().length > 0,
      openEvents:window.dataLayer.filter((item) => item.event === 'industrial_demo_open').length
    }));
    check(response?.status() === 200,`${viewport.name}: HTTP ${response?.status()}.`);
    check(audit.title === 'Mining Command Center | VITAIROS Industrial AI',`${viewport.name}: title incorrecto.`);
    check(audit.robots === 'noindex,follow',`${viewport.name}: robots incorrecto.`);
    check(audit.visibleH1 === 1,`${viewport.name}: H1 visibles ${audit.visibleH1}.`);
    check(audit.overflow <= 1,`${viewport.name}: overflow horizontal ${audit.overflow}px.`);
    check(audit.brokenImages.length === 0,`${viewport.name}: imágenes rotas.`);
    check(audit.unnamedControls === 0,`${viewport.name}: controles sin nombre.`);
    check(audit.primaryControlHeight >= 42,`${viewport.name}: CTA principal menor a 42px.`);
    check(audit.phase === 'recommendation' && audit.decisionVisible,`${viewport.name}: recomendación o decisión no visible.`);
    check(audit.openEvents === 1,`${viewport.name}: industrial_demo_open no se emitió una vez.`);
    check(observed.consoleErrors.length === 0 && observed.pageErrors.length === 0 && observed.failedRequests.length === 0,`${viewport.name}: errores runtime/red ${JSON.stringify(observed)}.`);
    results.push({ viewport:viewport.name,...audit,performance,...observed });
    await context.close();
  }

  const interactionContext = await browser.newContext({ viewport:{ width:1280,height:900 },reducedMotion:'reduce',locale:'es-CL',hasTouch:true });
  const interactionPage = await interactionContext.newPage();
  const interactionObserved = observePage(interactionPage);
  await interactionPage.addInitScript(() => { window.dataLayer = []; });
  await interactionPage.goto(`${demoUrl}?view=events&scenario=pb03-pressure`,{ waitUntil:'networkidle' });
  check(await interactionPage.locator('#eventsView').isVisible(),'Deep link view=events no activa Eventos.');
  check((await interactionPage.locator('#scenarioSelect').inputValue()) === 'pb03-pressure','Deep link scenario=pb03-pressure no se aplica.');
  await interactionPage.locator('[data-return-operation]').first().click();
  check(await interactionPage.locator('#operationView').isVisible(),'Volver a Operación no funciona con touch.');

  const firstRun = await interactionPage.evaluate(() => window.__industrialDemo.setProgress(.67,{ running:false }).values);
  await interactionPage.evaluate(() => window.__industrialDemo.reset());
  const secondRun = await interactionPage.evaluate(() => { window.__industrialDemo.scenarioEngine.select('pb03-pressure',{ track:false,announce:false }); return window.__industrialDemo.setProgress(.67,{ running:false }).values; });
  check(JSON.stringify(firstRun) === JSON.stringify(secondRun),'La simulación no es reproducible.');

  await interactionPage.evaluate(() => window.__industrialDemo.scenarioEngine.select('cv02-condition',{ track:false,announce:false }));
  await interactionPage.evaluate(() => window.__industrialDemo.setProgress(.79,{ running:false }));
  await interactionPage.locator('[data-decision="approve"]').click();
  await interactionPage.evaluate(() => window.__industrialDemo.setProgress(.87,{ decision:'approve',running:false }));
  check((await interactionPage.locator('body').getAttribute('data-phase')) === 'action','Aprobar no conduce a acción operacional.');
  check(await interactionPage.locator('#actionConsole').isVisible(),'Revisión operacional autorizada no aparece.');
  check((await interactionPage.locator('#valueDecision').textContent()) === '1','La decisión no queda registrada.');

  await interactionPage.locator('[data-asset="ml01"]').click();
  check((await interactionPage.locator('#telemetryTitle').textContent()) === 'ML-01','La selección de activo no contextualiza las métricas.');
  await interactionPage.locator('#focusCv02').click();
  check((await interactionPage.locator('#telemetryTitle').textContent()) === 'CV-02','No se puede volver a CV-02.');
  await interactionPage.locator('[data-sensor="VB-02A"]').click();
  check(await interactionPage.locator('#sensorDetail').isVisible(),'El sensor no abre detalle con touch.');
  await interactionPage.locator('#sensorClose').click();

  await interactionPage.evaluate(() => window.__industrialDemo.reset());
  const resetAudit = await interactionPage.evaluate(() => ({ progress:window.__industrialDemo.simulationEngine.progress,phase:document.body.dataset.phase,timeline:document.querySelectorAll('#liveTimeline li').length,decision:document.querySelector('#valueDecision').textContent }));
  check(resetAudit.progress === 0 && resetAudit.phase === 'stable' && resetAudit.timeline === 1 && resetAudit.decision === '0',`Reset incoherente: ${JSON.stringify(resetAudit)}.`);
  check(interactionObserved.consoleErrors.length === 0 && interactionObserved.pageErrors.length === 0 && interactionObserved.failedRequests.length === 0,`Interacciones: errores runtime/red ${JSON.stringify(interactionObserved)}.`);
  await interactionContext.close();

  const presentationContext = await browser.newContext({ viewport:{ width:1920,height:1080 },reducedMotion:'no-preference',locale:'es-CL' });
  const presentationPage = await presentationContext.newPage();
  const presentationObserved = observePage(presentationPage);
  await presentationPage.goto(`${demoUrl}?mode=presentation`,{ waitUntil:'networkidle' });
  await presentationPage.waitForTimeout(1300);
  const presentationAudit = await presentationPage.evaluate(() => ({ presentation:document.body.classList.contains('is-presentation'),running:window.__industrialDemo.simulationEngine.running,automatic:window.__industrialDemo.simulationEngine.automatic,progress:window.__industrialDemo.simulationEngine.progress,events:window.dataLayer?.map((item) => item.event) || [] }));
  check(presentationAudit.presentation && presentationAudit.running && presentationAudit.automatic && presentationAudit.progress > 0,`Modo presentación no inicia automáticamente: ${JSON.stringify(presentationAudit)}.`);
  check(presentationObserved.consoleErrors.length === 0 && presentationObserved.pageErrors.length === 0 && presentationObserved.failedRequests.length === 0,`Presentación: errores runtime/red ${JSON.stringify(presentationObserved)}.`);
  await presentationContext.close();

  const reducedContext = await browser.newContext({ viewport:{ width:1024,height:768 },reducedMotion:'reduce',locale:'es-CL' });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.goto(demoUrl,{ waitUntil:'networkidle' });
  const reducedAudit = await reducedPage.evaluate(() => ({ reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,animation:getComputedStyle(document.querySelector('.intelligence-core > i')).animationDuration }));
  check(reducedAudit.reduced && Number.parseFloat(reducedAudit.animation) <= .001,`Reduced motion no reduce animaciones: ${JSON.stringify(reducedAudit)}.`);
  await reducedContext.close();

  const landingContext = await browser.newContext({ viewport:{ width:1440,height:960 },reducedMotion:'reduce',locale:'es-CL' });
  const landingPage = await landingContext.newPage();
  const landingObserved = observePage(landingPage);
  await landingPage.goto(`${baseUrl}/vitairos-industrial-ai/`,{ waitUntil:'networkidle' });
  await landingPage.waitForTimeout(1000);
  const landingAudit = await landingPage.evaluate(() => ({ overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,href:document.querySelector('.btn--demo')?.getAttribute('href'),text:document.querySelector('.btn--demo')?.textContent?.trim(),visible:Boolean(document.querySelector('.btn--demo')?.getClientRects().length),primaryVisible:Boolean(document.querySelector('.btn--primary')?.getClientRects().length) }));
  check(landingAudit.overflow <= 1 && landingAudit.href === './demo/' && landingAudit.text === 'Ver demo interactiva' && landingAudit.visible && landingAudit.primaryVisible,`CTA landing inválido: ${JSON.stringify(landingAudit)}.`);
  check(landingObserved.consoleErrors.length === 0 && landingObserved.pageErrors.length === 0 && landingObserved.failedRequests.length === 0,`Landing: errores runtime/red ${JSON.stringify(landingObserved)}.`);
  await Promise.all([landingPage.waitForURL('**/vitairos-industrial-ai/demo/'),landingPage.locator('.btn--demo').click()]);
  check(landingPage.url().endsWith('/vitairos-industrial-ai/demo/'),'El CTA de la landing no navega a la demo.');
  await landingContext.close();

  const attractContext = await browser.newContext({ viewport:{ width:1440,height:960 },reducedMotion:'reduce',locale:'es-CL' });
  const attractPage = await attractContext.newPage();
  await attractPage.goto(`${demoUrl}?attract=1`,{ waitUntil:'networkidle' });
  const attractAudit = await attractPage.evaluate(() => { const core=document.querySelector('.attract-core'); const logo=core?.querySelector('img'); return { visible:Boolean(core?.getClientRects().length),logoLoaded:Boolean(logo?.complete&&logo?.naturalWidth),placeholder:core?.textContent?.trim()==='V' }; });
  check(attractAudit.visible && attractAudit.logoLoaded && !attractAudit.placeholder,`Attract mode inválido: ${JSON.stringify(attractAudit)}.`);
  await attractContext.close();

  const shots = [];
  const shotContext = await browser.newContext({ viewport:{ width:1440,height:960 },reducedMotion:'reduce',locale:'es-CL',deviceScaleFactor:1 });
  const shotPage = await shotContext.newPage();
  shots.push(await screenshotState(shotPage,'01-mining-command-center.png',0));
  shots.push(await screenshotState(shotPage,'02-anomaly-detected.png',.70));
  shots.push(await screenshotState(shotPage,'03-industrial-intelligence.png',.77,{ scrollTo:'#intelligenceConsole' }));
  shots.push(await screenshotState(shotPage,'04-human-decision.png',.79,{ scrollTo:'#intelligenceConsole' }));
  shots.push(await screenshotState(shotPage,'05-action-active.png',.87,{ decision:'approve',scrollTo:'#actionConsole' }));
  shots.push(await screenshotState(shotPage,'06-condition-stabilized.png',.96,{ decision:'approve',scrollTo:'#outcomeConsole' }));
  await shotContext.close();

  const mobileContext = await browser.newContext({ viewport:{ width:390,height:844 },reducedMotion:'reduce',locale:'es-CL',deviceScaleFactor:1 });
  const mobilePage = await mobileContext.newPage();
  shots.push(await screenshotState(mobilePage,'07-mobile.png',.79,{ scrollTo:'#intelligenceConsole' }));
  await mobileContext.close();

  const presentationShotContext = await browser.newContext({ viewport:{ width:1920,height:1080 },reducedMotion:'reduce',locale:'es-CL',deviceScaleFactor:1 });
  const presentationShotPage = await presentationShotContext.newPage();
  shots.push(await screenshotState(presentationShotPage,'08-presentation.png',.77,{ url:`${demoUrl}?mode=presentation` }));
  await presentationShotContext.close();

  const attractShotContext = await browser.newContext({ viewport:{ width:1440,height:960 },reducedMotion:'reduce',locale:'es-CL',deviceScaleFactor:1 });
  const attractShotPage = await attractShotContext.newPage();
  shots.push(await screenshotState(attractShotPage,'09-attract-mode.png',null,{ url:`${demoUrl}?attract=1` }));
  await attractShotContext.close();

  const contactContext = await browser.newContext({ viewport:{ width:1900,height:1500 },reducedMotion:'reduce',deviceScaleFactor:1 });
  const contactPage = await contactContext.newPage();
  const images = await Promise.all(shots.map(async (shot) => ({ name:path.basename(shot),data:(await readFile(shot)).toString('base64') })));
  await contactPage.setContent(`<!doctype html><html><head><style>*{box-sizing:border-box}body{margin:0;padding:48px;background:#06130f;color:#f8f4eb;font:18px Arial}h1{margin:0 0 28px;font-size:34px}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:24px}.item{padding:14px;background:#0c2721;border:1px solid #28473f}.item img{width:100%;height:320px;display:block;object-fit:cover;object-position:top}.item b{display:block;padding:12px 4px 2px;color:#f1a37e;font-size:15px}</style></head><body><h1>VITAIROS Industrial Intelligence · Mining Command Center</h1><div class="grid">${images.map((image) => `<div class="item"><img src="data:image/png;base64,${image.data}"><b>${image.name}</b></div>`).join('')}</div></body></html>`,{ waitUntil:'load' });
  await contactPage.screenshot({ path:path.join(screenshotDir,'contact-sheet.png'),fullPage:true,animations:'disabled' });
  await contactContext.close();
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

console.log(JSON.stringify({ ok:failures.length===0,failures,results,screenshotDir },null,2));
if (failures.length) process.exitCode = 1;
