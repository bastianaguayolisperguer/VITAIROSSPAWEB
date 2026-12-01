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

  const scrollToTarget = (selector) => {
    const node = document.querySelector(selector);
    if (!node) return;
    const offset = innerWidth <= 768 ? 12 : 86;
    scrollTo({ top: node.getBoundingClientRect().top + scrollY - offset, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const scenarioEngine = {
    current: demoData.scenarios[params.get('scenario')] ? params.get('scenario') : 'shift-report',
    get data() { return demoData.scenarios[this.current]; },
    select(key, options = {}) {
      if (!demoData.scenarios[key]) return;
      this.current = key;
      $('scenarioSelect').value = key;
      simulationEngine.reset({ keepScenario: true, announce: false });
      UI.updateUrl();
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

    setView(view, { update = true } = {}) {
      if (!['flow', 'exceptions', 'history'].includes(view)) return;
      this.currentView = view;
      document.body.dataset.view = view;
      $$('[data-view-panel]').forEach((panel) => {
        const active = panel.dataset.viewPanel === view;
        panel.hidden = !active;
        panel.classList.toggle('is-active', active);
      });
      $$('[data-view]').forEach((button) => {
        const active = button.dataset.view === view;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      if (update) this.updateUrl();
      scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
    },

    updateUrl() {
      const url = new URL(location.href);
      if (this.currentView === 'flow') url.searchParams.delete('view');
      else url.searchParams.set('view', this.currentView);
      if (scenarioEngine.current === 'shift-report') url.searchParams.delete('scenario');
      else url.searchParams.set('scenario', scenarioEngine.current);
      history.replaceState({}, '', `${url.pathname}${url.search}`);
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
  $('exploreTechnology').addEventListener('click', () => {
    if (simulationEngine.progress === 0) simulationEngine.goToStage(0, { scroll: false });
  });

  $$('[data-speed]').forEach((button) => button.addEventListener('click', () => simulationEngine.setSpeed(button.dataset.speed)));
  $$('[data-stage]').forEach((button) => button.addEventListener('click', () => simulationEngine.goToStage(stageDefinitions.findIndex((stage) => stage.key === button.dataset.stage))));
  $$('[data-view]').forEach((button) => button.addEventListener('click', () => UI.setView(button.dataset.view)));
  $$('[data-return-flow]').forEach((button) => button.addEventListener('click', () => UI.setView('flow')));
  $$('[data-review]').forEach((button) => button.addEventListener('click', () => simulationEngine.review(button.dataset.review)));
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
    scrollToTarget('#technologyExperience');
  });

  $$('[data-track]').forEach((node) => node.addEventListener('click', () => track(node.dataset.track, {
    scenario: scenarioEngine.current,
    location: node.dataset.trackLocation || 'experience'
  })));
  ['pointerdown', 'keydown', 'scroll'].forEach((event) => addEventListener(event, () => UI.resetIdle(), { passive: true }));

  document.body.classList.toggle('is-presentation', UI.presentation);
  $('scenarioSelect').value = scenarioEngine.current;
  UI.setView(UI.currentView, { update: false });
  UI.render();
  UI.resetIdle();
  if (params.get('attract') === '1') $('attractMode').hidden = false;
  track('industrial_demo_open', { view: UI.currentView, scenario: scenarioEngine.current, presentation: UI.presentation, version: 3 });
  if (UI.presentation) {
    track('industrial_demo_presentation', { scenario: scenarioEngine.current });
    setTimeout(() => simulationEngine.start({ automatic: true, fromStart: true }), reducedMotion ? 50 : 900);
  }

  window.__industrialDemo = Object.freeze({
    demoData,
    scenarioEngine,
    simulationEngine,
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
