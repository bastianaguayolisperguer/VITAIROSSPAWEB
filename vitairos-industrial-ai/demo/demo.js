(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
  const params = new URLSearchParams(window.location.search);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const approvedDecision = (decision) => ['confirm', 'correct'].includes(decision);

  const demoData = Object.freeze({
    scenarios: {
      'shift-report': {
        title: 'Reporte de turno',
        file: 'REPORTE-024.pdf',
        template: 'Reporte operacional',
        fields: { shift: 'A', area: 'Transporte', asset: 'CV-02', state: 'Operativo', downtime: '1,75 h', observation: 'Ajuste operacional programado' },
        source: 'Se realizó ajuste operacional programado. Detención acumulada: 1 h 45 min. Operación normal al cierre.'
      },
      'inspection-record': {
        title: 'Registro de inspección',
        file: 'INSPECCION-024.pdf',
        template: 'Inspección operacional',
        fields: { shift: 'A', area: 'Molienda', asset: 'ML-01', state: 'Revisión completada', downtime: '0,00 h', observation: 'Condición visual registrada' },
        source: 'Inspección visual completada. Sin detención asociada. Registro cerrado por el equipo operacional.'
      },
      'operational-summary': {
        title: 'Consolidado operacional',
        file: 'CONSOLIDADO-024.pdf',
        template: 'Consolidado diario',
        fields: { shift: 'Día', area: 'Chancado', asset: 'CR-01', state: 'Operativo', downtime: '0,50 h', observation: 'Consolidación diaria' },
        source: 'Consolidación del día: operación activa. Detención acumulada: 30 min. Cierre sin observaciones pendientes.'
      }
    }
  });

  const stageDefinitions = Object.freeze([
    { key: 'document', progress: .12, target: '#technologyExperience' },
    { key: 'extraction', progress: .33, target: '.workspace' },
    { key: 'rules', progress: .53, target: '#ruleStory' },
    { key: 'exception', progress: .63, target: '#exceptionReview' },
    { key: 'human', progress: .68, target: '#exceptionReview' },
    { key: 'traceability', progress: .80, target: '#integrationPanel', requiresDecision: true },
    { key: 'result', progress: 1, target: '#commercialClose', requiresDecision: true }
  ]);

  const audienceProfiles = Object.freeze({
    consolidation: '<strong>Consolidación:</strong> reúne datos dispersos en una salida consistente, sin perder el origen documental.',
    quality: '<strong>Calidad y trazabilidad:</strong> conserva la fuente, la regla aplicada y cada decisión de revisión.',
    analysis: '<strong>Análisis operacional:</strong> transforma observaciones y campos aislados en información preparada para visualizar.',
    integration: '<strong>Integración:</strong> prepara salidas estructuradas en formatos reutilizables por los sistemas de tu operación.'
  });

  const track = (event, detail = {}) => {
    const payload = { event, ...detail };
    if (Array.isArray(window.dataLayer)) window.dataLayer.push(payload);
    dispatchEvent(new CustomEvent('vitairos:analytics', { detail: payload }));
  };

  const toast = (message) => {
    const node = $('demoToast');
    node.textContent = message;
    node.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { node.hidden = true; }, 2600);
  };

  const copyText = async (value) => {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }
    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    if (!copied) throw new Error('copy_failed');
  };

  const phaseAt = (progress, decision) => {
    if (progress < .08) return 'ready';
    if (progress < .20) return 'document';
    if (progress < .44) return 'extraction';
    if (progress < .60) return 'rules';
    if (progress < .66) return 'exception';
    if (!approvedDecision(decision)) return 'human';
    if (progress < .90) return 'traceability';
    if (progress < 1) return 'result';
    return 'complete';
  };

  const stageIndexFor = (progress, decision) => {
    const phase = phaseAt(progress, decision);
    return { ready: 0, document: 0, extraction: 1, rules: 2, exception: 3, human: 4, traceability: 5, result: 6, complete: 6 }[phase];
  };

  const scrollToTarget = (selector, { focus = false, updateHash = false } = {}) => {
    const node = document.querySelector(selector);
    if (!node) return false;
    const offset = innerWidth <= 768 ? 12 : 86;
    scrollTo({ top: node.getBoundingClientRect().top + scrollY - offset, behavior: reducedMotion ? 'auto' : 'smooth' });
    if (focus && reducedMotion) node.focus({ preventScroll: true });
    else if (focus) setTimeout(() => node.focus({ preventScroll: true }), 320);
    if (updateHash) history.pushState({ anchor: selector }, '', `${location.pathname}${location.search}${selector}`);
    return true;
  };

  const scenarioEngine = {
    current: demoData.scenarios[params.get('scenario')] ? params.get('scenario') : 'shift-report',
    get data() { return demoData.scenarios[this.current]; },
    select(key, options = {}) {
      if (!demoData.scenarios[key]) return;
      this.current = key;
      $('scenarioSelect').value = key;
      simulationEngine.reset({ keepScenario: true, announce: false });
      if (options.update !== false) UI.updateUrl();
      UI.render();
      if (options.track !== false) track('industrial_demo_scenario', { scenario: key });
      if (options.announce !== false) toast(`Documento activo: ${this.data.title}`);
    }
  };

  const simulationEngine = {
    progress: 0,
    speed: 1,
    running: false,
    paused: false,
    automatic: false,
    decision: null,
    humanSimulated: false,
    completed: false,
    frame: 0,
    lastFrame: 0,
    duration: 26000,

    start({ automatic = false, fromStart = false } = {}) {
      if (fromStart || this.progress >= 1) this.reset({ keepScenario: true, announce: false });
      this.completed = false;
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
        if (this.automatic && !approvedDecision(this.decision) && this.progress >= .70) {
          this.decision = 'confirm';
          this.humanSimulated = true;
          track('industrial_demo_decision', { decision: 'confirm', mode: 'automatic', scenario: scenarioEngine.current });
        }
        if (!this.automatic && !approvedDecision(this.decision) && this.progress >= .68) {
          this.progress = .68;
          this.paused = true;
          document.body.classList.add('is-paused');
        }
        UI.render();
        if (this.progress >= 1) {
          this.complete();
          return;
        }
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
      this.speed = [1, 2, 4].includes(Number(value)) ? Number(value) : 1;
      this.lastFrame = performance.now();
      UI.renderControls();
    },

    review(action) {
      if (!['confirm', 'correct', 'defer'].includes(action)) return;
      this.decision = action;
      this.humanSimulated = false;
      track('industrial_demo_decision', { decision: action, mode: 'human', scenario: scenarioEngine.current });

      if (action === 'defer') {
        this.progress = .68;
        this.running = false;
        this.paused = true;
        document.body.classList.add('is-paused');
        toast('La excepción queda pendiente y la integración permanece bloqueada.');
        UI.render();
        return;
      }

      if (action === 'correct') $('reviewValue').value = 'Requiere clasificación';
      this.progress = Math.max(this.progress, .72);
      this.paused = false;
      this.running = true;
      this.lastFrame = performance.now();
      document.body.classList.remove('is-paused');
      toast(action === 'confirm' ? 'Campo confirmado. La trazabilidad quedó registrada.' : 'Corrección registrada. Se creó una nueva versión.');
      cancelAnimationFrame(this.frame);
      this.frame = requestAnimationFrame((time) => this.tick(time));
      UI.render();
    },

    goToStage(index, options = {}) {
      const bounded = Math.max(0, Math.min(stageDefinitions.length - 1, Number(index)));
      let targetIndex = bounded;
      if (stageDefinitions[targetIndex].requiresDecision && !approvedDecision(this.decision)) {
        targetIndex = 4;
        toast('Antes de ver el resultado, decide cómo tratar la excepción.');
      }

      cancelAnimationFrame(this.frame);
      this.running = false;
      this.paused = false;
      document.body.classList.remove('is-paused');
      const stage = stageDefinitions[targetIndex];
      this.progress = stage.progress;
      if (this.progress >= 1) this.complete({ focus: false });
      else UI.render();
      if (options.scroll !== false) setTimeout(() => scrollToTarget(stage.target), reducedMotion ? 0 : 80);
      track('industrial_demo_stage_navigate', { stage: stage.key, requestedStage: stageDefinitions[bounded].key, scenario: scenarioEngine.current });
    },

    nextStage() {
      const current = stageIndexFor(this.progress, this.decision);
      this.goToStage(Math.min(current + 1, stageDefinitions.length - 1));
    },

    previousStage() {
      const current = stageIndexFor(this.progress, this.decision);
      this.goToStage(Math.max(current - 1, 0));
    },

    skipToResult() {
      if (!approvedDecision(this.decision)) {
        this.goToStage(4);
        track('industrial_demo_skip', { destination: 'human-decision', scenario: scenarioEngine.current });
        return;
      }
      this.goToStage(6);
      track('industrial_demo_skip', { destination: 'result', scenario: scenarioEngine.current });
    },

    setProgress(progress, options = {}) {
      this.progress = clamp(Number(progress) || 0);
      if (Object.prototype.hasOwnProperty.call(options, 'decision')) this.decision = options.decision || null;
      if (Object.prototype.hasOwnProperty.call(options, 'running')) this.running = Boolean(options.running);
      if (Object.prototype.hasOwnProperty.call(options, 'automatic')) this.automatic = Boolean(options.automatic);
      this.humanSimulated = Boolean(options.humanSimulated);
      this.paused = false;
      cancelAnimationFrame(this.frame);
      UI.render();
      return { progress: this.progress, phase: phaseAt(this.progress, this.decision), state: UI.stateSnapshot() };
    },

    complete({ focus = false } = {}) {
      const firstCompletion = !this.completed;
      this.completed = true;
      this.progress = 1;
      this.running = false;
      this.paused = false;
      cancelAnimationFrame(this.frame);
      UI.render();
      if (firstCompletion) {
        track('industrial_demo_complete', { scenario: scenarioEngine.current, automatic: this.automatic });
        track('industrial_demo_conversion_view', { location: 'final', scenario: scenarioEngine.current });
      }
      if (focus) setTimeout(() => $('commercialTitle').focus(), reducedMotion ? 0 : 300);
    },

    reset({ keepScenario = false, announce = true } = {}) {
      cancelAnimationFrame(this.frame);
      this.progress = 0;
      this.running = false;
      this.paused = false;
      this.automatic = false;
      this.decision = null;
      this.humanSimulated = false;
      this.completed = false;
      document.body.classList.remove('is-paused');
      $('commercialClose').hidden = true;
      $('reviewValue').value = 'Ajuste operacional programado';
      if (!keepScenario) scenarioEngine.current = 'shift-report';
      $('scenarioSelect').value = scenarioEngine.current;
      UI.render();
      if (announce) toast('Demostración reiniciada.');
    }
  };

  const outputFor = (format = 'json') => {
    const data = scenarioEngine.data;
    const observation = simulationEngine.decision === 'correct' ? 'Requiere clasificación' : data.fields.observation;
    const validation = simulationEngine.humanSimulated ? 'humana_simulada' : simulationEngine.decision === 'correct' ? 'humana_corregida' : 'humana_confirmada';
    if (format === 'csv') {
      return `documento,plantilla,turno,area,equipo,estado,detencion_horas,observacion,validacion\n${data.file},${data.template},${data.fields.shift},${data.fields.area},${data.fields.asset},${data.fields.state},${data.fields.downtime.replace(' h', '').replace(',', '.')},${observation},${validation}`;
    }
    if (format === 'table') {
      return `CAMPO                 VALOR\n────────────────────────────────────────\nDocumento             ${data.file}\nPlantilla             ${data.template}\nTurno                 ${data.fields.shift}\nÁrea                  ${data.fields.area}\nEquipo                ${data.fields.asset}\nEstado                ${data.fields.state}\nDetención             ${data.fields.downtime}\nObservación           ${observation}\nValidación            ${validation.replaceAll('_', ' ')}`;
    }
    return JSON.stringify({
      document_id: data.file.replace('.pdf', ''),
      template: data.template,
      source: 'PDF simulado',
      fields: {
        turno: data.fields.shift,
        area: data.fields.area,
        equipo: data.fields.asset,
        estado: data.fields.state,
        detencion_horas: Number(data.fields.downtime.replace(' h', '').replace(',', '.')),
        observacion: observation
      },
      validation: { type: simulationEngine.humanSimulated ? 'human_simulated' : 'human', status: simulationEngine.decision === 'correct' ? 'corrected' : 'confirmed' },
      traceability: { source_line: 8, version: simulationEngine.decision === 'correct' ? 2 : 1 }
    }, null, 2);
  };

  const dashboardStateLabels = Object.freeze({
    CONFIRMED: 'Confirmado',
    CORRECTED_PENDING_CONFIRMATION: 'Corregido · pendiente de confirmación',
    EXTRACTED_PENDING_CONFIRMATION: 'Extraído · pendiente de confirmación',
    PENDING_REVIEW: 'Pendiente de revisión'
  });
  const dashboardStateOrder = Object.freeze(Object.keys(dashboardStateLabels));
  const numberFormat = (maximumFractionDigits = 1) => new Intl.NumberFormat('es-CL', { maximumFractionDigits, minimumFractionDigits: 0 });
  const sumBy = (records, key) => records.reduce((total, record) => total + Number(record[key] || 0), 0);
  const groupRecords = (records, key) => records.reduce((groups, record) => {
    const value = record[key];
    if (!groups.has(value)) groups.set(value, []);
    groups.get(value).push(record);
    return groups;
  }, new Map());
  const aggregateRecords = (records) => {
    const reports = records.length;
    const meters = sumBy(records, 'drilled_meters');
    const effective = sumBy(records, 'effective_hours');
    const downtime = sumBy(records, 'downtime_hours');
    const drillings = sumBy(records, 'drilling_count');
    return {
      reports,
      meters,
      effective,
      downtime,
      drillings,
      efficiency: effective ? meters / effective : 0,
      stopRate: effective + downtime ? (downtime / (effective + downtime)) * 100 : 0,
      averageMeters: reports ? meters / reports : 0,
      averageDrillings: reports ? drillings / reports : 0
    };
  };
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const addSvg = (parent, tag, attributes = {}, text = '') => {
    const node = document.createElementNS(svgNamespace, tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
    if (text) node.textContent = text;
    parent.appendChild(node);
    return node;
  };
  const createChart = (container, label, minimumHeight = 270) => {
    container.replaceChildren();
    const width = Math.max(320, Math.round(container.clientWidth || 720));
    const height = Math.max(minimumHeight, width < 520 ? 290 : minimumHeight);
    const svg = addSvg(container, 'svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label, preserveAspectRatio: 'xMidYMid meet' });
    addSvg(svg, 'title', {}, label);
    return { svg, width, height };
  };
  const interactiveMark = (node, label) => {
    node.dataset.chartMark = '';
    node.setAttribute('tabindex', '0');
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
    addSvg(node, 'title', {}, label);
  };

  const dashboardEngine = {
    records: [],
    filtered: [],
    metadata: null,
    ready: null,

    async init() {
      const response = await fetch('./data/operational-history.synthetic.v1.json', { cache: 'no-store' });
      if (!response.ok) throw new Error(`dashboard_dataset_${response.status}`);
      const payload = await response.json();
      if (!Array.isArray(payload.records) || payload.records.some((record) => !record.report_id || !record.report_date || !record.equipment_id || !dashboardStateLabels[record.data_state])) {
        throw new Error('dashboard_dataset_invalid');
      }
      this.metadata = payload;
      this.records = payload.records.map((record) => Object.freeze({ ...record }));
      this.populateFilters();
      this.applyFilters({ trackChange: false });
      return { records: this.records.length, version: payload.dataset_version };
    },

    populateFilters() {
      const addOptions = (select, values, labelFor = (value) => value) => {
        values.forEach((value) => {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = labelFor(value);
          select.appendChild(option);
        });
      };
      addOptions($('filterEquipment'), [...new Set(this.records.map((record) => record.equipment_id))].sort());
      addOptions($('filterShift'), [...new Set(this.records.map((record) => record.shift))].sort(), (value) => value === 'DIA' ? 'Día' : value === 'NOCHE' ? 'Noche' : value);
      addOptions($('filterState'), dashboardStateOrder, (value) => dashboardStateLabels[value]);
      const dates = this.records.map((record) => record.report_date).sort();
      const minimum = dates[0];
      const maximum = dates[dates.length - 1];
      [$('filterDateFrom'), $('filterDateTo')].forEach((input) => {
        input.min = minimum;
        input.max = maximum;
      });
      $('filterDateFrom').value = minimum;
      $('filterDateTo').value = maximum;
    },

    filters() {
      return {
        equipment: $('filterEquipment').value,
        shift: $('filterShift').value,
        state: $('filterState').value,
        from: $('filterDateFrom').value,
        to: $('filterDateTo').value
      };
    },

    applyFilters({ trackChange = true } = {}) {
      const filters = this.filters();
      this.filtered = this.records.filter((record) => (
        (!filters.equipment || record.equipment_id === filters.equipment)
        && (!filters.shift || record.shift === filters.shift)
        && (!filters.state || record.data_state === filters.state)
        && (!filters.from || record.report_date >= filters.from)
        && (!filters.to || record.report_date <= filters.to)
      ));
      this.render();
      if (trackChange) track('industrial_demo_dashboard_filter', { ...filters, results: this.filtered.length });
    },

    reset() {
      $('filterEquipment').value = '';
      $('filterShift').value = '';
      $('filterState').value = '';
      const dates = this.records.map((record) => record.report_date).sort();
      $('filterDateFrom').value = dates[0] || '';
      $('filterDateTo').value = dates[dates.length - 1] || '';
      this.applyFilters();
      toast('Filtros operacionales restablecidos.');
    },

    render() {
      const empty = this.filtered.length === 0;
      $('dashboardContent').hidden = empty;
      $('dashboardEmpty').hidden = !empty;
      $('dashboardStatus').textContent = empty
        ? '0 reportes coinciden con los filtros seleccionados.'
        : `${this.filtered.length} de ${this.records.length} reportes sintéticos incluidos · dataset ${this.metadata.dataset_version}.`;
      if (empty) return;
      const totals = aggregateRecords(this.filtered);
      const kpis = [
        ['kpiMeters', totals.meters, 1],
        ['kpiEffective', totals.effective, 1],
        ['kpiDowntime', totals.downtime, 1],
        ['kpiDrillings', totals.drillings, 0],
        ['kpiReports', totals.reports, 0],
        ['kpiEfficiency', totals.efficiency, 2],
        ['kpiStopRate', totals.stopRate, 2],
        ['kpiAverageMeters', totals.averageMeters, 2],
        ['kpiAverageDrillings', totals.averageDrillings, 2]
      ];
      kpis.forEach(([id, value, precision]) => {
        const node = $(id);
        node.textContent = numberFormat(precision).format(value);
        node.dataset.value = String(Math.round(value * 100) / 100);
      });
      this.renderDateChart();
      this.renderEquipmentChart();
      this.renderShiftChart();
      this.renderQualityChart();
      this.renderTable();
    },

    renderDateChart() {
      const groups = [...groupRecords(this.filtered, 'report_date')].sort(([a], [b]) => a.localeCompare(b));
      const points = groups.map(([date, records]) => ({ date, meters: sumBy(records, 'drilled_meters') }));
      const total = points.reduce((sum, point) => sum + point.meters, 0);
      $('trendSummary').textContent = `${points.length} fecha${points.length === 1 ? '' : 's'} · ${numberFormat(1).format(total)} m`;
      const { svg, width, height } = createChart($('dateChart'), `Evolución por fecha: ${points.map((point) => `${point.date}, ${point.meters} metros`).join('; ')}`, 275);
      const margin = { left: 48, right: 22, top: 24, bottom: 48 };
      const innerWidth = width - margin.left - margin.right;
      const innerHeight = height - margin.top - margin.bottom;
      const maximum = Math.max(...points.map((point) => point.meters), 1);
      for (let tick = 0; tick <= 4; tick += 1) {
        const y = margin.top + innerHeight - (innerHeight * tick / 4);
        addSvg(svg, 'line', { x1: margin.left, x2: width - margin.right, y1: y, y2: y, class: 'chart-gridline' });
        addSvg(svg, 'text', { x: margin.left - 8, y: y + 4, 'text-anchor': 'end', class: 'chart-axis' }, numberFormat(0).format(maximum * tick / 4));
      }
      const coordinates = points.map((point, index) => ({
        ...point,
        x: margin.left + (points.length === 1 ? innerWidth / 2 : innerWidth * index / (points.length - 1)),
        y: margin.top + innerHeight - (point.meters / maximum) * innerHeight
      }));
      if (coordinates.length > 1) {
        const area = `M ${coordinates[0].x} ${margin.top + innerHeight} L ${coordinates.map((point) => `${point.x} ${point.y}`).join(' L ')} L ${coordinates[coordinates.length - 1].x} ${margin.top + innerHeight} Z`;
        addSvg(svg, 'path', { d: area, fill: 'rgba(221,122,82,.12)', 'pointer-events': 'none' });
        addSvg(svg, 'polyline', { points: coordinates.map((point) => `${point.x},${point.y}`).join(' '), fill: 'none', stroke: 'var(--copper)', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'pointer-events': 'none' });
      }
      coordinates.forEach((point) => {
        const mark = addSvg(svg, 'circle', { cx: point.x, cy: point.y, r: 6, class: 'series-copper' });
        interactiveMark(mark, `${point.date}: ${numberFormat(1).format(point.meters)} metros perforados`);
        addSvg(svg, 'text', { x: point.x, y: height - 18, 'text-anchor': 'middle', class: 'chart-axis' }, point.date.slice(8, 10) + ' nov');
        addSvg(svg, 'text', { x: point.x, y: point.y - 11, 'text-anchor': 'middle', class: 'chart-value' }, numberFormat(1).format(point.meters));
      });
      addSvg(svg, 'text', { x: 14, y: 16, class: 'chart-axis' }, 'metros');
    },

    renderEquipmentChart() {
      const groups = [...groupRecords(this.filtered, 'equipment_id')].sort(([a], [b]) => a.localeCompare(b));
      const data = groups.map(([equipment, records]) => ({ equipment, meters: sumBy(records, 'drilled_meters'), reports: records.length }));
      const { svg, width, height } = createChart($('equipmentChart'), `Comparación por equipo: ${data.map((item) => `${item.equipment}, ${item.meters} metros`).join('; ')}`, 270);
      const maximum = Math.max(...data.map((item) => item.meters), 1);
      const left = 72;
      const right = 48;
      const lane = Math.min(64, (height - 48) / Math.max(data.length, 1));
      data.forEach((item, index) => {
        const y = 35 + index * lane;
        const barWidth = (width - left - right) * item.meters / maximum;
        addSvg(svg, 'text', { x: left - 10, y: y + 16, 'text-anchor': 'end', class: 'chart-label' }, item.equipment);
        addSvg(svg, 'rect', { x: left, y, width: width - left - right, height: 24, fill: 'rgba(251,247,241,.06)', rx: 3, 'pointer-events': 'none' });
        const bar = addSvg(svg, 'rect', { x: left, y, width: Math.max(barWidth, 2), height: 24, class: 'series-teal', rx: 3 });
        interactiveMark(bar, `${item.equipment}: ${numberFormat(1).format(item.meters)} metros en ${item.reports} reportes`);
        addSvg(svg, 'text', { x: Math.min(left + barWidth + 8, width - 42), y: y + 16, class: 'chart-value' }, numberFormat(1).format(item.meters));
      });
    },

    renderShiftChart() {
      const groups = [...groupRecords(this.filtered, 'shift')].sort(([a], [b]) => a.localeCompare(b));
      const data = groups.map(([shift, records]) => ({ shift, meters: sumBy(records, 'drilled_meters'), effective: sumBy(records, 'effective_hours') }));
      const { svg, width, height } = createChart($('shiftChart'), `Distribución por turno: ${data.map((item) => `${item.shift}, ${item.meters} metros y ${item.effective} horas efectivas`).join('; ')}`, 270);
      const maximumMeters = Math.max(...data.map((item) => item.meters), 1);
      const maximumEffective = Math.max(...data.map((item) => item.effective), 1);
      const left = 96;
      const right = 62;
      const available = width - left - right;
      data.forEach((item, index) => {
        const y = 38 + index * 98;
        addSvg(svg, 'text', { x: 12, y: y + 11, class: 'chart-label' }, item.shift === 'DIA' ? 'Día' : item.shift === 'NOCHE' ? 'Noche' : item.shift);
        addSvg(svg, 'text', { x: left - 8, y: y + 11, 'text-anchor': 'end', class: 'chart-axis' }, 'Metros');
        const meterBar = addSvg(svg, 'rect', { x: left, y, width: Math.max(2, available * item.meters / maximumMeters), height: 18, class: 'series-copper', rx: 3 });
        interactiveMark(meterBar, `${item.shift}: ${numberFormat(1).format(item.meters)} metros`);
        addSvg(svg, 'text', { x: width - right + 7, y: y + 13, class: 'chart-value' }, numberFormat(1).format(item.meters));
        addSvg(svg, 'text', { x: left - 8, y: y + 41, 'text-anchor': 'end', class: 'chart-axis' }, 'Horas');
        const hourBar = addSvg(svg, 'rect', { x: left, y: y + 30, width: Math.max(2, available * item.effective / maximumEffective), height: 18, class: 'series-gold', rx: 3 });
        interactiveMark(hourBar, `${item.shift}: ${numberFormat(1).format(item.effective)} horas efectivas`);
        addSvg(svg, 'text', { x: width - right + 7, y: y + 43, class: 'chart-value' }, numberFormat(1).format(item.effective));
      });
    },

    renderQualityChart() {
      const counts = dashboardStateOrder.map((state) => ({ state, label: dashboardStateLabels[state], count: this.filtered.filter((record) => record.data_state === state).length }));
      const container = $('qualityChart');
      const { svg, width } = createChart(container, `Calidad documental: ${counts.map((item) => `${item.label}, ${item.count}`).join('; ')}`, 270);
      const total = Math.max(this.filtered.length, 1);
      const colors = ['series-teal', 'series-copper', 'series-gold', 'series-muted'];
      let x = 18;
      const available = width - 36;
      counts.forEach((item, index) => {
        const segmentWidth = available * item.count / total;
        if (!segmentWidth) return;
        const segment = addSvg(svg, 'rect', { x, y: 48, width: segmentWidth, height: 34, class: colors[index] });
        interactiveMark(segment, `${item.label}: ${item.count} reportes`);
        if (segmentWidth > 30) addSvg(svg, 'text', { x: x + segmentWidth / 2, y: 70, 'text-anchor': 'middle', class: 'chart-value' }, String(item.count));
        x += segmentWidth;
      });
      addSvg(svg, 'text', { x: 18, y: 28, class: 'chart-label' }, `${this.filtered.length} reportes · un único estado por documento`);
      counts.forEach((item, index) => {
        const itemX = 20;
        const itemY = 118 + index * 34;
        addSvg(svg, 'rect', { x: itemX, y: itemY - 11, width: 10, height: 10, class: colors[index], rx: 2 });
        addSvg(svg, 'text', { x: itemX + 16, y: itemY - 2, class: 'chart-axis' }, `${item.label}: ${item.count}`);
      });
    },

    renderTable() {
      $('recordsCount').textContent = `${this.filtered.length} reportes`;
      $('dashboardRows').innerHTML = this.filtered
        .slice()
        .sort((a, b) => a.report_date.localeCompare(b.report_date) || a.report_id.localeCompare(b.report_id))
        .map((record) => `<tr><td>${record.report_id}</td><td>${record.report_date}</td><td>${record.equipment_id}</td><td>${record.shift === 'DIA' ? 'Día' : 'Noche'}</td><td>${numberFormat(1).format(record.drilled_meters)} m</td><td>${numberFormat(1).format(record.effective_hours)} h</td><td><span class="state-label ${record.data_state === 'CONFIRMED' ? '' : 'state-label--pending'}">${dashboardStateLabels[record.data_state]}</span></td></tr>`)
        .join('');
    }
  };

  const UI = {
    currentView: ['flow', 'exceptions', 'history'].includes(params.get('view')) ? params.get('view') : 'flow',
    format: 'json',
    idleTimer: 0,
    presentation: params.get('mode') === 'presentation',

    stateSnapshot() {
      return {
        scenario: scenarioEngine.current,
        fields: Number($('valueFields').textContent),
        rules: Number($('valueRules').textContent),
        exception: Number($('valueExceptions').textContent),
        decision: Number($('valueDecision').textContent),
        output: $('valueOutput').textContent
      };
    },

    render() {
      const progress = simulationEngine.progress;
      const phase = phaseAt(progress, simulationEngine.decision);
      document.body.dataset.phase = phase;
      $('demoProgress').style.width = `${progress * 100}%`;
      $('progressMarker').style.left = `${progress * 100}%`;
      this.renderControls();
      this.renderScenario();
      this.renderPipeline(phase);
      this.renderEngine(phase);
      this.renderFields(phase);
      this.renderRules(phase);
      this.renderReview(phase);
      this.renderIntegration(phase);
      this.renderValues(phase);
      $('commercialClose').hidden = phase !== 'complete';
    },

    renderControls() {
      $$('[data-speed]').forEach((button) => {
        const active = Number(button.dataset.speed) === simulationEngine.speed;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      $('pauseDemo').disabled = !simulationEngine.running;
      $('pauseDemo').setAttribute('aria-pressed', String(simulationEngine.paused));
      $('pauseDemo').textContent = simulationEngine.paused ? 'Continuar' : 'Pausa';
      $('runDemo').querySelector('span:last-child').textContent = simulationEngine.running && !simulationEngine.automatic ? 'Procesando' : 'Procesar documento';
      $('autoDemo').textContent = simulationEngine.running && simulationEngine.automatic ? 'Flujo en curso' : 'Reproducir flujo';
      $('previousStage').disabled = stageIndexFor(simulationEngine.progress, simulationEngine.decision) === 0;
      $('nextStage').disabled = stageIndexFor(simulationEngine.progress, simulationEngine.decision) === stageDefinitions.length - 1;
      $('skipResult').textContent = approvedDecision(simulationEngine.decision) ? 'Ver resultado' : 'Ir a la decisión';
      const phase = phaseAt(simulationEngine.progress, simulationEngine.decision);
      const copy = {
        ready: ['Documento listo', 'Explora las etapas o procesa el documento completo'],
        document: ['Documento reconocido', 'La fuente queda identificada antes de extraer información'],
        extraction: ['Campos identificados', 'Selecciona un campo para localizar su origen en el documento'],
        rules: ['Reglas aplicadas', 'Normalización, catálogos y controles mejoran la consistencia'],
        exception: ['Excepción detectada', 'Un campo incierto se deriva a revisión'],
        human: ['Decisión humana requerida', simulationEngine.decision === 'defer' ? 'Pendiente: la integración permanece bloqueada' : 'Confirma, corrige o deja pendiente la propuesta'],
        traceability: ['Trazabilidad registrada', simulationEngine.humanSimulated ? 'Decisión humana simulada · modo presentación' : 'Fuente, regla y acción quedan vinculadas'],
        result: ['Salida preparada', 'El dato estructurado puede reutilizarse en análisis o integración'],
        complete: ['Recorrido completado', 'La salida conserva el origen y la decisión humana']
      }[phase];
      $('simulationState').textContent = copy[0];
      $('simulationHint').textContent = copy[1];
    },

    renderScenario() {
      const data = scenarioEngine.data;
      $('paperTitle').textContent = `${data.title} · 01 diciembre 2026`;
      $('sourceShift').textContent = data.fields.shift;
      $('sourceArea').textContent = data.fields.area;
      $('sourceAsset').textContent = data.fields.asset;
      $('sourceState').textContent = data.fields.state;
      $('sourceObservation').textContent = data.source;
      $('signalTemplate').textContent = simulationEngine.progress < .18 ? 'Pendiente' : data.template;
    },

    renderPipeline(phase) {
      const activeIndex = stageIndexFor(simulationEngine.progress, simulationEngine.decision);
      $$('.pipeline li').forEach((item, index) => {
        item.classList.toggle('is-active', index === activeIndex);
        item.classList.toggle('is-complete', index < activeIndex);
        const button = item.querySelector('button');
        if (button) button.setAttribute('aria-current', index === activeIndex ? 'step' : 'false');
      });
      $('documentPreview').classList.toggle('is-scanning', ['document', 'extraction', 'rules'].includes(phase) && simulationEngine.running);
    },

    renderEngine(phase) {
      const progress = simulationEngine.progress;
      const fields = progress < .22 ? 0 : progress < .34 ? 4 : progress < .45 ? 8 : 12;
      const rules = progress < .48 ? 0 : progress < .55 ? 3 : 6;
      const state = {
        ready: 'En espera',
        document: 'Capturando',
        extraction: 'Extrayendo',
        rules: 'Aplicando reglas',
        exception: 'Excepción derivada',
        human: 'Esperando decisión',
        traceability: 'Trazando',
        result: 'Preparando salida',
        complete: 'Completado'
      }[phase];
      $('engineState').innerHTML = `<i></i> ${state}`;
      $('signalDocument').textContent = progress < .08 ? 'Detectado' : 'Capturado';
      $('signalFields').textContent = `${fields} / 12`;
      $('signalRules').textContent = `${rules} / 6`;
      $('documentStatus').textContent = phase === 'complete' ? 'Procesado' : phase === 'ready' ? 'Listo para procesar' : 'En procesamiento';
      const logs = [
        ['00:00', 'Documento recibido en bandeja'],
        ['00:02', 'Plantilla identificada'],
        ['00:05', '12 campos localizados'],
        ['00:07', '6 reglas aplicadas'],
        ['00:09', '1 excepción derivada'],
        ['00:12', 'Validación humana registrada'],
        ['00:14', 'Salida estructurada preparada']
      ];
      const visibleCount = { ready: 1, document: 2, extraction: 3, rules: 4, exception: 5, human: 5, traceability: 6, result: 7, complete: 7 }[phase];
      $('engineLog').innerHTML = logs.slice(0, visibleCount).map(([time, text]) => `<p><time>${time}</time><span>${text}</span></p>`).join('');
    },

    renderFields() {
      const data = scenarioEngine.data;
      const progress = simulationEngine.progress;
      const values = [
        ['turno', 'fieldShift', data.fields.shift],
        ['area', 'fieldArea', data.fields.area],
        ['equipo', 'fieldAsset', data.fields.asset],
        ['estado', 'fieldState', data.fields.state],
        ['detencion', 'fieldDowntime', data.fields.downtime],
        ['observacion', 'fieldObservation', simulationEngine.decision === 'correct' ? 'Requiere clasificación' : data.fields.observation]
      ];
      const count = progress < .22 ? 0 : progress < .34 ? 4 : progress < .45 ? 8 : 12;
      values.forEach(([key, id, value], index) => {
        const show = count > index * 2;
        $(id).textContent = show ? value : '—';
        const row = document.querySelector(`[data-field-row="${key}"]`);
        row.classList.toggle('is-filled', show);
        row.classList.toggle('is-review', key === 'observacion' && count === 12 && !approvedDecision(simulationEngine.decision));
        row.setAttribute('aria-disabled', String(!show));
      });
      $('outputState').textContent = `${count} / 12`;
      $('fieldFooter').textContent = count === 0 ? 'Esperando documento' : count < 12 ? 'Extracción en curso' : approvedDecision(simulationEngine.decision) ? '12 campos listos' : '11 campos listos · 1 en revisión';
      $('observationControl').textContent = approvedDecision(simulationEngine.decision) ? 'Validado' : simulationEngine.decision === 'defer' ? 'Pendiente' : 'Revisión';
    },

    renderRules(phase) {
      $('ruleStory').hidden = !['rules', 'exception', 'human', 'traceability', 'result', 'complete'].includes(phase);
    },

    renderReview(phase) {
      const visible = ['exception', 'human', 'traceability', 'result', 'complete'].includes(phase);
      $('exceptionReview').hidden = !visible;
      const accepted = approvedDecision(simulationEngine.decision);
      $('exceptionCount').textContent = visible && !accepted ? '1' : '0';
      $('exceptionStatus').textContent = accepted ? 'Validado' : simulationEngine.decision === 'defer' ? 'Pendiente' : 'En revisión';
      $('historyActor').textContent = accepted ? (simulationEngine.humanSimulated ? 'Decisión simulada' : 'Equipo operacional') : 'Pendiente';
      $('historyStatus').textContent = accepted ? 'Completado' : 'En revisión';
      $('reviewStatus').innerHTML = accepted ? '<i></i> Decisión registrada' : simulationEngine.decision === 'defer' ? '<i></i> Pendiente · integración bloqueada' : '<i></i> Revisión pendiente';
      $('reviewStatus').classList.toggle('is-blocked', simulationEngine.decision === 'defer');
      const outcome = $('reviewOutcome');
      if (!simulationEngine.decision) {
        outcome.hidden = true;
      } else {
        outcome.hidden = false;
        outcome.className = `review-outcome ${simulationEngine.decision === 'defer' ? 'is-pending' : 'is-approved'}`;
        outcome.textContent = simulationEngine.decision === 'confirm'
          ? 'Confirmado: el valor propuesto se registra y la integración queda habilitada.'
          : simulationEngine.decision === 'correct'
            ? 'Corregido: se conserva el valor original y se registra una nueva versión antes de integrar.'
            : 'Pendiente: el registro permanece en revisión y no se prepara una salida de integración.';
      }
      $('momentCta').hidden = !accepted;
    },

    renderIntegration(phase) {
      const visible = ['traceability', 'result', 'complete'].includes(phase) && approvedDecision(simulationEngine.decision);
      $('integrationPanel').hidden = !visible;
      if (!visible) return;
      $('structuredOutput').textContent = outputFor(this.format);
      $('traceDecision').textContent = simulationEngine.humanSimulated
        ? 'Confirmación humana simulada para la presentación'
        : simulationEngine.decision === 'correct'
          ? 'Corrección humana · versión 2'
          : 'Campo confirmado por una persona';
    },

    renderValues(phase) {
      const progress = simulationEngine.progress;
      $('valueFields').textContent = progress < .22 ? '0' : progress < .34 ? '4' : progress < .45 ? '8' : '12';
      $('valueRules').textContent = progress < .48 ? '0' : progress < .55 ? '3' : '6';
      $('valueExceptions').textContent = ['exception', 'human', 'traceability', 'result', 'complete'].includes(phase) ? '1' : '0';
      $('valueDecision').textContent = approvedDecision(simulationEngine.decision) ? '1' : '0';
      $('valueOutput').textContent = ['traceability', 'result', 'complete'].includes(phase) && approvedDecision(simulationEngine.decision) ? 'JSON' : '—';
    },

    highlightSource(key) {
      const row = document.querySelector(`[data-source-link="${key}"]`) || document.querySelector(`[data-field-row="${key}"]`);
      if (row && row.getAttribute('aria-disabled') === 'true') return;
      $$('[data-source-key]').forEach((node) => node.classList.remove('is-source-active'));
      $$('[data-source-link]').forEach((node) => node.classList.remove('is-source-active'));
      const sourceKey = row?.dataset.sourceLink || key;
      const source = document.querySelector(`[data-source-key="${sourceKey}"]`);
      if (source) source.classList.add('is-source-active');
      $$('[data-source-link]').filter((node) => node.dataset.sourceLink === sourceKey).forEach((node) => node.classList.add('is-source-active'));
      const labels = { turno: 'Turno', area: 'Área', equipo: 'Equipo', estado: 'Estado', observacion: 'Observación y detención' };
      $('sourceHint').textContent = `${labels[sourceKey] || 'Campo'} localizado en la fuente original.`;
      track('industrial_demo_source_highlight', { field: sourceKey, scenario: scenarioEngine.current });
    },

    setView(view, { update = true, scroll = true, focus = true, replace = false } = {}) {
      if (!['flow', 'exceptions', 'history'].includes(view)) return;
      this.currentView = view;
      document.body.dataset.view = view;
      $$('[data-view-panel]').forEach((panel) => {
        const active = panel.dataset.viewPanel === view;
        panel.hidden = !active;
        panel.classList.toggle('is-active', active);
      });
      $$('.topbar nav [data-view]').forEach((button) => {
        const active = button.dataset.view === view;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      if (update) this.updateUrl({ replace });
      if (!scroll) return;
      if (view === 'flow') {
        setTimeout(() => scrollToTarget('#technologyExperience', { focus }), reducedMotion ? 0 : 80);
        return;
      }
      scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      const focusHeading = () => {
        const heading = $(view === 'exceptions' ? 'exceptionsTitle' : 'historyTitle');
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      };
      if (focus && reducedMotion) focusHeading();
      else if (focus) setTimeout(focusHeading, 320);
    },

    updateUrl({ replace = true } = {}) {
      const url = new URL(location.href);
      if (this.currentView === 'flow') url.searchParams.delete('view');
      else url.searchParams.set('view', this.currentView);
      if (scenarioEngine.current === 'shift-report') url.searchParams.delete('scenario');
      else url.searchParams.set('scenario', scenarioEngine.current);
      url.hash = '';
      history[replace ? 'replaceState' : 'pushState']({ view: this.currentView, scenario: scenarioEngine.current }, '', `${url.pathname}${url.search}`);
    },

    resetIdle() {
      clearTimeout(this.idleTimer);
      if (simulationEngine.running || this.currentView !== 'flow' || this.presentation) return;
      this.idleTimer = setTimeout(() => {
        if (!simulationEngine.running) $('attractMode').hidden = false;
      }, 45000);
    }
  };

  $('scenarioSelect').addEventListener('change', (event) => scenarioEngine.select(event.target.value));
  $('runDemo').addEventListener('click', () => simulationEngine.start({ automatic: false, fromStart: true }));
  $('autoDemo').addEventListener('click', () => simulationEngine.start({ automatic: true, fromStart: true }));
  $('pauseDemo').addEventListener('click', () => simulationEngine.pause());
  $('resetDemo').addEventListener('click', () => simulationEngine.reset());
  $('previousStage').addEventListener('click', () => simulationEngine.previousStage());
  $('nextStage').addEventListener('click', () => simulationEngine.nextStage());
  $('skipResult').addEventListener('click', () => simulationEngine.skipToResult());
  $('exploreTechnology').addEventListener('click', (event) => {
    event.preventDefault();
    if (simulationEngine.progress === 0) simulationEngine.goToStage(0, { scroll: false });
    scrollToTarget('#technologyExperience', { focus: true, updateHash: true });
  });

  $$('[data-speed]').forEach((button) => button.addEventListener('click', () => simulationEngine.setSpeed(button.dataset.speed)));
  $$('[data-stage]').forEach((button) => button.addEventListener('click', () => simulationEngine.goToStage(stageDefinitions.findIndex((stage) => stage.key === button.dataset.stage))));
  $$('.topbar nav [data-view]').forEach((button) => button.addEventListener('click', () => UI.setView(button.dataset.view)));
  $$('[data-return-flow]').forEach((button) => button.addEventListener('click', () => UI.setView('flow')));
  $$('[data-review]').forEach((button) => button.addEventListener('click', () => simulationEngine.review(button.dataset.review)));
  $('viewOperationalIntelligence').addEventListener('click', (event) => {
    event.preventDefault();
    scrollToTarget('#operationalIntelligence', { focus: true, updateHash: true });
  });
  $$('[data-audience]').forEach((button) => button.addEventListener('click', () => {
    $$('[data-audience]').forEach((node) => {
      const active = node === button;
      node.classList.toggle('is-active', active);
      node.setAttribute('aria-pressed', String(active));
    });
    $('audienceMessage').innerHTML = audienceProfiles[button.dataset.audience];
    track('industrial_demo_audience', { audience: button.dataset.audience });
  }));

  $$('[data-source-link]').forEach((row) => {
    const activate = () => UI.highlightSource(row.dataset.sourceLink);
    row.addEventListener('click', activate);
    row.addEventListener('focus', activate);
    row.addEventListener('pointerenter', activate);
    row.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
  });

  $$('[data-copy-email]').forEach((button) => button.addEventListener('click', async () => {
    const original = 'Copiar correo';
    try {
      await copyText('contacto@vitairos.com');
      button.textContent = 'Correo copiado';
      button.dataset.copyState = 'success';
      toast('Correo corporativo copiado.');
      track('industrial_demo_contact_copy', { success: true, scenario: scenarioEngine.current });
      setTimeout(() => {
        button.textContent = original;
        delete button.dataset.copyState;
      }, 2400);
    } catch {
      toast('No pudimos copiarlo. Usa contacto@vitairos.com.');
      track('industrial_demo_contact_copy', { success: false, scenario: scenarioEngine.current });
    }
  }));

  $('showFields').addEventListener('click', () => {
    const expanded = $('showFields').getAttribute('aria-expanded') === 'true';
    $('showFields').setAttribute('aria-expanded', String(!expanded));
    $('moreFields').hidden = expanded;
  });

  $$('[data-format]').forEach((button) => button.addEventListener('click', () => {
    UI.format = button.dataset.format;
    $$('[data-format]').forEach((node) => node.classList.toggle('is-active', node === button));
    $('structuredOutput').textContent = outputFor(UI.format);
  }));

  $('copyOutput').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(outputFor(UI.format));
      toast('Muestra copiada.');
    } catch {
      toast('La muestra está visible para copiar manualmente.');
    }
  });

  $('downloadSample').addEventListener('click', () => {
    const blob = new Blob([outputFor('json')], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'vitairos-demo-output.json';
    anchor.click();
    URL.revokeObjectURL(url);
    toast('JSON demostrativo preparado.');
  });

  $('attractStart').addEventListener('click', () => {
    $('attractMode').hidden = true;
    simulationEngine.start({ automatic: true, fromStart: true });
  });
  $('attractClose').addEventListener('click', () => {
    $('attractMode').hidden = true;
    UI.resetIdle();
  });
  $('replayDemo').addEventListener('click', () => {
    simulationEngine.start({ automatic: true, fromStart: true });
    scrollToTarget('#technologyExperience', { focus: true, updateHash: true });
  });

  ['filterEquipment', 'filterShift', 'filterState'].forEach((id) => $(id).addEventListener('change', () => dashboardEngine.applyFilters()));
  ['filterDateFrom', 'filterDateTo'].forEach((id) => $(id).addEventListener('input', () => dashboardEngine.applyFilters()));
  $('resetDashboardFilters').addEventListener('click', () => dashboardEngine.reset());
  let dashboardResizeTimer = 0;
  addEventListener('resize', () => {
    clearTimeout(dashboardResizeTimer);
    dashboardResizeTimer = setTimeout(() => {
      if (dashboardEngine.filtered.length) dashboardEngine.render();
    }, 120);
  }, { passive: true });
  addEventListener('popstate', () => {
    const next = new URL(location.href);
    const view = ['exceptions', 'history'].includes(next.searchParams.get('view')) ? next.searchParams.get('view') : 'flow';
    const scenario = demoData.scenarios[next.searchParams.get('scenario')] ? next.searchParams.get('scenario') : 'shift-report';
    if (scenario !== scenarioEngine.current) scenarioEngine.select(scenario, { track: false, announce: false, update: false });
    UI.setView(view, { update: false, scroll: true, focus: true });
    if (next.hash === '#operationalIntelligence') setTimeout(() => scrollToTarget('#operationalIntelligence', { focus: true }), 0);
    if (next.hash === '#technologyExperience') setTimeout(() => scrollToTarget('#technologyExperience', { focus: true }), 0);
  });

  $$('[data-track]').forEach((node) => node.addEventListener('click', () => track(node.dataset.track, {
    scenario: scenarioEngine.current,
    location: node.dataset.trackLocation || 'experience'
  })));
  ['pointerdown', 'keydown', 'scroll'].forEach((event) => addEventListener(event, () => UI.resetIdle(), { passive: true }));

  document.body.classList.toggle('is-presentation', UI.presentation);
  $('scenarioSelect').value = scenarioEngine.current;
  UI.setView(UI.currentView, { update: false, scroll: false, focus: false });
  UI.render();
  dashboardEngine.ready = dashboardEngine.init().catch((error) => {
    $('dashboardStatus').textContent = 'No fue posible cargar el histórico sintético local.';
    $('dashboardEmpty').hidden = false;
    $('dashboardEmpty').querySelector('strong').textContent = 'Dashboard temporalmente no disponible.';
    console.error(error);
    return null;
  });
  UI.resetIdle();
  if (params.get('attract') === '1') $('attractMode').hidden = false;
  track('industrial_demo_open', { view: UI.currentView, scenario: scenarioEngine.current, presentation: UI.presentation, version: 4 });
  if (UI.presentation) {
    track('industrial_demo_presentation', { scenario: scenarioEngine.current });
    setTimeout(() => simulationEngine.start({ automatic: true, fromStart: true }), reducedMotion ? 50 : 900);
  }

  window.__industrialDemo = Object.freeze({
    demoData,
    scenarioEngine,
    simulationEngine,
    dashboardEngine,
    UI,
    setProgress: (progress, options) => simulationEngine.setProgress(progress, options),
    startAutomatic: () => simulationEngine.start({ automatic: true, fromStart: true }),
    reset: () => simulationEngine.reset(),
    confirm: () => simulationEngine.review('confirm'),
    correct: () => simulationEngine.review('correct'),
    defer: () => simulationEngine.review('defer'),
    goToStage: (index) => simulationEngine.goToStage(index)
  });
})();
