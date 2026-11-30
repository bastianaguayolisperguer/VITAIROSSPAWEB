(() => {
  const doc = document;
  const body = doc.body;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(window.location.search);

  const viewButtons = Array.from(doc.querySelectorAll('[data-view]'));
  const scenarioSelect = doc.getElementById('scenarioSelect');
  const presentationToggle = doc.getElementById('presentationToggle');
  const presentationLabel = doc.getElementById('presentationLabel');
  const guidedStart = doc.getElementById('guidedStart');
  const guidedPanel = doc.getElementById('guidedPanel');
  const guidedClose = doc.getElementById('guidedClose');
  const guidedNext = doc.getElementById('guidedNext');
  const guidedProgress = doc.getElementById('guidedProgress');
  const demoComplete = doc.getElementById('demoComplete');
  const restartDemo = doc.getElementById('restartDemo');
  const demoWorkspace = doc.getElementById('demoWorkspace');
  const decisionResult = doc.getElementById('decisionResult');
  const activityTimeline = doc.getElementById('activityTimeline');
  const trendBars = doc.getElementById('trendBars');

  const views = {
    operation: {
      eyebrow: 'VISIBILIDAD OPERACIONAL',
      title: 'Predio demo · Gestión hídrica',
      description: 'Estado consolidado de sectores, programación y eventos.',
      fieldTitle: 'Mapa operacional'
    },
    alerts: {
      eyebrow: 'EVENTOS PARA REVISAR',
      title: 'Alertas con contexto operacional',
      description: 'Prioriza señales y revisa el contexto antes de actuar.',
      fieldTitle: 'Sectores con atención requerida'
    },
    traceability: {
      eyebrow: 'TRAZABILIDAD',
      title: 'Historial de eventos y decisiones',
      description: 'Mantén una secuencia compartida de lo que ocurrió y cuándo.',
      fieldTitle: 'Contexto histórico del predio'
    }
  };

  const scenarios = {
    baseline: {
      active: '03', alerts: '02', time: '08:42', badge: '2',
      summary: 'El sector S1 registra una duración fuera del rango configurado.',
      sector: 'S1', start: '07:10', deviation: '+18 min',
      prompt: 'Revisar programación y confirmar condición en terreno.',
      trendLabel: 'duración relativa', bars: [31, 38, 44, 42, 51, 58, 61, 82],
      states: { N1: ['active', 'Riego activo'], N2: ['scheduled', 'Programado'], C1: ['active', 'Riego activo'], C2: ['', 'Disponible'], S1: ['review', 'Revisar'], S2: ['', 'Disponible'] },
      timeline: [
        ['06:40', 'Inicio registrado', 'Sector N1'],
        ['07:10', 'Evento operacional', 'Sector S1'],
        ['08:25', 'Siguiente programación', 'Sector N2']
      ]
    },
    'water-stress': {
      active: '02', alerts: '03', time: '09:06', badge: '3',
      summary: 'N2 combina una programación pendiente con señales compatibles con estrés hídrico.',
      sector: 'N2', start: '08:25', deviation: 'Prioridad alta',
      prompt: 'Contrastar el contexto disponible y validar la condición del sector.',
      trendLabel: 'señal de estrés simulada', bars: [24, 29, 37, 45, 52, 65, 76, 89],
      states: { N1: ['active', 'Riego activo'], N2: ['review', 'Estrés simulado'], C1: ['active', 'Riego activo'], C2: ['', 'Disponible'], S1: ['review', 'Revisar'], S2: ['scheduled', 'Programado'] },
      timeline: [
        ['07:32', 'Señal en aumento', 'Sector N2'],
        ['08:25', 'Riego pendiente', 'Programación N2'],
        ['09:06', 'Revisión priorizada', 'Requiere validación']
      ]
    },
    'pressure-drop': {
      active: '02', alerts: '02', time: '10:18', badge: '2',
      summary: 'C1 presenta una desviación sostenida respecto del rango de presión configurado.',
      sector: 'C1', start: '09:44', deviation: '-14 %',
      prompt: 'Revisar infraestructura asociada y confirmar continuidad del evento.',
      trendLabel: 'presión relativa', bars: [82, 79, 76, 72, 65, 58, 51, 43],
      states: { N1: ['active', 'Riego activo'], N2: ['scheduled', 'Programado'], C1: ['review', 'Presión baja'], C2: ['', 'Disponible'], S1: ['', 'Disponible'], S2: ['active', 'Riego activo'] },
      timeline: [
        ['09:44', 'Desviación inicial', 'Sector C1'],
        ['10:02', 'Evento sostenido', 'Umbral configurado'],
        ['10:18', 'Revisión requerida', 'Infraestructura C1']
      ]
    },
    'schedule-gap': {
      active: '01', alerts: '02', time: '11:30', badge: '2',
      summary: 'S2 no registra actividad dentro de la ventana programada para el escenario.',
      sector: 'S2', start: '10:45', deviation: '+45 min',
      prompt: 'Validar la programación y registrar el motivo de la diferencia.',
      trendLabel: 'cumplimiento de ventana', bars: [74, 77, 72, 79, 75, 68, 49, 31],
      states: { N1: ['active', 'Riego activo'], N2: ['', 'Disponible'], C1: ['scheduled', 'Programado'], C2: ['', 'Disponible'], S1: ['', 'Disponible'], S2: ['review', 'Sin actividad'] },
      timeline: [
        ['10:45', 'Ventana programada', 'Sector S2'],
        ['11:10', 'Actividad no registrada', 'Seguimiento automático'],
        ['11:30', 'Evento escalado', 'Requiere contexto']
      ]
    }
  };

  const guidedSteps = [
    {
      view: 'operation',
      title: 'Observa la operación completa.',
      text: 'La primera vista reúne actividad, programación y eventos en un mismo contexto.'
    },
    {
      view: 'alerts',
      title: 'Prioriza lo que necesita atención.',
      text: 'Las alertas no deciden por el equipo: organizan señales y contexto para una revisión humana.'
    },
    {
      view: 'alerts', scenario: 'water-stress',
      title: 'Cambia el escenario sin perder contexto.',
      text: 'La experiencia adapta indicadores, sectores y eventos a una situación operacional simulada.'
    },
    {
      view: 'traceability',
      title: 'Conserva la secuencia de la decisión.',
      text: 'Eventos y acciones quedan disponibles para seguimiento, coordinación y aprendizaje operacional.'
    }
  ];

  let currentView = 'operation';
  let currentScenario = 'baseline';
  let guidedIndex = 0;
  let presentationMode = false;

  const setText = (id, value) => {
    const node = doc.getElementById(id);
    if (node) node.textContent = value;
  };

  const track = (event, detail = {}) => {
    const payload = { event, page_section: 'agro_demo', ...detail };
    if (Array.isArray(window.dataLayer)) window.dataLayer.push(payload);
    window.dispatchEvent(new CustomEvent('vitairos:analytics', { detail: payload }));
  };

  const syncUrl = () => {
    const next = new URL(window.location.href);
    if (currentView === 'operation') next.searchParams.delete('view');
    else next.searchParams.set('view', currentView);
    if (currentScenario === 'baseline') next.searchParams.delete('scenario');
    else next.searchParams.set('scenario', currentScenario);
    if (presentationMode) next.searchParams.set('mode', 'presentation');
    else next.searchParams.delete('mode');
    window.history.replaceState({}, '', `${next.pathname}${next.search}${next.hash}`);
  };

  const renderTimeline = (items) => {
    if (!activityTimeline) return;
    activityTimeline.replaceChildren(...items.map(([time, title, detail]) => {
      const article = doc.createElement('article');
      const timeNode = doc.createElement('time');
      const strong = doc.createElement('strong');
      const span = doc.createElement('span');
      timeNode.textContent = time;
      strong.textContent = title;
      span.textContent = detail;
      article.append(timeNode, strong, span);
      return article;
    }));
  };

  const renderBars = (bars) => {
    if (!trendBars) return;
    trendBars.replaceChildren(...bars.map((height) => {
      const bar = doc.createElement('i');
      bar.style.setProperty('--bar-height', `${height}%`);
      return bar;
    }));
  };

  const renderSectors = (states) => {
    doc.querySelectorAll('[data-sector]').forEach((sector) => {
      const key = sector.dataset.sector;
      const [state, label] = states[key] || ['', 'Disponible'];
      sector.classList.remove('is-active', 'is-scheduled', 'is-review', 'is-selected');
      if (state) sector.classList.add(`is-${state}`);
      const labelNode = sector.querySelector('span');
      if (labelNode) labelNode.textContent = label;
      sector.setAttribute('aria-label', `${key}: ${label}`);
    });
  };

  const applyScenario = (key, options = {}) => {
    const scenario = scenarios[key] || scenarios.baseline;
    currentScenario = scenarios[key] ? key : 'baseline';
    if (scenarioSelect) scenarioSelect.value = currentScenario;

    body.classList.add('is-switching');
    window.setTimeout(() => {
      setText('metricActive', scenario.active);
      setText('metricAlerts', scenario.alerts);
      setText('metricTime', scenario.time);
      setText('alertBadge', scenario.badge);
      setText('insightSummary', scenario.summary);
      setText('insightSector', scenario.sector);
      setText('insightStart', scenario.start);
      setText('insightDeviation', scenario.deviation);
      setText('decisionPrompt', scenario.prompt);
      setText('trendLabel', scenario.trendLabel);
      renderBars(scenario.bars);
      renderTimeline(scenario.timeline);
      renderSectors(scenario.states);
      if (decisionResult) decisionResult.hidden = true;
      body.classList.remove('is-switching');
    }, reducedMotion ? 0 : 120);

    if (options.sync !== false) syncUrl();
    if (options.track !== false) track('agro_demo_scenario', { scenario: currentScenario });
  };

  const activateView = (key, options = {}) => {
    const view = views[key] || views.operation;
    currentView = views[key] ? key : 'operation';
    setText('workspaceEyebrow', view.eyebrow);
    setText('workspaceTitle', view.title);
    setText('workspaceDescription', view.description);
    setText('fieldTitle', view.fieldTitle);

    viewButtons.forEach((button) => {
      const selected = button.dataset.view === currentView;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    const panel = doc.getElementById('workspacePanel');
    const activeButton = viewButtons.find((button) => button.dataset.view === currentView);
    if (panel && activeButton) panel.setAttribute('aria-labelledby', activeButton.id);
    body.dataset.view = currentView;
    if (currentView === 'alerts') doc.querySelector(`[data-sector="${scenarios[currentScenario].sector}"]`)?.classList.add('is-selected');

    if (options.focus) activeButton?.focus();
    if (options.sync !== false) syncUrl();
    if (options.track !== false) track('agro_demo_view', { view: currentView });
  };

  const setPresentation = (enabled, options = {}) => {
    presentationMode = Boolean(enabled);
    body.classList.toggle('is-presentation', presentationMode);
    presentationToggle?.setAttribute('aria-pressed', String(presentationMode));
    if (presentationLabel) presentationLabel.textContent = presentationMode ? 'Salir presentación' : 'Modo presentación';
    if (options.sync !== false) syncUrl();
    if (options.track !== false) track('agro_demo_presentation', { state: presentationMode ? 'open' : 'closed' });
  };

  const renderGuidedStep = () => {
    const step = guidedSteps[guidedIndex];
    activateView(step.view, { track: false });
    if (step.scenario) applyScenario(step.scenario, { track: true });
    setText('guidedStepLabel', `PASO ${guidedIndex + 1} DE ${guidedSteps.length}`);
    setText('guidedTitle', step.title);
    setText('guidedText', step.text);
    if (guidedProgress) guidedProgress.style.width = `${((guidedIndex + 1) / guidedSteps.length) * 100}%`;
    if (guidedNext) guidedNext.textContent = guidedIndex === guidedSteps.length - 1 ? 'Finalizar recorrido' : 'Siguiente';
  };

  const startGuided = () => {
    guidedIndex = 0;
    if (guidedPanel) guidedPanel.hidden = false;
    renderGuidedStep();
    demoWorkspace?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    track('agro_demo_guided_start');
  };

  const closeGuided = () => {
    if (guidedPanel) guidedPanel.hidden = true;
  };

  const completeGuided = () => {
    closeGuided();
    if (demoComplete) demoComplete.hidden = false;
    track('agro_demo_complete', { scenario: currentScenario, view: currentView });
    doc.getElementById('completeTitle')?.focus({ preventScroll: true });
  };

  viewButtons.forEach((button, index) => {
    button.addEventListener('click', () => activateView(button.dataset.view));
    button.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      let nextIndex = index;
      if (['ArrowRight', 'ArrowDown'].includes(event.key)) nextIndex = (index + 1) % viewButtons.length;
      if (['ArrowLeft', 'ArrowUp'].includes(event.key)) nextIndex = (index - 1 + viewButtons.length) % viewButtons.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = viewButtons.length - 1;
      activateView(viewButtons[nextIndex].dataset.view, { focus: true });
    });
  });

  scenarioSelect?.addEventListener('change', () => applyScenario(scenarioSelect.value));
  presentationToggle?.addEventListener('click', () => setPresentation(!presentationMode));
  guidedStart?.addEventListener('click', startGuided);
  guidedClose?.addEventListener('click', closeGuided);
  guidedNext?.addEventListener('click', () => {
    if (guidedIndex >= guidedSteps.length - 1) {
      completeGuided();
      return;
    }
    guidedIndex += 1;
    renderGuidedStep();
  });

  doc.querySelectorAll('[data-sector]').forEach((sector) => {
    sector.addEventListener('click', () => {
      doc.querySelectorAll('[data-sector]').forEach((node) => node.classList.remove('is-selected'));
      sector.classList.add('is-selected');
      setText('insightSector', sector.dataset.sector);
      setText('insightTitle', `Contexto del sector ${sector.dataset.sector}`);
    });
  });

  doc.querySelectorAll('[data-decision]').forEach((button) => {
    button.addEventListener('click', () => {
      const labels = {
        'field-check': 'Validación en terreno registrada para seguimiento.',
        'schedule-review': 'Revisión de programación registrada para seguimiento.'
      };
      if (decisionResult) {
        decisionResult.textContent = labels[button.dataset.decision] || 'Decisión registrada para seguimiento.';
        decisionResult.hidden = false;
      }
      track('agro_demo_decision', { decision: button.dataset.decision, scenario: currentScenario, sector: doc.getElementById('insightSector')?.textContent });
    });
  });

  doc.querySelectorAll('[data-track]').forEach((link) => {
    link.addEventListener('click', () => track(link.dataset.track, { destination: link.getAttribute('href') }));
  });

  restartDemo?.addEventListener('click', () => {
    if (demoComplete) demoComplete.hidden = true;
    applyScenario('baseline', { track: false });
    activateView('operation', { track: false });
    setPresentation(false, { track: false });
    demoWorkspace?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  });

  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (demoComplete && !demoComplete.hidden) demoComplete.hidden = true;
      else if (guidedPanel && !guidedPanel.hidden) closeGuided();
      else if (presentationMode) setPresentation(false);
    }
  });

  const requestedView = params.get('view');
  const requestedScenario = params.get('scenario');
  activateView(views[requestedView] ? requestedView : 'operation', { sync: false, track: false });
  applyScenario(scenarios[requestedScenario] ? requestedScenario : 'baseline', { sync: false, track: false });
  setPresentation(params.get('mode') === 'presentation', { sync: false, track: false });
  syncUrl();
  track('agro_demo_open', { view: currentView, scenario: currentScenario, presentation: presentationMode });

  if (presentationMode) startGuided();
})();
