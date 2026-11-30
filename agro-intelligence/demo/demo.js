(() => {
  'use strict';

  const doc = document;
  const body = doc.body;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(window.location.search);
  const $ = (id) => doc.getElementById(id);
  const $$ = (selector, root = doc) => Array.from(root.querySelectorAll(selector));
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const lerp = (start, end, t) => start + (end - start) * clamp(t);
  const fmt = (value, digits = 1) => Number(value).toFixed(digits).replace('.', ',');
  const setText = (id, value) => { const node = $(id); if (node) node.textContent = value; };
  const setHidden = (id, hidden) => { const node = $(id); if (node) node.hidden = hidden; };

  const demoData = Object.freeze({
    sectors: {
      'paltos-01': { label: 'Paltos 01', h20: 36.2, h40: 40.1, temp: 18.1, vpd: 0.7, summary: 'Sector estable. Último riego finalizado y respuesta dentro del contexto esperado.' },
      'paltos-02': { label: 'Paltos 02', h20: 34.1, h40: 39.0, temp: 18.4, vpd: 0.8, summary: 'Sensores de suelo, ambiente y red hídrica transmiten sin novedades.' },
      'paltos-03': { label: 'Paltos 03', h20: 35.4, h40: 39.7, temp: 18.2, vpd: 0.8, summary: 'Condición estable. Siguiente ventana programada en seguimiento.' },
      'uva-15': { label: 'Uva 15', h20: 29.8, h40: 34.6, temp: 19.0, vpd: 0.9, summary: 'Sector disponible. Registro anterior cerrado y sin eventos activos.' }
    },
    scenarios: {
      'water-stress': {
        label: 'Necesidad de riego', event: 'Humedad descendiendo', title: 'Revisar inicio de riego en Paltos 02',
        copy: 'VITAIROS detectó un cambio que requiere revisión.', water: 'Humedad descendiendo', weather: 'Demanda elevada', plant: 'Palto · 22 h sin riego', rain: 'sin señal', action: 'irrigate'
      },
      'irrigation-long': {
        label: 'Riego prolongado', event: 'Riego más largo de lo esperado', title: 'Revisar duración del riego en Paltos 02',
        copy: 'El caudal continúa activo fuera de la ventana demostrativa.', water: 'Caudal aún activo', weather: 'Demanda moderada', plant: 'Respuesta superficial', rain: 'sin señal', action: 'irrigate'
      },
      'rain-next': {
        label: 'Lluvia próxima', event: 'Lluvia próxima detectada', title: 'Revisar programación ante lluvia próxima',
        copy: 'La programación coincide con una señal de lluvia en la ventana demo.', water: 'Riego programado', weather: 'Lluvia próxima', plant: 'Palto · condición estable', rain: 'señal demo', action: 'review'
      },
      'record-gap': {
        label: 'Registro incompleto', event: 'Registro pendiente', title: 'Completar registro de la última decisión',
        copy: 'Existe una acción sin motivo registrado para el seguimiento.', water: 'Riego finalizado', weather: 'Condición estable', plant: 'Respuesta monitoreada', rain: 'sin señal', action: 'review'
      }
    },
    timeline: [
      { at: 0, time: '08:00', title: 'Datos actualizados', detail: '8 variables conectadas en Paltos 02' },
      { at: .25, time: '10:00', title: 'Temperatura en aumento', detail: 'La demanda ambiental comienza a cambiar' },
      { at: .50, time: '12:00', title: 'Demanda atmosférica elevada', detail: 'VPD y ET₀ aumentan gradualmente' },
      { at: .67, time: '13:22', title: 'Humedad superficial descendiendo', detail: 'El sensor a 20 cm responde primero' },
      { at: .74, time: '13:55', title: 'Tendencia detectada', detail: 'Agua, ambiente y planta se analizan juntos' },
      { at: .755, time: '14:02', title: 'Evento creado', detail: 'Cambio relevante en Paltos 02' },
      { at: .765, time: '14:07', title: 'Recomendación Agro Intelligence', detail: 'Disponible para revisión humana' },
      { at: .78, time: '14:14', title: 'Decisión aprobada', detail: 'Autorización registrada por la persona', decision: true },
      { at: .785, time: '14:16', title: 'Riego iniciado', detail: 'Válvula simulada abierta', decision: true },
      { at: .917, time: '15:20', title: 'Riego finalizado', detail: 'Volumen y duración registrados', decision: true },
      { at: .963, time: '15:42', title: 'Respuesta monitoreada', detail: 'Humedad en recuperación gradual', decision: true }
    ]
  });

  const legacyScenarios = { baseline: 'water-stress', 'pressure-drop': 'irrigation-long', 'schedule-gap': 'record-gap' };

  const track = (event, detail = {}) => {
    const payload = { event, page_section: 'agro_demo_v2', ...detail };
    if (Array.isArray(window.dataLayer)) window.dataLayer.push(payload);
    window.dispatchEvent(new CustomEvent('vitairos:analytics', { detail: payload }));
  };

  const scenarioEngine = {
    current: demoData.scenarios[legacyScenarios[params.get('scenario')] || params.get('scenario')] ? (legacyScenarios[params.get('scenario')] || params.get('scenario')) : 'water-stress',
    get data() { return demoData.scenarios[this.current]; },
    select(key, options = {}) {
      const normalized = legacyScenarios[key] || key;
      this.current = demoData.scenarios[normalized] ? normalized : 'water-stress';
      $('scenarioSelect').value = this.current;
      simulationEngine.reset({ keepScenario: true, announce: false });
      UI.renderScenario();
      UI.syncUrl();
      if (options.track !== false) track('agro_demo_scenario', { scenario: this.current });
      if (options.announce !== false) UI.toast(`Escenario cargado: ${this.data.label}.`);
    }
  };

  const valueAt = (points, progress) => {
    const p = clamp(progress);
    for (let index = 1; index < points.length; index += 1) {
      const [x1, y1] = points[index];
      const [x0, y0] = points[index - 1];
      if (p <= x1) return lerp(y0, y1, (p - x0) / (x1 - x0));
    }
    return points.at(-1)[1];
  };

  const demoValuesAt = (progress, decision = false) => {
    const p = clamp(progress);
    const irrigation = decision && scenarioEngine.data.action === 'irrigate' && p >= .785 && p < .917;
    const h20 = valueAt([[0,34.1],[.25,33.7],[.5,31.2],[.67,28.2],[.78,24.8],[.84,24.9],[.917,27.4],[.963,29.7],[1,31.2]], p);
    const h40 = valueAt([[0,39],[.25,38.9],[.5,38.4],[.67,37.1],[.78,35.3],[.86,34.9],[.917,35.2],[.963,36.1],[1,36.7]], p);
    const temp = valueAt([[0,18.4],[.25,22.3],[.5,27.1],[.67,29.4],[.78,30.1],[.917,28.2],[1,25.6]], p);
    const vpd = valueAt([[0,.8],[.25,1.1],[.5,1.8],[.67,2.25],[.78,2.45],[.917,2.0],[1,1.45]], p);
    const rh = valueAt([[0,71],[.25,66],[.5,58],[.67,52],[.78,48],[.917,54],[1,62]], p);
    const eto = valueAt([[0,.6],[.25,1.2],[.5,2.5],[.67,3.5],[.78,4.1],[.917,4.6],[1,4.8]], p);
    const wave = Math.sin(p * Math.PI * 34) * .18;
    const flow = irrigation ? 18.6 + wave : 0;
    const pressure = irrigation ? 2.4 + wave * .12 : 0;
    const irrigationProgress = clamp((p - .785) / (.917 - .785));
    const virtualIrrigationMinutes = irrigationProgress * 64;
    const volume = decision ? Math.max(0, (18.6 * virtualIrrigationMinutes) / 60) : 0;
    return { h20, h40, temp, vpd, rh, eto, flow, pressure, volume, irrigationProgress, irrigation };
  };

  const phaseAt = (progress, decision) => {
    if (progress < .25) return 'stable';
    if (progress < .5) return 'warming';
    if (progress < .67) return 'drying';
    if (progress < .755) return 'detecting';
    if (!decision || progress < .785) return 'recommendation';
    if (scenarioEngine.data.action !== 'irrigate') return progress < 1 ? 'recovery' : 'complete';
    if (progress < .917) return 'irrigation';
    if (progress < 1) return 'recovery';
    return 'complete';
  };

  const simulationEngine = {
    duration: 72000,
    progress: 0,
    speed: 1,
    running: false,
    paused: false,
    automatic: false,
    decision: null,
    humanSimulated: false,
    lastTimestamp: 0,
    raf: 0,
    commercialTimer: 0,

    start({ automatic = false, fromStart = true } = {}) {
      if (fromStart) this.reset({ keepScenario: true, announce: false });
      this.automatic = automatic;
      this.running = true;
      this.paused = false;
      this.lastTimestamp = performance.now();
      body.classList.remove('is-paused');
      setHidden('commercialClose', true);
      setHidden('attractMode', true);
      UI.showView('field', { sync: true, focus: false, track: false });
      UI.render();
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame((timestamp) => this.tick(timestamp));
      track(automatic ? 'agro_demo_auto_start' : 'agro_demo_simulation_start', { scenario: scenarioEngine.current, speed: this.speed });
    },

    tick(timestamp) {
      if (!this.running) return;
      const elapsed = Math.min(250, Math.max(0, timestamp - this.lastTimestamp));
      this.lastTimestamp = timestamp;
      if (!this.paused) {
        this.progress = clamp(this.progress + (elapsed / this.duration) * this.speed);
        if (!this.decision && this.progress >= .78) {
          if (this.automatic) {
            this.decision = 'approve';
            this.humanSimulated = true;
            UI.toast('Decisión humana simulada · recomendación aprobada.');
            track('agro_demo_decision', { decision: 'approve', mode: 'automatic', scenario: scenarioEngine.current });
          } else {
            this.progress = .78;
            this.paused = true;
            body.classList.add('is-paused');
          }
        }
        UI.render();
        if (this.progress >= 1) {
          this.finish();
          return;
        }
      }
      this.raf = requestAnimationFrame((next) => this.tick(next));
    },

    pause(toggle = !this.paused) {
      if (!this.running) return;
      if (!this.decision && this.progress >= .78 && toggle === false) {
        UI.toast('La recomendación necesita una decisión antes de continuar.');
        return;
      }
      this.paused = toggle;
      body.classList.toggle('is-paused', this.paused);
      UI.renderControls();
      track('agro_demo_pause', { paused: this.paused });
    },

    decide(decision) {
      if (!['approve','adjust','discard'].includes(decision)) return;
      this.decision = decision;
      this.humanSimulated = false;
      setText('historyDecision', decision === 'approve' ? 'Aprobada' : decision === 'adjust' ? 'Ajuste registrado' : 'Descartada');
      setText('historyStatus', decision === 'discard' ? 'Cerrado' : 'Seguimiento');
      if (decision === 'discard') {
        this.running = false;
        this.paused = false;
        cancelAnimationFrame(this.raf);
        UI.render();
        UI.toast('Decisión registrada · recomendación descartada.');
        window.setTimeout(() => UI.showCommercialClose(), reducedMotion ? 250 : 900);
      } else {
        this.paused = false;
        this.running = true;
        body.classList.remove('is-paused');
        this.progress = Math.max(this.progress, .781);
        this.lastTimestamp = performance.now();
        UI.toast(decision === 'approve' ? 'Riego autorizado · iniciando secuencia simulada.' : 'Ajuste registrado · secuencia autorizada para la demo.');
        cancelAnimationFrame(this.raf);
        this.raf = requestAnimationFrame((timestamp) => this.tick(timestamp));
      }
      track('agro_demo_decision', { decision, mode: 'human', scenario: scenarioEngine.current });
      UI.render();
    },

    setSpeed(speed) {
      this.speed = [1,2,4].includes(Number(speed)) ? Number(speed) : 1;
      UI.renderControls();
      track('agro_demo_speed', { speed: this.speed });
    },

    setProgress(progress, options = {}) {
      this.progress = clamp(Number(progress) || 0);
      if (options.decision || this.progress >= .785) this.decision = options.decision || 'approve';
      if (options.automatic !== undefined) this.automatic = Boolean(options.automatic);
      this.running = Boolean(options.running);
      this.paused = false;
      UI.render();
      return { progress: this.progress, phase: phaseAt(this.progress, this.decision), values: demoValuesAt(this.progress, Boolean(this.decision)) };
    },

    finish() {
      this.progress = 1;
      this.running = false;
      this.paused = false;
      cancelAnimationFrame(this.raf);
      UI.render();
      track('agro_demo_complete', { scenario: scenarioEngine.current, automatic: this.automatic });
      clearTimeout(this.commercialTimer);
      this.commercialTimer = window.setTimeout(() => UI.showCommercialClose(), reducedMotion ? 450 : 2200);
    },

    reset({ keepScenario = true, announce = true } = {}) {
      cancelAnimationFrame(this.raf);
      clearTimeout(this.commercialTimer);
      this.progress = 0;
      this.running = false;
      this.paused = false;
      this.automatic = false;
      this.decision = null;
      this.humanSimulated = false;
      this.lastTimestamp = 0;
      body.classList.remove('is-paused');
      setHidden('commercialClose', true);
      if (!keepScenario) scenarioEngine.current = 'water-stress';
      setText('historyDecision', 'Pendiente');
      setText('historyStatus', 'En revisión');
      UI.render();
      if (announce) UI.toast('Simulación reiniciada.');
    }
  };

  const UI = {
    currentView: 'field',
    currentSector: 'paltos-02',
    range: 24,
    timelineSignature: '',
    toastTimer: 0,
    idleTimer: 0,
    presentation: params.get('mode') === 'presentation',

    virtualTime(progress) {
      const minutes = Math.round(8 * 60 + progress * 8 * 60);
      return `${String(Math.floor(minutes / 60)).padStart(2,'0')}:${String(minutes % 60).padStart(2,'0')}`;
    },

    render() {
      const progress = simulationEngine.progress;
      const decided = Boolean(simulationEngine.decision);
      const phase = phaseAt(progress, decided);
      const values = demoValuesAt(progress, decided);
      body.dataset.phase = phase;
      setText('virtualClock', this.virtualTime(progress));
      $('dayProgress').style.width = `${progress * 100}%`;
      $('dayProgressMarker').style.left = `${progress * 100}%`;
      $('chartEmpty').classList.toggle('is-hidden', progress > .012);
      this.renderControls();
      this.renderSector(values, phase);
      this.renderMetrics(values, phase);
      this.renderChart(progress, values, phase);
      this.renderIntelligence(phase);
      this.renderSoil(values, phase);
      this.renderIrrigation(values, phase);
      this.renderValue(phase);
      this.renderTimeline(progress);
      this.renderStatus(phase);
    },

    renderControls() {
      $$('[data-speed]').forEach((button) => {
        const active = Number(button.dataset.speed) === simulationEngine.speed;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      const pause = $('pauseSimulation');
      pause.setAttribute('aria-pressed', String(simulationEngine.paused));
      pause.innerHTML = simulationEngine.paused ? '<span aria-hidden="true">▶</span> Continuar' : '<span aria-hidden="true">Ⅱ</span> Pausa';
      pause.disabled = !simulationEngine.running;
      $('simulateDay').querySelector('span:last-child').textContent = simulationEngine.running && !simulationEngine.automatic ? 'Día en curso' : 'Simular un día';
      $('autoDemo').textContent = simulationEngine.running && simulationEngine.automatic ? 'Demo automática en curso' : 'Iniciar demo automática';
    },

    renderStatus(phase) {
      const copy = {
        stable: ['Predio estable','Sensores transmitiendo normalmente'],
        warming: ['Condiciones cambiando','Temperatura y demanda ambiental en aumento'],
        drying: ['Humedad descendiendo','La capa superficial responde primero'],
        detecting: ['Tendencia detectada','VITAIROS está combinando el contexto'],
        recommendation: ['Recomendación activa', simulationEngine.decision ? 'Decisión registrada' : 'Esperando revisión humana'],
        irrigation: ['Riego activo','Válvula abierta · respuesta monitoreada'],
        recovery: ['Seguimiento normal','Humedad recuperándose gradualmente'],
        complete: ['Día simulado completado','Decisión y respuesta registradas']
      }[phase];
      setText('simulationState', copy[0]);
      setText('simulationHint', simulationEngine.humanSimulated && phase === 'irrigation' ? 'Decisión humana simulada · modo feria' : copy[1]);
    },

    renderSector(values, phase) {
      const p02 = doc.querySelector('[data-sector="paltos-02"]');
      const state = phase === 'irrigation' ? 'irrigation' : phase === 'recovery' || phase === 'complete' ? 'follow' : ['drying','detecting','recommendation'].includes(phase) ? 'attention' : 'normal';
      const labels = { normal: 'Normal', attention: 'Atención', irrigation: 'Riego', follow: 'Seguimiento' };
      p02.dataset.state = state;
      p02.setAttribute('aria-label', `Paltos 02, estado ${labels[state].toLowerCase()}${this.currentSector === 'paltos-02' ? ', sector seleccionado' : ''}`);
      setText('p02MapState', labels[state]);
      if (this.currentSector !== 'paltos-02') return;
      setText('sectorStatus', state === 'normal' ? 'Sector estable' : state === 'attention' ? 'Atención requerida' : state === 'irrigation' ? 'Riego activo' : 'Seguimiento activo');
      setText('sectorSummary', phase === 'irrigation' ? 'Riego autorizado. Caudal, presión y volumen se actualizan en vivo.' : phase === 'recovery' || phase === 'complete' ? 'Riego finalizado. La respuesta a 20 cm aparece antes que a 40 cm.' : ['drying','detecting','recommendation'].includes(phase) ? 'Humedad en descenso mientras aumenta la demanda ambiental.' : demoData.sectors['paltos-02'].summary);
      $('sectorStatusDot').style.background = state === 'attention' ? 'var(--demo-gold)' : state === 'irrigation' ? 'var(--demo-blue)' : 'var(--demo-green)';
    },

    renderMetrics(values, phase) {
      const sector = demoData.sectors[this.currentSector];
      const isP02 = this.currentSector === 'paltos-02';
      const displayed = isP02 ? values : { h20: sector.h20, h40: sector.h40, temp: sector.temp, vpd: sector.vpd, flow: 0, pressure: 0, rh: 70, eto: .7 };
      setText('stateTitle', sector.label);
      setText('selectedSectorLabel', sector.label);
      setText('metricH20', fmt(displayed.h20)); setText('metricH40', fmt(displayed.h40));
      setText('metricTemp', fmt(displayed.temp)); setText('metricVpd', fmt(displayed.vpd));
      setText('metricFlow', fmt(displayed.flow)); setText('metricPressure', fmt(displayed.pressure));
      setText('metricRh', `${Math.round(displayed.rh)} %`); setText('metricEto', `${fmt(displayed.eto)} mm`);
      setText('metricRain', scenarioEngine.current === 'rain-next' ? 'Señal demo' : 'Sin señal');
      setText('trendH20', isP02 && ['drying','detecting','recommendation'].includes(phase) ? '↘ Descendiendo' : isP02 && ['recovery','complete'].includes(phase) ? '↗ Recuperándose' : 'Estable');
      setText('trendH40', isP02 && ['detecting','recommendation'].includes(phase) ? '↘ Cambio gradual' : isP02 && ['recovery','complete'].includes(phase) ? '↗ Respuesta gradual' : 'Estable');
      setText('sensorH20', `${fmt(displayed.h20)} %`); setText('sensorH40', `${fmt(displayed.h40)} %`); setText('sensorTemp', `${fmt(displayed.temp)} °C`);
    },

    chartPoint(value, type) {
      if (type === 'temp') return 280 - ((value - 16) / 16) * 205;
      return 280 - ((value - 22) / 20) * 210;
    },

    makePath(points) {
      if (!points.length) return '';
      return points.map((point, index) => `${index ? 'L' : 'M'}${point[0].toFixed(1)} ${point[1].toFixed(1)}`).join(' ');
    },

    renderChart(progress, values, phase) {
      const count = Math.max(2, Math.ceil(progress * 64));
      const points20 = [], points40 = [], pointsTemp = [];
      for (let index = 0; index <= count; index += 1) {
        const p = progress ? (index / count) * progress : 0;
        const pointValues = demoValuesAt(p, Boolean(simulationEngine.decision) || p >= .785);
        const x = 56 + p * 818;
        points20.push([x, this.chartPoint(pointValues.h20, 'humidity')]);
        points40.push([x, this.chartPoint(pointValues.h40, 'humidity')]);
        pointsTemp.push([x, this.chartPoint(pointValues.temp, 'temp')]);
      }
      const path20 = this.makePath(points20);
      $('h20Line').setAttribute('d', path20); $('h40Line').setAttribute('d', this.makePath(points40)); $('tempLine').setAttribute('d', this.makePath(pointsTemp));
      $('h20Area').setAttribute('d', path20 ? `${path20} L${points20.at(-1)[0].toFixed(1)} 292 L56 292 Z` : '');
      const irrigationEnd = simulationEngine.decision ? clamp(progress, .785, .917) : .785;
      if (simulationEngine.decision && progress >= .785) {
        const x0 = 56 + .785 * 818, x1 = 56 + irrigationEnd * 818;
        $('irrigationArea').setAttribute('d', `M${x0} 292 L${x0} 225 Q${(x0+x1)/2} 205 ${x1} 225 L${x1} 292 Z`);
      } else $('irrigationArea').setAttribute('d','');
      const cursorX = 56 + progress * 818, cursorY = this.chartPoint(values.h20, 'humidity');
      const cursor = $('chartCursor');
      cursor.querySelector('line').setAttribute('x1', cursorX); cursor.querySelector('line').setAttribute('x2', cursorX);
      cursor.querySelector('circle').setAttribute('cx', cursorX); cursor.querySelector('circle').setAttribute('cy', cursorY);
      const cursorText = cursor.querySelector('text'); cursorText.setAttribute('x', Math.min(835, cursorX + 10)); cursorText.textContent = this.virtualTime(progress);
      const eventPoints = [{ at:.74,label:'TENDENCIA' },{ at:.765,label:'RECOMENDACIÓN' },{ at:.785,label:'RIEGO' }].filter((event) => progress >= event.at && (event.at < .785 || simulationEngine.decision));
      $('chartEvents').replaceChildren(...eventPoints.map((event, index) => {
        const x = 56 + event.at * 818;
        const group = doc.createElementNS('http://www.w3.org/2000/svg','g');
        const line = doc.createElementNS('http://www.w3.org/2000/svg','line'); line.setAttribute('x1',x); line.setAttribute('x2',x); line.setAttribute('y1','42'); line.setAttribute('y2','292');
        const circle = doc.createElementNS('http://www.w3.org/2000/svg','circle'); circle.setAttribute('cx',x); circle.setAttribute('cy',String(61 + index*15)); circle.setAttribute('r','3');
        const text = doc.createElementNS('http://www.w3.org/2000/svg','text'); text.setAttribute('x',x+6); text.setAttribute('y',String(64 + index*15)); text.textContent = event.label;
        group.append(line,circle,text); return group;
      }));
      const narratives = { stable:'Suelo estable · demanda ambiental moderada', warming:'Temperatura en aumento · suelo aún estable', drying:'Demanda ambiental ↑ · humedad superficial ↓', detecting:'Tendencia relevante detectada en Paltos 02', recommendation:'Agua + Ambiente + Planta → recomendación', irrigation:'Riego activo · caudal y presión monitoreados', recovery:'Humedad superficial recuperándose gradualmente', complete:'Riego finalizado · respuesta registrada' };
      setText('chartNarrative', narratives[phase]);
    },

    renderIntelligence(phase) {
      const scenario = scenarioEngine.data;
      const active = ['detecting','recommendation','irrigation','recovery','complete'].includes(phase);
      const recommended = ['recommendation','irrigation','recovery','complete'].includes(phase);
      $('intelligenceCard').classList.toggle('is-converging', active);
      $$('[data-context]').forEach((node) => node.classList.toggle('is-active', active));
      setHidden('recommendationReasons', !recommended);
      setHidden('decisionZone', !(phase === 'recommendation' && !simulationEngine.decision));
      if (phase === 'stable' || phase === 'warming') {
        setText('intelligenceState','●  Monitoreando'); setText('intelligenceKicker','CONDICIÓN ACTUAL');
        setText('recommendationTitle','Todo opera dentro del contexto esperado.');
        setText('recommendationCopy','Combinamos lo que ocurre en el agua, el ambiente y la planta para detectar cambios que merecen revisión.');
        setText('waterContext', phase === 'warming' ? 'Humedad estable' : 'Humedad estable'); setText('weatherContext', phase === 'warming' ? 'Demanda aumentando' : 'Demanda moderada'); setText('plantContext','Palto · seguimiento');
      } else if (phase === 'drying' || phase === 'detecting') {
        setText('intelligenceState', phase === 'detecting' ? '●  Interpretando' : '●  Cambio observado'); setText('intelligenceKicker', phase === 'detecting' ? 'CONTEXTO EN CONVERGENCIA' : 'CAMBIO OBSERVADO');
        setText('recommendationTitle', phase === 'detecting' ? 'VITAIROS detectó un cambio que requiere revisión.' : 'La humedad comienza a descender.');
        setText('recommendationCopy', phase === 'detecting' ? 'Agua, ambiente y planta apuntan a una misma condición.' : 'La capa a 20 cm responde antes que la capa profunda.');
        setText('waterContext','Humedad descendiendo'); setText('weatherContext','Demanda elevada'); setText('plantContext','Palto · 22 h sin riego');
      } else if (phase === 'recommendation') {
        setText('intelligenceState', simulationEngine.decision ? '●  Decisión registrada' : '●  Recomendación activa'); setText('intelligenceKicker','RECOMENDACIÓN');
        setText('recommendationTitle', scenario.title); setText('recommendationCopy', scenario.copy);
        setText('waterContext',scenario.water); setText('weatherContext',scenario.weather); setText('plantContext',scenario.plant);
      } else if (phase === 'irrigation') {
        setText('intelligenceState','●  Riego autorizado'); setText('intelligenceKicker', simulationEngine.humanSimulated ? 'DECISIÓN HUMANA SIMULADA' : 'DECISIÓN REGISTRADA');
        setText('recommendationTitle','Riego activo en Paltos 02.'); setText('recommendationCopy','La persona autorizó la acción. VITAIROS monitorea caudal, presión, volumen y respuesta del suelo.');
        setText('waterContext','Caudal y presión activos'); setText('weatherContext','Demanda en seguimiento'); setText('plantContext','Palto · riego en curso');
      } else {
        setText('intelligenceState','●  Seguimiento normal'); setText('intelligenceKicker','RESPUESTA DEL SISTEMA');
        setText('recommendationTitle','La humedad comienza a recuperarse.'); setText('recommendationCopy','El riego terminó y la respuesta del suelo queda registrada para seguimiento.');
        setText('waterContext','Riego finalizado'); setText('weatherContext','Demanda descendiendo'); setText('plantContext','Palto · seguimiento');
      }
      setText('reasonRain',scenario.rain);
    },

    renderSoil(values, phase) {
      setText('soil20Label',`${fmt(values.h20)} %`); setText('soil40Label',`${fmt(values.h40)} %`);
      $('soil20Moisture').style.opacity = String(clamp(.24 + (values.h20 - 22) / 24, .25, .82));
      $('soil40Moisture').style.opacity = String(clamp(.24 + (values.h40 - 22) / 24, .25, .86));
      const copy = phase === 'drying' || phase === 'detecting' || phase === 'recommendation' ? 'La capa a 20 cm desciende primero. A 40 cm, el cambio es más lento y gradual.' : phase === 'irrigation' ? 'El agua ingresa al perfil. La respuesta superficial aparecerá antes que la profunda.' : phase === 'recovery' || phase === 'complete' ? 'La humedad a 20 cm se recupera primero; la respuesta a 40 cm continúa en seguimiento.' : 'Ambas profundidades se mantienen estables. La capa superficial responde antes a los cambios ambientales.';
      setText('soilExplanation', copy);
    },

    renderIrrigation(values, phase) {
      setHidden('irrigationCard', phase !== 'irrigation');
      setHidden('outcomeCard', !['recovery','complete'].includes(phase));
      if (phase !== 'irrigation') return;
      const totalSeconds = Math.round(values.irrigationProgress * 64 * 60);
      const hours = Math.floor(totalSeconds / 3600), minutes = Math.floor((totalSeconds % 3600) / 60), seconds = totalSeconds % 60;
      setText('irrigationDuration',`${String(hours).padStart(2,'0')}:${String(minutes).padStart(2,'0')}:${String(seconds).padStart(2,'0')}`);
      setText('irrigationFlow',fmt(values.flow)); setText('irrigationVolume',fmt(values.volume)); setText('irrigationPressure',fmt(values.pressure));
    },

    renderValue(phase) {
      const detected = ['detecting','recommendation','irrigation','recovery','complete'].includes(phase);
      const generated = ['recommendation','irrigation','recovery','complete'].includes(phase);
      setText('valueDetected', detected ? '1' : '0'); setText('valueGenerated', generated ? '1' : '0'); setText('valueDecision', simulationEngine.decision ? '1' : '0');
      setText('valueFollow', ['recovery','complete'].includes(phase) ? 'Activo' : phase === 'irrigation' ? 'En curso' : 'Listo');
      setText('eventNavCount', detected ? '1' : '0');
    },

    renderTimeline(progress) {
      const visible = demoData.timeline.filter((event) => progress + .0005 >= event.at && (!event.decision || simulationEngine.decision));
      const signature = `${visible.length}-${simulationEngine.decision || 'none'}-${Math.floor(progress*100)}`;
      if (signature === this.timelineSignature) return;
      this.timelineSignature = signature;
      $('liveTimeline').replaceChildren(...visible.map((event,index) => {
        const li = doc.createElement('li'); if (index === visible.length - 1) li.className = 'is-current';
        const time = doc.createElement('time'); time.textContent = event.time;
        const marker = doc.createElement('i'); marker.setAttribute('aria-hidden','true');
        const content = doc.createElement('div'); const strong = doc.createElement('strong'); const span = doc.createElement('span');
        strong.textContent = event.title; span.textContent = event.detail; content.append(strong,span); li.append(time,marker,content); return li;
      }));
      $('liveTimeline').scrollTop = $('liveTimeline').scrollHeight;
    },

    renderScenario() {
      setText('reasonRain',scenarioEngine.data.rain);
      if (simulationEngine.progress >= .755) this.renderIntelligence(phaseAt(simulationEngine.progress, simulationEngine.decision));
    },

    selectSector(key) {
      if (!demoData.sectors[key]) return;
      this.currentSector = key;
      $$('[data-sector]').forEach((node) => {
        const selected = node.dataset.sector === key;
        node.classList.toggle('is-selected',selected);
        node.setAttribute('aria-pressed',String(selected));
      });
      $('focusP02').classList.toggle('is-visible',key !== 'paltos-02');
      const sector = demoData.sectors[key]; setText('sectorStatus',key === 'paltos-02' ? 'Sector seleccionado' : 'Sector estable'); setText('sectorSummary',sector.summary);
      this.renderMetrics(demoValuesAt(simulationEngine.progress, Boolean(simulationEngine.decision)), phaseAt(simulationEngine.progress, simulationEngine.decision));
      track('agro_demo_sector', { sector: key });
    },

    showView(view, options = {}) {
      this.currentView = ['field','events','history'].includes(view) ? view : 'field';
      $$('[data-view-panel]').forEach((panel) => { panel.hidden = panel.dataset.viewPanel !== this.currentView; panel.classList.toggle('is-active',panel.dataset.viewPanel === this.currentView); });
      $$('[data-view]').forEach((button) => { const active = button.dataset.view === this.currentView; button.classList.toggle('is-active',active); button.setAttribute('aria-pressed',String(active)); });
      body.dataset.view = this.currentView;
      if (options.sync !== false) this.syncUrl();
      if (options.track !== false) track('agro_demo_view', { view: this.currentView });
      if (options.focus) $(`${this.currentView}View`)?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    },

    syncUrl() {
      const url = new URL(window.location.href);
      if (this.currentView === 'field') url.searchParams.delete('view'); else url.searchParams.set('view',this.currentView);
      if (scenarioEngine.current === 'water-stress') url.searchParams.delete('scenario'); else url.searchParams.set('scenario',scenarioEngine.current);
      if (this.presentation) url.searchParams.set('mode','presentation'); else url.searchParams.delete('mode');
      url.searchParams.delete('attract');
      window.history.replaceState({},'',`${url.pathname}${url.search}${url.hash}`);
    },

    toast(message) {
      const node = $('demoToast'); node.textContent = message; node.hidden = false;
      clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => { node.hidden = true; }, reducedMotion ? 1800 : 3200);
    },

    showAttract() {
      if (simulationEngine.running || this.currentView !== 'field' || this.presentation) return;
      $('attractMode').hidden = false;
      track('agro_demo_attract', { state: 'open' });
    },

    resetIdle() {
      clearTimeout(this.idleTimer);
      if (!$('attractMode').hidden || simulationEngine.running || this.presentation) return;
      this.idleTimer = window.setTimeout(() => this.showAttract(), 45000);
    },

    showCommercialClose() {
      $('commercialClose').hidden = false;
      $('commercialTitle').focus({ preventScroll: true });
    }
  };

  $$('[data-view]').forEach((button) => button.addEventListener('click', () => UI.showView(button.dataset.view)));
  $$('[data-return-field]').forEach((button) => button.addEventListener('click', () => UI.showView('field', { focus: true })));
  $('scenarioSelect').addEventListener('change', (event) => scenarioEngine.select(event.target.value));
  $('simulateDay').addEventListener('click', () => simulationEngine.start({ automatic: false, fromStart: true }));
  $('autoDemo').addEventListener('click', () => simulationEngine.start({ automatic: true, fromStart: true }));
  $('pauseSimulation').addEventListener('click', () => simulationEngine.pause());
  $('resetSimulation').addEventListener('click', () => simulationEngine.reset());
  $$('[data-speed]').forEach((button) => button.addEventListener('click', () => simulationEngine.setSpeed(button.dataset.speed)));
  $$('[data-range]').forEach((button) => button.addEventListener('click', () => {
    UI.range = Number(button.dataset.range); $$('[data-range]').forEach((node) => node.classList.toggle('is-active',node === button));
    UI.toast(`Ventana de ${UI.range === 168 ? '7 días DEMO' : `${UI.range} horas`} seleccionada.`); track('agro_demo_chart_range',{ range:UI.range });
  }));
  $$('[data-sector]').forEach((button) => button.addEventListener('click', () => UI.selectSector(button.dataset.sector)));
  $('focusP02').addEventListener('click', () => UI.selectSector('paltos-02'));
  $$('[data-sensor]').forEach((button) => button.addEventListener('click', () => { setText('sensorName',button.dataset.sensor); $('sensorPopover').hidden = false; track('agro_demo_sensor',{ sensor:button.dataset.sensor }); }));
  $('sensorClose').addEventListener('click', () => { $('sensorPopover').hidden = true; });
  $('variablesToggle').addEventListener('click', () => { const expanded = $('variablesToggle').getAttribute('aria-expanded') === 'true'; $('variablesToggle').setAttribute('aria-expanded',String(!expanded)); $('extraVariables').hidden = expanded; });
  $$('[data-decision]').forEach((button) => button.addEventListener('click', () => simulationEngine.decide(button.dataset.decision)));
  $('attractStart').addEventListener('click', () => { $('attractMode').hidden = true; simulationEngine.start({ automatic: true, fromStart: true }); });
  $('attractClose').addEventListener('click', () => { $('attractMode').hidden = true; UI.resetIdle(); });
  $('commercialDismiss').addEventListener('click', () => { $('commercialClose').hidden = true; });
  $('replayDemo').addEventListener('click', () => simulationEngine.start({ automatic: true, fromStart: true }));
  $$('[data-track]').forEach((link) => link.addEventListener('click', () => track(link.dataset.track,{ destination:link.getAttribute('href') })));
  doc.addEventListener('keydown', (event) => { if (event.key !== 'Escape') return; if (!$('commercialClose').hidden) $('commercialClose').hidden = true; else if (!$('attractMode').hidden) $('attractMode').hidden = true; else if (!$('sensorPopover').hidden) $('sensorPopover').hidden = true; });
  ['pointerdown','keydown','scroll'].forEach((event) => doc.addEventListener(event, () => UI.resetIdle(), { passive: true }));

  scenarioEngine.select(scenarioEngine.current, { track: false, announce: false });
  const requestedView = ['field','events','history'].includes(params.get('view')) ? params.get('view') : 'field';
  UI.showView(requestedView, { sync: false, track: false });
  UI.presentation = params.get('mode') === 'presentation';
  body.classList.toggle('is-presentation', UI.presentation);
  UI.syncUrl();
  UI.render();
  if (params.get('attract') === '1') UI.showAttract(); else UI.resetIdle();
  track('agro_demo_open', { view: UI.currentView, scenario: scenarioEngine.current, presentation: UI.presentation, version: 2 });

  if (UI.presentation) window.setTimeout(() => simulationEngine.start({ automatic: true, fromStart: true }), reducedMotion ? 80 : 900);

  window.__agroDemo = Object.freeze({
    demoData,
    scenarioEngine,
    simulationEngine,
    UI,
    setProgress: (progress, options) => simulationEngine.setProgress(progress, options),
    startAutomatic: () => simulationEngine.start({ automatic: true, fromStart: true }),
    reset: () => simulationEngine.reset(),
    approve: () => simulationEngine.decide('approve'),
    showAttract: () => UI.showAttract()
  });
})();
