(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const lerp = (from, to, amount) => from + (to - from) * clamp(amount);
  const segment = (progress, from, to) => clamp((progress - from) / (to - from));
  const smooth = (value) => value * value * (3 - 2 * value);
  const params = new URLSearchParams(window.location.search);
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const demoData = Object.freeze({
    assets: {
      cr01: { label: 'Chancador CR-01', short: 'CR-01', summary: 'Chancador operando dentro del comportamiento demostrado.', vibration: 2.7, temperature: 61.2, current: 53.4, speed: 3.1, load: 68, inspection: 28 },
      cv01: { label: 'Correa transportadora CV-01', short: 'CV-01', summary: 'Transporte primario estable y en servicio.', vibration: 2.4, temperature: 56.8, current: 46.7, speed: 3.5, load: 61, inspection: 31 },
      cv02: { label: 'Correa transportadora CV-02', short: 'CV-02', summary: 'Sistema motriz dentro de su comportamiento habitual.', vibration: 2.2, temperature: 58, current: 48, speed: 3.6, load: 62, inspection: 36 },
      ml01: { label: 'Molino ML-01', short: 'ML-01', summary: 'Molienda en régimen operacional simulado.', vibration: 3.1, temperature: 65.2, current: 58.5, speed: 2.8, load: 74, inspection: 19 },
      pb03: { label: 'Bomba PB-03', short: 'PB-03', summary: 'Bombeo estable en la ventana demostrativa.', vibration: 2.0, temperature: 54.6, current: 43.2, speed: 2.9, load: 57, inspection: 24 }
    },
    scenarios: {
      'cv02-condition': { asset: 'cv02', title: 'Condición anómala en CV-02', recommendation: 'Revisar condición del sistema motriz de CV-02.', event: 'Cambio de condición en CV-02', process: 'Carga elevada · continuidad activa', operation: 'En servicio · inspección hace 40 h' },
      'pb03-pressure': { asset: 'pb03', title: 'Pérdida de presión en PB-03', recommendation: 'Revisar condición operacional de PB-03.', event: 'Presión fuera del comportamiento esperado', process: 'Bombeo con presión descendente', operation: 'En servicio · turno A' },
      'ml01-energy': { asset: 'ml01', title: 'Energía fuera de patrón en ML-01', recommendation: 'Revisar el comportamiento energético de ML-01.', event: 'Consumo fuera del patrón demostrado', process: 'Carga estable · consumo creciente', operation: 'En servicio · contexto pendiente' },
      'inspection-gap': { asset: 'cv02', title: 'Registro de inspección incompleto', recommendation: 'Completar el registro de inspección de CV-02.', event: 'Antecedente de inspección pendiente', process: 'Continuidad activa · sin cambio crítico', operation: 'Registro incompleto · revisión humana' }
    },
    timeline: [
      { at: 0, time: '08:00', title: 'Datos actualizados', detail: '7 variables conectadas en CV-02' },
      { at: .18, time: '09:30', title: 'Carga operacional aumentó', detail: 'Cambio gradual dentro de la jornada' },
      { at: .46, time: '11:00', title: 'Tendencia de vibración observada', detail: 'Señal en aumento gradual' },
      { at: .71, time: '12:01', title: 'Evento creado', detail: 'Cambio marcado para revisión' },
      { at: .79, time: '12:04', title: 'Recomendación Industrial Intelligence', detail: 'Activo + Proceso + Operación' },
      { at: .83, time: '12:06', title: 'Decisión aprobada', detail: 'Revisión confirmada por una persona', decision: true },
      { at: .85, time: '12:07', title: 'Revisión autorizada', detail: 'Acción operacional registrada', decision: true },
      { at: .92, time: '12:20', title: 'Condición estabilizada', detail: 'Respuesta demostrativa observada', decision: true },
      { at: 1, time: '12:35', title: 'Seguimiento activo', detail: 'Trazabilidad del flujo disponible', decision: true }
    ]
  });

  const track = (event, detail = {}) => {
    const payload = { event, ...detail };
    if (Array.isArray(window.dataLayer)) window.dataLayer.push(payload);
    window.dispatchEvent(new CustomEvent('vitairos:analytics', { detail: payload }));
  };

  const toast = (message) => {
    const node = $('demoToast');
    node.textContent = message;
    node.hidden = false;
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => { node.hidden = true; }, 2600);
  };

  const scenarioEngine = {
    current: demoData.scenarios[params.get('scenario')] ? params.get('scenario') : 'cv02-condition',
    get data() { return demoData.scenarios[this.current]; },
    select(key, options = {}) {
      if (!demoData.scenarios[key]) return;
      this.current = key;
      UI.selectedAsset = this.data.asset;
      $('scenarioSelect').value = key;
      simulationEngine.reset({ keepScenario: true, announce: false });
      UI.updateUrl();
      UI.render();
      if (options.track !== false) track('industrial_demo_scenario', { scenario: key });
      if (options.announce !== false) toast(`Escenario activo: ${this.data.title}`);
    }
  };

  const cv02ValuesAt = (progress, decision = false) => {
    const p = clamp(progress);
    const loadRise = smooth(segment(p, .18, .34));
    const loadRecovery = decision ? smooth(segment(p, .85, 1)) : 0;
    const currentRise = smooth(segment(p, .28, .58));
    const vibrationRise = smooth(segment(p, .4, .68));
    const temperatureRise = smooth(segment(p, .5, .72));
    const recovery = decision ? smooth(segment(p, .85, 1)) : 0;
    return {
      vibration: lerp(2.2, 5.9, vibrationRise) - 2.7 * recovery,
      temperature: lerp(58, 74.6, temperatureRise) - 12.1 * recovery,
      current: lerp(48, 61.8, currentRise) - 10.2 * recovery,
      speed: lerp(3.6, 3.45, loadRise) + .12 * recovery,
      load: lerp(62, 84, loadRise) - 13 * loadRecovery,
      inspection: 36 + 4 * p
    };
  };

  const scenarioValuesAt = (progress, decision = false) => {
    const base = { ...demoData.assets[scenarioEngine.data.asset] };
    if (scenarioEngine.current === 'cv02-condition' || scenarioEngine.current === 'inspection-gap') return cv02ValuesAt(progress, decision);
    const p = clamp(progress);
    const change = smooth(segment(p, .35, .72));
    const recovery = decision ? smooth(segment(p, .85, 1)) : 0;
    if (scenarioEngine.current === 'pb03-pressure') return { ...base, vibration: base.vibration + .5 * change - .35 * recovery, temperature: base.temperature + 5 * change - 3.5 * recovery, current: base.current + 6 * change - 4 * recovery, speed: base.speed - .35 * change + .28 * recovery, load: base.load + 9 * change - 6 * recovery, inspection: base.inspection + 4 * p };
    return { ...base, vibration: base.vibration + .7 * change - .5 * recovery, temperature: base.temperature + 7 * change - 5 * recovery, current: base.current + 10 * change - 7 * recovery, speed: base.speed, load: base.load + 5 * change - 4 * recovery, inspection: base.inspection + 4 * p };
  };

  const phaseAt = (progress, decision) => {
    if (progress < .18) return 'stable';
    if (progress < .46) return 'load';
    if (progress < .68) return 'observed';
    if (progress < .71) return 'detected';
    if (progress < .75) return 'event';
    if (progress < .79) return 'interpreting';
    if (!decision) return 'recommendation';
    if (progress < .92) return 'action';
    if (progress < 1) return 'stabilized';
    return 'complete';
  };

  const simulationEngine = {
    progress: 0,
    speed: 1,
    running: false,
    paused: false,
    automatic: false,
    decision: null,
    humanSimulated: false,
    lastFrame: 0,
    frame: 0,
    duration: 78000,
    start({ automatic = false, fromStart = false } = {}) {
      if (fromStart || this.progress >= 1) this.reset({ keepScenario: true, announce: false });
      this.automatic = automatic;
      this.running = true;
      this.paused = false;
      this.lastFrame = performance.now();
      document.body.classList.remove('is-paused');
      $('commercialClose').hidden = true;
      track(automatic ? 'industrial_demo_auto_start' : 'industrial_demo_simulation_start', { scenario: scenarioEngine.current, speed: this.speed });
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame((time) => this.tick(time));
      UI.render();
    },
    tick(time) {
      if (!this.running) return;
      const delta = Math.min(120, time - this.lastFrame);
      this.lastFrame = time;
      if (!this.paused) {
        this.progress = clamp(this.progress + (delta * this.speed) / this.duration);
        if (this.automatic && !this.decision && this.progress >= .83) {
          this.decision = 'approve';
          this.humanSimulated = true;
          track('industrial_demo_decision', { decision: 'approve', mode: 'automatic', scenario: scenarioEngine.current });
        }
        if (!this.automatic && !this.decision && this.progress >= .79) {
          this.progress = .79;
          this.paused = true;
          document.body.classList.add('is-paused');
        }
        UI.render();
        if (this.progress >= 1) { this.complete(); return; }
      }
      this.frame = requestAnimationFrame((next) => this.tick(next));
    },
    pause() {
      if (!this.running) return;
      this.paused = !this.paused;
      document.body.classList.toggle('is-paused', this.paused);
      this.lastFrame = performance.now();
      UI.renderControls();
    },
    setSpeed(value) {
      this.speed = [1,2,4].includes(Number(value)) ? Number(value) : 1;
      this.lastFrame = performance.now();
      UI.renderControls();
    },
    decide(decision) {
      if (!['approve','adjust','discard'].includes(decision)) return;
      this.decision = decision;
      this.humanSimulated = false;
      this.progress = Math.max(this.progress, .83);
      this.paused = false;
      this.running = true;
      this.lastFrame = performance.now();
      document.body.classList.remove('is-paused');
      const copy = { approve: 'Revisión operacional autorizada.', adjust: 'La revisión fue ajustada y registrada.', discard: 'El evento fue descartado con trazabilidad.' };
      toast(copy[decision]);
      track('industrial_demo_decision', { decision, mode: 'human', scenario: scenarioEngine.current });
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame((time) => this.tick(time));
      UI.render();
    },
    setProgress(progress, options = {}) {
      this.progress = clamp(Number(progress) || 0);
      if (Object.prototype.hasOwnProperty.call(options,'decision')) this.decision = options.decision || null;
      if (Object.prototype.hasOwnProperty.call(options,'automatic')) this.automatic = Boolean(options.automatic);
      if (Object.prototype.hasOwnProperty.call(options,'running')) this.running = Boolean(options.running);
      this.humanSimulated = Boolean(options.humanSimulated);
      this.paused = false;
      cancelAnimationFrame(this.frame);
      UI.render();
      return { progress: this.progress, values: scenarioValuesAt(this.progress, Boolean(this.decision)), phase: phaseAt(this.progress, this.decision) };
    },
    complete() {
      this.progress = 1;
      this.running = false;
      this.paused = false;
      cancelAnimationFrame(this.frame);
      UI.render();
      track('industrial_demo_complete', { scenario: scenarioEngine.current, automatic: this.automatic });
      window.setTimeout(() => { $('commercialClose').hidden = false; $('commercialTitle').focus(); }, reducedMotion ? 20 : 650);
    },
    reset({ keepScenario = false, announce = true } = {}) {
      cancelAnimationFrame(this.frame);
      this.progress = 0;
      this.running = false;
      this.paused = false;
      this.automatic = false;
      this.decision = null;
      this.humanSimulated = false;
      document.body.classList.remove('is-paused');
      $('commercialClose').hidden = true;
      if (!keepScenario) scenarioEngine.current = 'cv02-condition';
      UI.selectedAsset = demoData.scenarios[scenarioEngine.current].asset;
      $('scenarioSelect').value = scenarioEngine.current;
      UI.render();
      if (announce) toast('Simulación reiniciada.');
    }
  };

  const UI = {
    currentView: ['operation','events','history'].includes(params.get('view')) ? params.get('view') : 'operation',
    selectedAsset: scenarioEngine.data.asset,
    presentation: params.get('mode') === 'presentation',
    timelineSignature: '',
    idleTimer: 0,
    render() {
      const progress = simulationEngine.progress;
      const phase = phaseAt(progress, simulationEngine.decision);
      document.body.dataset.phase = phase;
      this.renderClock(progress);
      this.renderControls();
      this.renderOperation(phase);
      this.renderMetrics(phase);
      this.renderChart();
      this.renderIntelligence(phase);
      this.renderAction(phase);
      this.renderValue(phase);
      this.renderTimeline();
      $('eventNavCount').textContent = progress >= .71 ? '1' : '0';
    },
    renderClock(progress) {
      const total = 8 * 60 + Math.round(275 * progress);
      $('virtualClock').textContent = `${String(Math.floor(total / 60)).padStart(2,'0')}:${String(total % 60).padStart(2,'0')}`;
      $('shiftProgress').style.width = `${progress * 100}%`;
      $('shiftProgressMarker').style.left = `${progress * 100}%`;
    },
    renderControls() {
      $$('[data-speed]').forEach((button) => { const active = Number(button.dataset.speed) === simulationEngine.speed; button.classList.toggle('is-active',active); button.setAttribute('aria-pressed',String(active)); });
      $('pauseSimulation').disabled = !simulationEngine.running;
      $('pauseSimulation').setAttribute('aria-pressed',String(simulationEngine.paused));
      $('pauseSimulation').innerHTML = simulationEngine.paused ? '<span aria-hidden="true">▶</span> Continuar' : '<span aria-hidden="true">Ⅱ</span> Pausa';
      $('simulateShift').querySelector('span:last-child').textContent = simulationEngine.running && !simulationEngine.automatic ? 'Turno en curso' : 'Simular un turno';
      $('autoDemo').textContent = simulationEngine.running && simulationEngine.automatic ? 'Demo automática en curso' : 'Iniciar demo automática';
      const phase = phaseAt(simulationEngine.progress,simulationEngine.decision);
      const copy = {
        stable: ['Operación estable','Telemetría transmitiendo dentro del comportamiento esperado'],
        load: ['Carga operacional en aumento','El proceso cambia de manera gradual'],
        observed: ['Cambio observado','Vibración, temperatura y corriente evolucionan juntas'],
        detected: ['Tendencia detectada','VITAIROS destaca un cambio que requiere revisión'],
        event: ['Evento creado','La condición queda disponible para análisis contextual'],
        interpreting: ['Industrial Intelligence interpretando','Activo + Proceso + Operación convergen'],
        recommendation: ['Recomendación activa','Esperando una decisión humana'],
        action: ['Acción operacional registrada',simulationEngine.humanSimulated ? 'Decisión humana simulada · modo feria' : 'Revisión autorizada por una persona'],
        stabilized: ['Condición estabilizada','La respuesta permanece bajo seguimiento'],
        complete: ['Seguimiento normal','Flujo demostrativo trazado de extremo a extremo']
      }[phase];
      $('simulationState').textContent = copy[0];
      $('simulationHint').textContent = copy[1];
    },
    renderOperation(phase) {
      const asset = demoData.assets[this.selectedAsset];
      $('selectedAssetLabel').textContent = asset.label;
      $('telemetryTitle').textContent = asset.short;
      $$('.asset-node').forEach((node) => {
        const active = node.dataset.asset === this.selectedAsset;
        const scenarioAsset = node.dataset.asset === scenarioEngine.data.asset;
        const state = scenarioAsset && ['observed','detected','event','interpreting','recommendation'].includes(phase) ? 'attention' : scenarioAsset && ['action','stabilized'].includes(phase) ? 'review' : 'normal';
        node.classList.toggle('is-selected',active);
        node.dataset.state = state;
        node.setAttribute('aria-pressed',String(active));
      });
      const scenarioSelected = this.selectedAsset === scenarioEngine.data.asset;
      const mapState = phase === 'stable' || phase === 'load' ? 'Normal' : phase === 'complete' ? 'Seguimiento' : phase === 'action' || phase === 'stabilized' ? 'En revisión' : 'Atención';
      $('cv02MapState').textContent = `Correa · ${scenarioEngine.data.asset === 'cv02' ? mapState : 'Normal'}`;
      $('operationMapState').innerHTML = `<i></i> ${phase === 'action' ? 'Acción autorizada' : phase === 'stabilized' || phase === 'complete' ? 'Seguimiento' : phase === 'recommendation' ? 'Revisión requerida' : 'En servicio'}`;
      $('assetStatus').textContent = `${asset.short} ${scenarioSelected && ['observed','detected','event','interpreting','recommendation'].includes(phase) ? 'en observación' : scenarioSelected && ['action','stabilized','complete'].includes(phase) ? 'en seguimiento' : 'operando'}`;
      $('assetSummary').textContent = scenarioSelected && phase !== 'stable' && phase !== 'load' ? scenarioEngine.data.event : asset.summary;
    },
    renderMetrics(phase) {
      const isScenarioAsset = this.selectedAsset === scenarioEngine.data.asset;
      const values = isScenarioAsset ? scenarioValuesAt(simulationEngine.progress,Boolean(simulationEngine.decision)) : demoData.assets[this.selectedAsset];
      const decimal = (value) => Number(value).toLocaleString('es-CL',{minimumFractionDigits:1,maximumFractionDigits:1});
      $('metricVibration').textContent = decimal(values.vibration);
      $('metricTemperature').textContent = decimal(values.temperature);
      $('metricCurrent').textContent = decimal(values.current);
      $('metricSpeed').textContent = decimal(values.speed);
      $('metricLoad').textContent = Math.round(values.load);
      $('metricInspection').textContent = Math.round(values.inspection);
      $('metricOperational').textContent = isScenarioAsset && phase === 'action' ? 'En revisión' : 'En servicio';
      $('trendVibration').textContent = isScenarioAsset && ['observed','detected','event','interpreting','recommendation'].includes(phase) ? 'Aumentando' : isScenarioAsset && ['action','stabilized','complete'].includes(phase) ? 'Estabilizando' : 'Estable';
      const sensor = $('sensorDetail').hidden ? null : $('sensorName').textContent;
      if (sensor) $('sensorValue').textContent = sensor.startsWith('VB') ? `${decimal(values.vibration)} mm/s` : sensor.startsWith('TP') ? `${decimal(values.temperature)} °C` : `${decimal(values.current)} A`;
    },
    renderChart() {
      const p = simulationEngine.progress;
      const decided = Boolean(simulationEngine.decision);
      const count = Math.max(2,Math.round(48 * Math.max(p,.02)));
      const points = Array.from({length:count},(_,index) => index / 47);
      const x = (value) => 62 + value * 896;
      const y = (value,min,max) => 310 - clamp((value-min)/(max-min)) * 256;
      const pathFor = (key,min,max) => points.map((point,index) => { const values = scenarioValuesAt(Math.min(point,p),decided); return `${index ? 'L':'M'}${x(Math.min(point,p)).toFixed(1)} ${y(values[key],min,max).toFixed(1)}`; }).join(' ');
      const vibration = pathFor('vibration',1,7);
      $('vibrationLine').setAttribute('d',vibration);
      $('temperatureLine').setAttribute('d',pathFor('temperature',48,82));
      $('currentLine').setAttribute('d',pathFor('current',38,70));
      $('loadLine').setAttribute('d',pathFor('load',42,96));
      const lastX = x(Math.min(p,points.at(-1) || 0));
      $('vibrationArea').setAttribute('d',vibration ? `${vibration} L${lastX.toFixed(1)} 310 L62 310 Z` : '');
      $('chartEmpty').hidden = p > .015;
      const cursorX = x(p);
      const cursor = $('chartCursor');
      cursor.querySelector('line').setAttribute('x1',cursorX); cursor.querySelector('line').setAttribute('x2',cursorX); cursor.querySelector('circle').setAttribute('cx',cursorX); cursor.querySelector('circle').setAttribute('cy',y(scenarioValuesAt(p,decided).vibration,1,7)); cursor.querySelector('text').setAttribute('x',Math.min(cursorX+8,900)); cursor.querySelector('text').textContent = $('virtualClock').textContent;
      const events = [{at:.46,label:'CAMBIO'},{at:.68,label:'TENDENCIA'},{at:.71,label:'EVENTO'},{at:.79,label:'RECOMENDACIÓN'},{at:.85,label:'ACCIÓN',decision:true}].filter((event) => p >= event.at && (!event.decision || decided));
      $('chartEvents').innerHTML = events.map((event) => `<line x1="${x(event.at)}" y1="54" x2="${x(event.at)}" y2="310"></line><circle cx="${x(event.at)}" cy="54" r="4"></circle><text x="${Math.min(x(event.at)+6,900)}" y="47">${event.label}</text>`).join('');
      const phase = phaseAt(p,simulationEngine.decision);
      const narrative = { stable:'Operación estable · CV-02 en servicio',load:'La carga aumenta · la corriente comienza a cambiar',observed:'Vibración y temperatura aumentan gradualmente',detected:'Tendencia detectada · cambio marcado para revisión',event:'Evento registrado con contexto temporal',interpreting:'Activo + Proceso + Operación convergen',recommendation:'Recomendación disponible · decisión pendiente',action:'Revisión autorizada · seguimiento de la condición',stabilized:'Condición estabilizada · seguimiento activo',complete:'Seguimiento normal · trazabilidad completa' };
      $('chartNarrative').textContent = narrative[phase];
    },
    renderIntelligence(phase) {
      const active = ['detected','event','interpreting','recommendation','action','stabilized','complete'].includes(phase);
      $('contextOrbit').classList.toggle('is-active',active);
      $('recommendationReasons').hidden = !['event','interpreting','recommendation','action','stabilized','complete'].includes(phase);
      $('decisionZone').hidden = phase !== 'recommendation' || Boolean(simulationEngine.decision);
      const copy = {
        stable: ['Monitoreando','CONDICIÓN ACTUAL','La operación se mantiene dentro del contexto observado.','VITAIROS conecta señales del activo, el proceso y la operación para destacar cambios que requieren revisión humana.'],
        load: ['Monitoreando','CAMBIO DE PROCESO','La carga operacional está aumentando.','La corriente comienza a cambiar mientras la correa continúa en servicio.'],
        observed: ['Cambio observado','SEÑALES RELACIONADAS','La condición del sistema motriz está cambiando.','Vibración, temperatura y corriente muestran una evolución relacionada.'],
        detected: ['Cambio observado','TENDENCIA DETECTADA','VITAIROS detectó un cambio que requiere revisión.','La detección es conceptual y utiliza datos simulados.'],
        event: ['Interpretando','EVENTO REGISTRADO','El cambio queda marcado para análisis contextual.','Industrial Intelligence organiza las señales sin afirmar una falla real.'],
        interpreting: ['Interpretando','CONTEXTO EN CONVERGENCIA','Activo + Proceso + Operación explican el cambio.','La correa continúa operando, la carga aumentó y la última inspección ocurrió hace 40 horas.'],
        recommendation: ['Recomendación activa','RECOMENDACIÓN CONCEPTUAL',scenarioEngine.data.recommendation,'La recomendación no controla maquinaria ni constituye una instrucción técnica oficial.'],
        action: ['Decisión registrada',simulationEngine.humanSimulated ? 'DECISIÓN HUMANA SIMULADA' : 'DECISIÓN HUMANA REGISTRADA','Revisión operacional autorizada.','La persona conserva el control y la acción queda trazada.'],
        stabilized: ['Seguimiento normal','RESPUESTA OBSERVADA','Condición estabilizada.','VITAIROS mantiene el seguimiento del activo después de la acción demostrativa.'],
        complete: ['Seguimiento normal','FLUJO COMPLETADO','Decisión y seguimiento trazados.','La historia completa queda disponible para revisión.']
      }[phase];
      $('intelligenceState').innerHTML = `<i></i> ${copy[0]}`;
      $('intelligenceKicker').textContent = copy[1]; $('recommendationTitle').textContent = copy[2]; $('recommendationCopy').textContent = copy[3];
      $('assetContext').textContent = ['observed','detected','event','interpreting','recommendation'].includes(phase) ? 'Condición cambiando' : ['action','stabilized','complete'].includes(phase) ? 'Bajo seguimiento' : 'Condición habitual';
      $('processContext').textContent = phase === 'stable' ? 'Carga estable' : phase === 'complete' ? 'Carga normalizada' : scenarioEngine.data.process.split(' · ')[0];
      $('operationContext').textContent = ['action','stabilized','complete'].includes(phase) ? 'Revisión registrada' : phase === 'stable' ? 'En servicio' : scenarioEngine.data.operation.split(' · ')[0];
    },
    renderAction(phase) {
      const visible = Boolean(simulationEngine.decision) && ['action','stabilized','complete'].includes(phase);
      $('actionConsole').hidden = !visible;
      if (!visible) return;
      const asset = demoData.assets[scenarioEngine.data.asset];
      $('actionAsset').textContent = asset.short;
      $('actionState').textContent = simulationEngine.decision === 'discard' ? 'Descartado con registro' : simulationEngine.decision === 'adjust' ? 'Revisión ajustada' : 'En revisión';
      $('actionCondition').textContent = phase === 'action' ? 'En observación' : 'Condición estabilizada';
      $('actionRegister').textContent = simulationEngine.decision === 'discard' ? 'Decisión registrada' : 'Acción registrada';
      $('humanDecisionLabel').textContent = simulationEngine.humanSimulated ? 'Decisión humana simulada' : 'Decisión humana registrada';
      const seconds = Math.max(0,Math.round((simulationEngine.progress-.83)*4700));
      $('actionDuration').textContent = `00:${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
    },
    renderValue(phase) {
      $('valueDetected').textContent = ['event','interpreting','recommendation','action','stabilized','complete'].includes(phase) ? '1' : '0';
      $('valueGenerated').textContent = ['recommendation','action','stabilized','complete'].includes(phase) ? '1' : '0';
      $('valueDecision').textContent = simulationEngine.decision ? '1' : '0';
      $('valueFollow').textContent = ['action','stabilized','complete'].includes(phase) ? 'Activo' : 'Listo';
      $('outcomeConsole').hidden = !simulationEngine.decision || !['stabilized','complete'].includes(phase);
    },
    renderTimeline() {
      const visible = demoData.timeline.filter((event) => simulationEngine.progress + .0005 >= event.at && (!event.decision || simulationEngine.decision));
      const signature = `${visible.length}-${simulationEngine.decision || 'none'}-${Math.floor(simulationEngine.progress*100)}`;
      if (signature === this.timelineSignature) return;
      this.timelineSignature = signature;
      $('liveTimeline').innerHTML = visible.map((event,index) => `<li class="${index === visible.length-1 ? 'is-current':''}"><time>${event.time}</time><i></i><div><strong>${event.title}</strong><span>${event.detail}</span></div></li>`).join('');
      $('historyDecision').textContent = simulationEngine.decision ? (simulationEngine.humanSimulated ? 'Decisión simulada' : 'Revisión aprobada') : 'Pendiente';
      $('historyStatus').textContent = simulationEngine.decision ? 'Seguimiento' : 'En revisión';
    },
    setView(view, { update = true } = {}) {
      if (!['operation','events','history'].includes(view)) return;
      this.currentView = view;
      document.body.dataset.view = view;
      $$('[data-view-panel]').forEach((panel) => { const active = panel.dataset.viewPanel === view; panel.hidden = !active; panel.classList.toggle('is-active',active); });
      $$('[data-view]').forEach((button) => { const active = button.dataset.view === view; button.classList.toggle('is-active',active); button.setAttribute('aria-pressed',String(active)); });
      if (update) this.updateUrl();
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    },
    updateUrl() {
      const url = new URL(window.location.href);
      if (this.currentView === 'operation') url.searchParams.delete('view'); else url.searchParams.set('view',this.currentView);
      if (scenarioEngine.current === 'cv02-condition') url.searchParams.delete('scenario'); else url.searchParams.set('scenario',scenarioEngine.current);
      window.history.replaceState({},'',`${url.pathname}${url.search}`);
    },
    resetIdle() {
      window.clearTimeout(this.idleTimer);
      if (simulationEngine.running || this.currentView !== 'operation' || this.presentation) return;
      this.idleTimer = window.setTimeout(() => { if (!simulationEngine.running) $('attractMode').hidden = false; },45000);
    }
  };

  $('scenarioSelect').addEventListener('change',(event) => scenarioEngine.select(event.target.value));
  $('simulateShift').addEventListener('click',() => simulationEngine.start({ automatic:false,fromStart:true }));
  $('autoDemo').addEventListener('click',() => simulationEngine.start({ automatic:true,fromStart:true }));
  $('pauseSimulation').addEventListener('click',() => simulationEngine.pause());
  $('resetSimulation').addEventListener('click',() => simulationEngine.reset());
  $$('[data-speed]').forEach((button) => button.addEventListener('click',() => simulationEngine.setSpeed(button.dataset.speed)));
  $$('[data-view]').forEach((button) => button.addEventListener('click',() => UI.setView(button.dataset.view)));
  $$('[data-return-operation]').forEach((button) => button.addEventListener('click',() => UI.setView('operation')));
  $$('.asset-node').forEach((button) => button.addEventListener('click',() => { UI.selectedAsset = button.dataset.asset; UI.render(); }));
  $('focusCv02').addEventListener('click',() => { UI.selectedAsset = 'cv02'; UI.render(); });
  $$('.sensor-points button').forEach((button) => button.addEventListener('click',() => { $('sensorName').textContent = button.dataset.sensor; $('sensorDetail').hidden = false; UI.renderMetrics(phaseAt(simulationEngine.progress,simulationEngine.decision)); }));
  $('sensorClose').addEventListener('click',() => { $('sensorDetail').hidden = true; });
  $('variablesToggle').addEventListener('click',() => { const expanded = $('variablesToggle').getAttribute('aria-expanded') === 'true'; $('variablesToggle').setAttribute('aria-expanded',String(!expanded)); $('extraVariables').hidden = expanded; });
  $$('[data-range]').forEach((button) => button.addEventListener('click',() => { $$('.chart-ranges button').forEach((node) => node.classList.toggle('is-active',node === button)); toast(`Ventana demostrativa: ${button.textContent.trim()}`); }));
  $$('[data-decision]').forEach((button) => button.addEventListener('click',() => simulationEngine.decide(button.dataset.decision)));
  $('attractStart').addEventListener('click',() => { $('attractMode').hidden = true; simulationEngine.start({ automatic:true,fromStart:true }); });
  $('attractClose').addEventListener('click',() => { $('attractMode').hidden = true; UI.resetIdle(); });
  $('commercialDismiss').addEventListener('click',() => { $('commercialClose').hidden = true; });
  $('replayDemo').addEventListener('click',() => simulationEngine.start({ automatic:true,fromStart:true }));
  $$('[data-track]').forEach((link) => link.addEventListener('click',() => track(link.dataset.track,{ scenario:scenarioEngine.current })));
  ['pointerdown','keydown','scroll'].forEach((event) => window.addEventListener(event,() => UI.resetIdle(),{ passive:true }));

  document.body.classList.toggle('is-presentation',UI.presentation);
  $('scenarioSelect').value = scenarioEngine.current;
  UI.setView(UI.currentView,{ update:false });
  UI.render();
  UI.resetIdle();
  if (params.get('attract') === '1') $('attractMode').hidden = false;
  track('industrial_demo_open',{ view:UI.currentView,scenario:scenarioEngine.current,presentation:UI.presentation,version:1 });
  if (UI.presentation) {
    track('industrial_demo_presentation',{ scenario:scenarioEngine.current });
    window.setTimeout(() => simulationEngine.start({ automatic:true,fromStart:true }),reducedMotion ? 50 : 900);
  }

  window.__industrialDemo = Object.freeze({
    demoData,
    scenarioEngine,
    simulationEngine,
    UI,
    setProgress: (progress,options) => simulationEngine.setProgress(progress,options),
    startAutomatic: () => simulationEngine.start({ automatic:true,fromStart:true }),
    reset: () => simulationEngine.reset(),
    approve: () => simulationEngine.decide('approve')
  });
})();
