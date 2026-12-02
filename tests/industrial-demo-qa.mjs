import { mkdir, readFile, writeFile } from 'node:fs/promises';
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
const screenshotDir = path.join(repoRoot, 'artifacts', 'hito-6-2-dashboard-navigation');
const failures = [];
const results = [];
const commercialAudit = {};
const dashboardAudit = {};
let browser;

const check = (condition, message) => {
  if (!condition) failures.push(message);
};

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};

const server = http.createServer(async (request, response) => {
  try {
    let pathname = decodeURIComponent(new URL(request.url, baseUrl).pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const target = path.resolve(repoRoot, `.${pathname}`);
    if (!target.startsWith(repoRoot)) throw new Error('Ruta inválida');
    const body = await readFile(target);
    response.writeHead(200, { 'Content-Type': mime[path.extname(target).toLowerCase()] || 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain' });
    response.end('Not found');
  }
});

await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(port, '127.0.0.1', resolve);
});

const observe = (page) => {
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('requestfailed', (request) => failedRequests.push(`${request.method()} ${request.url()}`));
  return { consoleErrors, pageErrors, failedRequests };
};

const screenshotState = async (page, name, progress, options = {}) => {
  await page.goto(options.url || demoUrl, { waitUntil: 'networkidle' });
  if (progress !== null) {
    await page.evaluate(
      ({ value, decision, humanSimulated }) => window.__industrialDemo.setProgress(value, { decision, running: false, humanSimulated }),
      { value: progress, decision: options.decision, humanSimulated: options.humanSimulated }
    );
  }
  await page.evaluate(() => window.__industrialDemo.dashboardEngine.ready);
  if (options.view) await page.evaluate((view) => window.__industrialDemo.UI.setView(view), options.view);
  if (options.filters) {
    for (const [selector, value] of Object.entries(options.filters)) await page.selectOption(selector, value);
  }
  if (options.scrollTo) {
    await page.evaluate((selector) => {
      const node = document.querySelector(selector);
      if (node) window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY - (innerWidth <= 768 ? 12 : 80));
    }, options.scrollTo);
  }
  if (options.click) await page.locator(options.click).click();
  await page.waitForTimeout(150);
  const target = path.join(screenshotDir, name);
  await page.screenshot({ path: target, fullPage: Boolean(options.fullPage), animations: 'disabled' });
  return target;
};

try {
  const [html, script, readme, landing, css, logo, corporateHome, homepageScript, datasetText] = await Promise.all([
    readFile(path.join(repoRoot, 'vitairos-industrial-ai', 'demo', 'index.html'), 'utf8'),
    readFile(path.join(repoRoot, 'vitairos-industrial-ai', 'demo', 'demo.js'), 'utf8'),
    readFile(path.join(repoRoot, 'vitairos-industrial-ai', 'demo', 'README.md'), 'utf8'),
    readFile(path.join(repoRoot, 'vitairos-industrial-ai', 'index.html'), 'utf8'),
    readFile(path.join(repoRoot, 'vitairos-industrial-ai', 'demo', 'demo.css'), 'utf8'),
    readFile(path.join(repoRoot, 'vitairos-industrial-ai', 'demo', 'assets', 'vitairos-industrial-ai-mark.svg'), 'utf8'),
    readFile(path.join(repoRoot, 'index.html'), 'utf8'),
    readFile(path.join(repoRoot, 'assets', 'homepage.js'), 'utf8'),
    readFile(path.join(repoRoot, 'vitairos-industrial-ai', 'demo', 'data', 'operational-history.synthetic.v1.json'), 'utf8')
  ]);
  const dataset = JSON.parse(datasetText);
  const datasetSum = (key) => dataset.records.reduce((total, record) => total + Number(record[key] || 0), 0);

  check(/name="robots" content="noindex,follow"/.test(html), 'Falta noindex,follow.');
  check(/Cada reporte contiene información/.test(html) && /Convirtámosla en decisiones/.test(html), 'El hero comercial definitivo no está presente.');
  check(/24\/24/.test(html) && /208/.test(html) && /89,42 %/.test(html) && /38\/38/.test(html), 'Falta evidencia controlada del prototipo.');
  check(/documento.+extracción.+reglas.+excepción.+validación humana.+dato estructurado.+integración/is.test(html), 'Falta el flujo documental completo.');
  check(!/vibración|temperatura de rodamiento|corriente del motor|telemetría|mantenimiento predictivo/i.test(html), 'Persisten conceptos ajenos al MVP.');
  check(!/vitairos-isotipo\.webp|agro/i.test(html), 'La demo reutiliza identidad Agro.');
  check(/M8 49 23 17/.test(logo.replace(/\s/g, ' ')), 'El asset no contiene el símbolo industrial existente.');
  check(!/Math\.random/.test(script), 'La simulación usa valores aleatorios.');
  check(/duration: 26000/.test(script), 'La simulación no fue reducida a 26 segundos.');
  check(/industrial_demo_stage_navigate/.test(script) && /industrial_demo_conversion_view/.test(script), 'Faltan eventos semánticos del Hito 6.');
  check(/data-source-link/.test(html) && /highlightSource/.test(script), 'Falta relación interactiva entre fuente y campo.');
  check(/id="operationalIntelligence"/.test(html) && /dashboardEngine/.test(script), 'Falta la capa de inteligencia operacional.');
  check((html.match(/class="chart" id=/g) || []).length === 4, 'No existen los cuatro gráficos operacionales requeridos.');
  check((html.match(/class="kpi(?: kpi--primary)?"/g) || []).length === 9, 'No existen los nueve KPI requeridos.');
  check(!/data-document=/.test(html), 'Persisten documentos decorativos expuestos como controles sin acción.');
  check(dataset.records.length === 12, 'El dataset histórico no contiene 12 reportes.');
  check(datasetSum('drilled_meters') === 1537 && Math.abs(datasetSum('effective_hours') - 78.6) < 1e-9 && Math.abs(datasetSum('downtime_hours') - 17.4) < 1e-9 && datasetSum('drilling_count') === 229, 'El dataset no reproduce los agregados autorizados del Hito 5.');
  check(new Set(dataset.records.map((record) => record.report_id)).size === 12, 'El dataset histórico contiene identificadores duplicados.');
  check(dataset.records.every((record) => ['CONFIRMED', 'CORRECTED_PENDING_CONFIRMATION', 'EXTRACTED_PENDING_CONFIRMATION', 'PENDING_REVIEW'].includes(record.data_state)), 'El dataset contiene estados documentales no autorizados.');
  check(/Confirmar y corregir habilitan/.test(readme), 'README no documenta la consecuencia de la decisión.');
  check(/href="\.\/demo\/" data-analytics="industrial_demo_cta"/.test(landing), 'La landing perdió el CTA a la demo.');
  check(/prefers-reduced-motion/.test(css), 'Falta reduced motion.');
  check(!/<form\b/i.test(html), 'La demo incorpora un formulario no autorizado.');
  const mailtoTargets = [...html.matchAll(/href="(mailto:[^"]+)"/g)].map((match) => match[1]);
  check(mailtoTargets.length >= 5, 'Faltan oportunidades de conversión verificables.');
  check(mailtoTargets.every((target) => target.startsWith('mailto:contacto@vitairos.com')), 'Existe un CTA comercial fuera del canal corporativo verificado.');
  check(mailtoTargets.every((target) => {
    const url = new URL(target);
    return Boolean(url.searchParams.get('subject') && url.searchParams.get('body'));
  }), 'Existe un mailto sin asunto o mensaje predefinido.');
  check((html.match(/>Solicitar demostración técnica<\/a>/g) || []).length >= 3, 'El CTA principal no es inequívoco.');
  check((html.match(/>Explorar un piloto<\/a>/g) || []).length >= 1, 'El CTA secundario no está disponible en el cierre.');
  check((html.match(/data-copy-email/g) || []).length === 2 && (html.match(/>contacto@vitairos\.com<\/a>/g) || []).length === 2, 'Falta correo visible y copiable en hero o cierre.');
  check((html.match(/href="\/#diagnostico"/g) || []).length === 2, 'Falta acceso alternativo al formulario corporativo.');
  check(/<form[^>]+formsubmit\.co\/[a-f0-9]+[^>]+id="diagnosticForm"/i.test(corporateHome), 'El formulario corporativo real no está disponible.');
  check(/name="privacy_consent"[^>]+required/.test(corporateHome) && /name="_honey"/.test(corporateHome), 'El formulario corporativo no conserva consentimiento o honeypot.');
  check(/form\.addEventListener\('submit'/.test(homepageScript) && /data\.success/.test(homepageScript), 'El formulario corporativo no valida la respuesta real del proveedor.');
  check(!/calendly|wa\.me|whatsapp|hubspot/i.test(corporateHome + html), 'Apareció un canal comercial no autorizado.');
  Object.assign(commercialAudit, {
    primaryCta: 'Solicitar demostración técnica',
    secondaryCta: 'Explorar un piloto',
    mailtoCount: mailtoTargets.length,
    visibleEmailCount: (html.match(/>contacto@vitairos\.com<\/a>/g) || []).length,
    copyEmailControls: (html.match(/data-copy-email/g) || []).length,
    formFallbackLinks: (html.match(/href="\/#diagnostico"/g) || []).length,
    demoRobots: 'noindex,follow'
  });

  await mkdir(screenshotDir, { recursive: true });
  browser = await chromium.launch({ headless: true, executablePath: edgePath });
  const viewports = [
    { name: 'desktop-1920', width: 1920, height: 1080 },
    { name: 'desktop-1440', width: 1440, height: 960 },
    { name: 'tablet-1024', width: 1024, height: 768 },
    { name: 'tablet-768', width: 768, height: 1024 },
    { name: 'mobile-390', width: 390, height: 844 },
    { name: 'mobile-320', width: 320, height: 720 }
  ];

  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      reducedMotion: 'reduce',
      locale: 'es-CL',
      hasTouch: viewport.width <= 1024
    });
    const page = await context.newPage();
    await page.addInitScript(() => { window.dataLayer = []; });
    const observed = observe(page);
    const response = await page.goto(demoUrl, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.__industrialDemo.dashboardEngine.ready);
    const performance = await page.evaluate(() => ({
      domNodes: document.querySelectorAll('*').length,
      resources: performance.getEntriesByType('resource').length,
      encodedBytes: performance.getEntriesByType('resource').reduce((sum, item) => sum + (item.encodedBodySize || 0), 0),
      loadDuration: Math.round(performance.getEntriesByType('navigation')[0]?.duration || 0)
    }));
    await page.evaluate(() => window.__industrialDemo.setProgress(.68, { running: false }));
    const audit = await page.evaluate(() => ({
      title: document.title,
      robots: document.querySelector('meta[name="robots"]')?.content,
      visibleH1: [...document.querySelectorAll('h1')].filter((node) => node.getClientRects().length).length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      brokenImages: [...document.images].filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.src),
      unnamedControls: [...document.querySelectorAll('a,button,select')].filter((node) => node.getClientRects().length && !(node.getAttribute('aria-label') || node.textContent || '').trim()).length,
      primaryHeight: document.querySelector('.hero-actions .button--primary').getBoundingClientRect().height,
      primaryText: document.querySelector('.hero-actions .button--primary')?.textContent?.trim(),
      primaryHref: document.querySelector('.hero-actions .button--primary')?.getAttribute('href'),
      secondaryText: document.querySelector('.hero-actions .button--outline')?.textContent?.trim(),
      visibleEmail: Boolean(document.querySelector('.hero-copy .contact-utility a[href^="mailto:"]')?.getClientRects().length),
      copyControl: Boolean(document.querySelector('.hero-copy [data-copy-email]')?.getClientRects().length),
      phase: document.body.dataset.phase,
      reviewVisible: Boolean(document.querySelector('#exceptionReview').getClientRects().length),
      openEvents: window.dataLayer.filter((item) => item.event === 'industrial_demo_open').length,
      logoSrc: document.querySelector('.brand img')?.getAttribute('src'),
      dashboardCharts: document.querySelectorAll('.chart svg').length,
      dashboardKpis: document.querySelectorAll('.kpi strong[data-value]').length,
      dashboardRows: document.querySelectorAll('#dashboardRows tr').length,
      deceptiveDocumentControls: document.querySelectorAll('[data-document]').length,
      invalidAnchors: [...document.querySelectorAll('a')].filter((anchor) => {
        const href = anchor.getAttribute('href');
        if (!href || href === '#') return true;
        return href.startsWith('#') && !document.querySelector(href);
      }).map((anchor) => anchor.textContent.trim())
    }));
    check(response?.status() === 200, `${viewport.name}: HTTP ${response?.status()}.`);
    check(audit.title === 'Inteligencia documental para minería | VITAIROS Industrial AI', `${viewport.name}: title incorrecto.`);
    check(audit.robots === 'noindex,follow', `${viewport.name}: robots incorrecto.`);
    check(audit.visibleH1 === 1, `${viewport.name}: H1 visibles ${audit.visibleH1}.`);
    check(audit.overflow <= 1, `${viewport.name}: overflow ${audit.overflow}px.`);
    check(audit.brokenImages.length === 0, `${viewport.name}: imágenes rotas.`);
    check(audit.unnamedControls === 0, `${viewport.name}: controles sin nombre.`);
    check(audit.primaryHeight >= 42, `${viewport.name}: CTA principal menor a 42px.`);
    check(audit.primaryText === 'Solicitar demostración técnica' && audit.primaryHref?.startsWith('mailto:contacto@vitairos.com'), `${viewport.name}: CTA principal inválido.`);
    check(audit.secondaryText === 'Explorar la tecnología', `${viewport.name}: CTA de exploración inválido.`);
    check(audit.visibleEmail && audit.copyControl, `${viewport.name}: alternativa de correo no visible.`);
    check(audit.phase === 'human' && audit.reviewVisible, `${viewport.name}: revisión humana no visible.`);
    check(audit.openEvents === 1, `${viewport.name}: evento open inválido.`);
    check(audit.logoSrc?.includes('vitairos-industrial-ai-mark.svg'), `${viewport.name}: logo industrial incorrecto.`);
    check(audit.dashboardCharts === 4 && audit.dashboardKpis === 9 && audit.dashboardRows === 12, `${viewport.name}: dashboard incompleto ${JSON.stringify(audit)}.`);
    check(audit.deceptiveDocumentControls === 0 && audit.invalidAnchors.length === 0, `${viewport.name}: existen controles decorativos o enlaces sin destino ${JSON.stringify(audit.invalidAnchors)}.`);
    check(observed.consoleErrors.length === 0 && observed.pageErrors.length === 0 && observed.failedRequests.length === 0, `${viewport.name}: errores ${JSON.stringify(observed)}.`);
    results.push({ viewport: viewport.name, ...audit, performance, ...observed });
    await context.close();
  }

  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', locale: 'es-CL', hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  await page.addInitScript(() => { window.dataLayer = []; });
  const observed = observe(page);
  await page.goto(`${demoUrl}?view=exceptions&scenario=inspection-record`, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.__industrialDemo.dashboardEngine.ready);
  check(await page.locator('#exceptionsView').isVisible(), 'Deep link exceptions no funciona.');
  check(await page.locator('#scenarioSelect').inputValue() === 'inspection-record', 'Deep link de escenario no funciona.');
  await page.locator('[data-return-flow]').first().click();
  check(await page.locator('#flowView').isVisible(), 'Volver al flujo no funciona.');
  const returnDestination = await page.locator('#technologyExperience').evaluate((node) => ({ top: node.getBoundingClientRect().top, active: document.activeElement === node }));
  check(Math.abs(returnDestination.top - 86) <= 3 && returnDestination.active, `Volver al flujo no retorna a la experiencia: ${JSON.stringify(returnDestination)}.`);
  await page.locator('[data-copy-email]').first().click();
  check((await page.evaluate(() => navigator.clipboard.readText())) === 'contacto@vitairos.com', 'Copiar correo no escribe la dirección corporativa.');
  check((await page.locator('[data-copy-email]').first().textContent()).trim() === 'Correo copiado', 'Copiar correo no confirma el resultado real.');
  check((await page.locator('.hero-copy a[data-track="industrial_demo_form_fallback_click"]').getAttribute('href')) === '/#diagnostico', 'El fallback del hero no conduce al formulario corporativo.');

  const first = await page.evaluate(() => window.__industrialDemo.setProgress(.52, { running: false }).state);
  await page.evaluate(() => window.__industrialDemo.reset());
  await page.evaluate(() => window.__industrialDemo.scenarioEngine.select('inspection-record', { track: false, announce: false }));
  const second = await page.evaluate(() => window.__industrialDemo.setProgress(.52, { running: false }).state);
  check(JSON.stringify(first) === JSON.stringify(second), 'La simulación no es reproducible.');

  await page.evaluate(() => window.__industrialDemo.scenarioEngine.select('shift-report', { track: false, announce: false }));
  await page.evaluate(() => window.__industrialDemo.setProgress(.52, { running: false }));
  await page.locator('[data-source-link="equipo"]').click();
  check(await page.locator('[data-source-key="equipo"]').evaluate((node) => node.classList.contains('is-source-active')), 'La relación campo-fuente no se visualiza.');

  await page.evaluate(() => window.__industrialDemo.setProgress(.68, { running: false }));
  await page.locator('[data-review="defer"]').click();
  check(!(await page.locator('#integrationPanel').isVisible()), 'Dejar pendiente habilita indebidamente la integración.');
  check((await page.locator('#reviewOutcome').textContent()).includes('permanece en revisión'), 'La consecuencia de dejar pendiente no es visible.');
  check((await page.locator('#valueOutput').textContent()) === '—', 'Dejar pendiente prepara una salida.');

  await page.locator('[data-review="correct"]').click();
  await page.evaluate(() => window.__industrialDemo.setProgress(.80, { decision: 'correct', running: false }));
  check(await page.locator('#integrationPanel').isVisible(), 'La corrección no habilita integración.');
  check(await page.locator('#momentCta').isVisible(), 'Falta CTA contextual tras validar.');
  check((await page.locator('#momentCta .button').textContent()).trim() === 'Ver cómo se utiliza esta información', 'El CTA de transición al dashboard no usa el texto aprobado.');
  check((await page.locator('#structuredOutput').textContent()).includes('REPORTE-024'), 'La salida no contiene el documento.');
  check((await page.locator('#structuredOutput').textContent()).includes('"version": 2'), 'La corrección no crea una nueva versión trazable.');

  await page.locator('#viewOperationalIntelligence').click();
  const dashboardDestination = await page.locator('#operationalIntelligence').evaluate((node) => ({ top: node.getBoundingClientRect().top, active: document.activeElement === node, hash: location.hash }));
  check(Math.abs(dashboardDestination.top - 86) <= 3 && dashboardDestination.active && dashboardDestination.hash === '#operationalIntelligence', `El CTA no llega al dashboard: ${JSON.stringify(dashboardDestination)}.`);

  const baselineDashboard = await page.evaluate(() => ({
    reports: Number(document.querySelector('#kpiReports').dataset.value),
    meters: Number(document.querySelector('#kpiMeters').dataset.value),
    effective: Number(document.querySelector('#kpiEffective').dataset.value),
    downtime: Number(document.querySelector('#kpiDowntime').dataset.value),
    drillings: Number(document.querySelector('#kpiDrillings').dataset.value),
    efficiency: Number(document.querySelector('#kpiEfficiency').dataset.value),
    stopRate: Number(document.querySelector('#kpiStopRate').dataset.value),
    rows: document.querySelectorAll('#dashboardRows tr').length,
    charts: document.querySelectorAll('.chart svg').length
  }));
  check(JSON.stringify(baselineDashboard) === JSON.stringify({ reports: 12, meters: 1537, effective: 78.6, downtime: 17.4, drillings: 229, efficiency: 19.55, stopRate: 18.13, rows: 12, charts: 4 }), `Agregados base incorrectos: ${JSON.stringify(baselineDashboard)}.`);
  Object.assign(dashboardAudit, { baseline: baselineDashboard, datasetVersion: dataset.dataset_version });

  await page.selectOption('#filterEquipment', 'PERF-07');
  const equipmentFilter = await page.evaluate(() => ({ reports: Number(document.querySelector('#kpiReports').dataset.value), meters: Number(document.querySelector('#kpiMeters').dataset.value), rows: document.querySelectorAll('#dashboardRows tr').length, equipmentLabels: document.querySelector('#equipmentChart').textContent }));
  check(equipmentFilter.reports === 4 && equipmentFilter.meters === 513 && equipmentFilter.rows === 4 && equipmentFilter.equipmentLabels.includes('PERF-07'), `Filtro de equipo no es reactivo: ${JSON.stringify(equipmentFilter)}.`);
  dashboardAudit.equipmentPERF07 = equipmentFilter;

  await page.selectOption('#filterShift', 'DIA');
  const combinedFilter = await page.evaluate(() => ({ reports: Number(document.querySelector('#kpiReports').dataset.value), rows: document.querySelectorAll('#dashboardRows tr').length }));
  check(combinedFilter.reports === 2 && combinedFilter.rows === 2, `Filtros combinados equipo/turno incorrectos: ${JSON.stringify(combinedFilter)}.`);

  await page.locator('#resetDashboardFilters').click();
  check(await page.locator('#kpiReports').getAttribute('data-value') === '12', 'Restablecer filtros no recupera los 12 reportes.');
  await page.selectOption('#filterState', 'CONFIRMED');
  check(await page.locator('#kpiReports').getAttribute('data-value') === '3', 'Filtro de estado no actualiza los KPI.');
  await page.locator('#resetDashboardFilters').click();
  await page.fill('#filterDateFrom', '2026-11-15');
  await page.selectOption('#filterEquipment', 'PERF-07');
  check(await page.locator('#dashboardEmpty').isVisible(), 'La combinación sin datos no muestra el estado vacío.');
  await page.locator('#resetDashboardFilters').click();

  await page.locator('#filterEquipment').focus();
  await page.keyboard.press('Tab');
  check(await page.evaluate(() => document.activeElement?.id === 'filterShift'), 'El orden de teclado entre filtros no es consistente.');

  await page.locator('[data-view="history"]').click();
  check(await page.locator('#historyView').isVisible(), 'La navegación a trazabilidad no muestra la vista real.');
  await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(100);
  const historyReturn = await page.evaluate(() => ({ flow: !document.querySelector('#flowView').hidden, hash: location.hash, top: document.querySelector('#operationalIntelligence').getBoundingClientRect().top }));
  check(historyReturn.flow && historyReturn.hash === '#operationalIntelligence' && Math.abs(historyReturn.top - 86) <= 3, `El historial del navegador no restaura el dashboard: ${JSON.stringify(historyReturn)}.`);

  await page.evaluate(() => window.__industrialDemo.goToStage(6));
  check(await page.locator('#commercialClose').isVisible(), 'El cierre comercial integrado no aparece.');
  check((await page.locator('#commercialClose a.button--primary').getAttribute('href')).startsWith('mailto:contacto@vitairos.com'), 'El CTA final no usa el canal corporativo.');
  check((await page.locator('#commercialClose a.button--primary').textContent()).trim() === 'Solicitar demostración técnica', 'El CTA final principal no es inequívoco.');
  check((await page.locator('#commercialClose .button--outline').textContent()).trim() === 'Explorar un piloto', 'El CTA final secundario no es consistente.');
  check((await page.locator('#commercialTitle').textContent()).trim() === 'Ahora imagina esta visibilidad sobre los reportes de tu operación.', 'El cierre comercial no usa el título aprobado.');
  check((await page.locator('#commercialClose a[data-track="industrial_demo_form_fallback_click"]').getAttribute('href')) === '/#diagnostico', 'El fallback final no conduce al formulario corporativo.');
  const interactionEvents = await page.evaluate(() => window.dataLayer.map((item) => item.event));
  check(interactionEvents.includes('industrial_demo_decision') && interactionEvents.includes('industrial_demo_complete') && interactionEvents.includes('industrial_demo_conversion_view') && interactionEvents.includes('industrial_demo_contact_copy'), 'Faltan eventos del embudo en la interacción.');

  await page.evaluate(() => window.__industrialDemo.reset());
  const reset = await page.evaluate(() => ({
    progress: window.__industrialDemo.simulationEngine.progress,
    phase: document.body.dataset.phase,
    fields: document.querySelector('#valueFields').textContent,
    decision: document.querySelector('#valueDecision').textContent,
    finalHidden: document.querySelector('#commercialClose').hidden
  }));
  check(reset.progress === 0 && reset.phase === 'ready' && reset.fields === '0' && reset.decision === '0' && reset.finalHidden, `Reset incoherente: ${JSON.stringify(reset)}.`);
  check(observed.consoleErrors.length === 0 && observed.pageErrors.length === 0 && observed.failedRequests.length === 0, `Interacciones: ${JSON.stringify(observed)}.`);
  await context.close();

  const presentationContext = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'no-preference', locale: 'es-CL' });
  const presentationPage = await presentationContext.newPage();
  const presentationObserved = observe(presentationPage);
  await presentationPage.goto(`${demoUrl}?mode=presentation`, { waitUntil: 'networkidle' });
  await presentationPage.waitForTimeout(1300);
  const presentation = await presentationPage.evaluate(() => ({
    className: document.body.classList.contains('is-presentation'),
    running: window.__industrialDemo.simulationEngine.running,
    automatic: window.__industrialDemo.simulationEngine.automatic,
    progress: window.__industrialDemo.simulationEngine.progress
  }));
  check(presentation.className && presentation.running && presentation.automatic && presentation.progress > 0, `Presentación inválida: ${JSON.stringify(presentation)}.`);
  check(presentationObserved.consoleErrors.length === 0 && presentationObserved.pageErrors.length === 0 && presentationObserved.failedRequests.length === 0, 'Errores en presentación.');
  await presentationContext.close();

  const reducedContext = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: 'reduce' });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.goto(demoUrl, { waitUntil: 'networkidle' });
  const reduced = await reducedPage.evaluate(() => ({
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    duration: getComputedStyle(document.querySelector('.engine-orbit')).animationDuration
  }));
  check(reduced.reduced && Number.parseFloat(reduced.duration) <= .001, `Reduced motion inválido: ${JSON.stringify(reduced)}.`);
  await reducedContext.close();

  const landingContext = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
  const landingPage = await landingContext.newPage();
  const landingObserved = observe(landingPage);
  await landingPage.goto(`${baseUrl}/vitairos-industrial-ai/`, { waitUntil: 'networkidle' });
  await landingPage.waitForTimeout(900);
  const landingAudit = await landingPage.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    href: document.querySelector('.btn--demo')?.getAttribute('href'),
    text: document.querySelector('.btn--demo')?.textContent?.trim(),
    demoVisible: Boolean(document.querySelector('.btn--demo')?.getClientRects().length),
    primaryVisible: Boolean(document.querySelector('.btn--primary')?.getClientRects().length),
    robots: document.querySelector('meta[name="robots"]')?.content,
    canonical: document.querySelector('link[rel="canonical"]')?.href
  }));
  check(landingAudit.overflow <= 1 && landingAudit.href === './demo/' && landingAudit.text === 'Ver demo interactiva' && landingAudit.demoVisible && landingAudit.primaryVisible, `CTA landing inválido: ${JSON.stringify(landingAudit)}.`);
  check(landingAudit.robots?.startsWith('index,follow') && landingAudit.canonical === 'https://www.vitairos.com/vitairos-industrial-ai/', `SEO de landing inválido: ${JSON.stringify(landingAudit)}.`);
  await landingPage.goto(`${baseUrl}/#diagnostico`, { waitUntil: 'networkidle' });
  const formAudit = await landingPage.evaluate(() => {
    const form = document.querySelector('#diagnosticForm');
    return {
      action: form?.action,
      method: form?.method,
      steps: form?.querySelectorAll('.diagnostic-step').length,
      privacyRequired: document.querySelector('#privacyConsent')?.required,
      honeypot: Boolean(form?.querySelector('input[name="_honey"]')),
      statusRegion: document.querySelector('#diagnosticFormStatus')?.getAttribute('role'),
      rootRobots: document.querySelector('meta[name="robots"]')?.content
    };
  });
  check(formAudit.action?.startsWith('https://formsubmit.co/') && formAudit.method === 'post' && formAudit.steps === 4 && formAudit.privacyRequired && formAudit.honeypot && formAudit.statusRegion === 'status', `Formulario corporativo inválido: ${JSON.stringify(formAudit)}.`);
  check(formAudit.rootRobots === 'index, follow', `SEO corporativo inválido: ${JSON.stringify(formAudit)}.`);
  Object.assign(commercialAudit, {
    industrialLandingRobots: landingAudit.robots,
    industrialLandingCanonical: landingAudit.canonical,
    corporateForm: formAudit
  });
  check(landingObserved.consoleErrors.length === 0 && landingObserved.pageErrors.length === 0 && landingObserved.failedRequests.length === 0, 'Landing con errores.');
  await landingContext.close();

  const attractContext = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
  const attractPage = await attractContext.newPage();
  await attractPage.goto(`${demoUrl}?attract=1`, { waitUntil: 'networkidle' });
  const attract = await attractPage.evaluate(() => ({
    visible: Boolean(document.querySelector('#attractMode').getClientRects().length),
    logo: document.querySelector('.attract-core img')?.getAttribute('src'),
    loaded: Boolean(document.querySelector('.attract-core img')?.naturalWidth)
  }));
  check(attract.visible && attract.loaded && attract.logo.includes('vitairos-industrial-ai-mark.svg'), `Attract inválido: ${JSON.stringify(attract)}.`);
  await attractContext.close();

  const shots = [];
  const shotContext = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  const shotPage = await shotContext.newPage();
  shots.push(await screenshotState(shotPage, '01-hero-contacto-directo.png', 0));
  shots.push(await screenshotState(shotPage, '02-extraccion-fuente-dato.png', .34, { scrollTo: '.workspace', click: '[data-source-link="equipo"]' }));
  shots.push(await screenshotState(shotPage, '03-reglas-configurables.png', .55, { scrollTo: '#ruleStory' }));
  shots.push(await screenshotState(shotPage, '04-excepcion-humana.png', .68, { scrollTo: '#exceptionReview' }));
  shots.push(await screenshotState(shotPage, '05-validacion-y-ver-indicadores.png', .74, { decision: 'confirm', scrollTo: '#momentCta' }));
  shots.push(await screenshotState(shotPage, '06-trazabilidad-y-salida.png', .82, { decision: 'correct', scrollTo: '#integrationPanel' }));
  shots.push(await screenshotState(shotPage, '07-dashboard-operacional.png', .82, { decision: 'confirm', scrollTo: '#operationalIntelligence .kpi-grid' }));
  shots.push(await screenshotState(shotPage, '08-dashboard-filtrado-perf-07.png', .82, { decision: 'confirm', filters: { '#filterEquipment': 'PERF-07' }, scrollTo: '#operationalIntelligence .kpi-grid' }));
  shots.push(await screenshotState(shotPage, '09-cierre-contacto-sin-friccion.png', 1, { decision: 'confirm', scrollTo: '#commercialClose' }));
  await shotContext.close();

  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  const mobilePage = await mobileContext.newPage();
  shots.push(await screenshotState(mobilePage, '10-mobile-hero-contacto.png', 0));
  shots.push(await screenshotState(mobilePage, '11-mobile-decision.png', .68, { scrollTo: '#exceptionReview' }));
  shots.push(await screenshotState(mobilePage, '12-mobile-dashboard.png', .82, { decision: 'confirm', scrollTo: '#operationalIntelligence .kpi-grid' }));
  shots.push(await screenshotState(mobilePage, '13-mobile-cierre-contacto.png', 1, { decision: 'confirm', scrollTo: '#commercialClose' }));
  await mobileContext.close();

  const presentationShotContext = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  const presentationShotPage = await presentationShotContext.newPage();
  shots.push(await screenshotState(presentationShotPage, '14-presentation-dashboard.png', .82, { decision: 'confirm', url: `${demoUrl}?mode=presentation`, scrollTo: '#operationalIntelligence' }));
  await presentationShotContext.close();

  const contactContext = await browser.newContext({ viewport: { width: 1900, height: 1800 }, reducedMotion: 'reduce' });
  const contactPage = await contactContext.newPage();
  const images = await Promise.all(shots.map(async (shot) => ({ name: path.basename(shot), data: (await readFile(shot)).toString('base64') })));
  await contactPage.setContent(`<!doctype html><html><head><style>*{box-sizing:border-box}body{margin:0;padding:48px;background:#081d16;color:#fbf7f1;font:18px Arial}h1{margin:0 0 28px;font-size:34px}.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:24px}.item{padding:14px;background:#112f27;border:1px solid #36564c}.item img{width:100%;height:340px;display:block;object-fit:cover;object-position:top}.item b{display:block;padding:12px 4px 2px;color:#f0a27c;font-size:15px}</style></head><body><h1>VITAIROS Industrial AI · Hito 6.2 Dashboard y navegación</h1><div class="grid">${images.map((image) => `<div class="item"><img src="data:image/png;base64,${image.data}"><b>${image.name}</b></div>`).join('')}</div></body></html>`, { waitUntil: 'load' });
  await contactPage.screenshot({ path: path.join(screenshotDir, 'contact-sheet.png'), fullPage: true, animations: 'disabled' });
  await contactContext.close();
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

const report = { ok: failures.length === 0, generatedAt: new Date().toISOString(), failures, commercialAudit, dashboardAudit, results, screenshotDir };
await writeFile(path.join(screenshotDir, 'qa-results.json'), `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
