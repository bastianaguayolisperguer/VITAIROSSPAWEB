# VITAIROS Industrial AI · Demo documental

La demo vive en `/vitairos-industrial-ai/demo/` como una extensión nativa de la landing industrial. Representa el MVP real: transformar reportes y documentos operacionales en datos estructurados, trazables y listos para usar.

## Preview local

Desde la raíz del repositorio:

```powershell
python -m http.server 4175 --bind 127.0.0.1
```

Abrir `http://127.0.0.1:4175/vitairos-industrial-ai/demo/`.

## Flujo

`documento → extracción inteligente → reglas → control humano por excepción → dato estructurado → indicadores y gráficos → acción comercial`

- Tres plantillas demostrativas: reporte de turno, registro de inspección y consolidado operacional.
- Simulación determinista de 26 segundos a 1×, con 2×, 4×, pausa y reinicio.
- Navegación manual por siete etapas, con avance, retroceso y acceso directo a la decisión humana.
- Relación interactiva entre cada campo estructurado y su origen en el documento.
- En modo manual, la demo se detiene ante una excepción y espera validación humana.
- En modo feria, completa el flujo con el rótulo `Decisión humana simulada`.
- Confirmar y corregir habilitan la salida; dejar pendiente mantiene bloqueada la integración.
- Después de confirmar o corregir, **Ver cómo se utiliza esta información** lleva al dashboard operacional y conserva el foco accesible.
- Los documentos, nombres y valores son ficticios y están marcados como datos simulados.

## Inteligencia operacional

El Hito 6.2 añade un dashboard reactivo sin conectar el sitio público al SQLite del MVP. Su única fuente es `data/operational-history.synthetic.v1.json`, una transcripción versionada de los 12 registros reproducibles definidos en `VITAIROS_Industrial_AI_MVP_BIG13_HITO5/scripts/prepare_hito5_video_demo.py`.

- 9 KPI derivados por una función común de agregación.
- 4 gráficos reactivos: fecha, equipo, turno y calidad documental.
- Filtros por equipo, turno, periodo y estado de validación.
- Tabla visible de los registros incluidos y estado vacío real.
- Separación explícita entre la simulación actual, las pruebas técnicas de 24 documentos y el histórico sintético de 12 reportes.

Agregados de referencia recuperados del Hito 5: 12 reportes, 1.537 m, 78,6 h efectivas, 17,4 h detenidas, 229 perforaciones, 19,55 m/h efectiva y 18,13 % de detención.

## Evidencia mostrada

La franja de evidencia reproduce únicamente resultados ya documentados de pruebas controladas:

- 24/24 documentos procesados.
- 208 campos evaluados.
- 89,42 % de exactitud normalizada.
- 38/38 pruebas automatizadas.
- TRL 4 declarado como prototipo funcional.

No se presentan como resultados productivos, ventas, ROI o desempeño de clientes.

## Arquitectura

`demo.js` separa:

- `demoData`: documentos y campos demostrativos.
- `scenarioEngine`: selección de plantilla y caso.
- `simulationEngine`: secuencia determinista, pausa, velocidad y validación.
- `dashboardEngine`: carga local, filtros, agregaciones, KPI, gráficos SVG y tabla.
- `UI`: representación, navegación, accesibilidad y deep links.

La separación prepara el reemplazo futuro de `simulationEngine` por `realDocumentAdapter`. No existe backend, conexión pública a SQLite, IA real, APIs externas, credenciales, login ni tracking de terceros.

La navegación del Hito 6.2 restringe los listeners de vistas a los botones reales del menú. Esto evita que el atributo de estado `data-view` del `<body>` capture clics descendientes y devuelva la página al encabezado. Los documentos laterales puramente informativos dejaron de exponerse como botones.

## Conversión

El Hito 6.1 establece una jerarquía inequívoca:

- Principal: **Solicitar demostración técnica**.
- Secundario: **Explorar un piloto**.

Los CTA reutilizan el canal corporativo verificado `contacto@vitairos.com` mediante enlaces `mailto:` con asunto y contexto predefinidos. El correo también se muestra como texto y puede copiarse sin salir de la demo.

Como alternativa, la experiencia enlaza al formulario corporativo real en `/#diagnostico`. Ese formulario tiene validación, consentimiento, honeypot y estados reales de envío mediante la integración FormSubmit ya existente. No se duplica dentro de la demo para evitar una segunda implementación de captación y privacidad.

No existe una agenda o WhatsApp corporativo autorizado en el repositorio. La demo no contiene un formulario ornamental ni simula envíos o reuniones agendadas.

Eventos semánticos disponibles mediante `dataLayer` existente, si está presente, y `vitairos:analytics`:

- `industrial_demo_open`
- `industrial_demo_explore_click`
- `industrial_demo_simulation_start`
- `industrial_demo_auto_start`
- `industrial_demo_stage_navigate`
- `industrial_demo_decision`
- `industrial_demo_complete`
- `industrial_demo_conversion_view`
- `industrial_demo_contact_click`
- `industrial_demo_contact_copy`
- `industrial_demo_form_fallback_click`
- `industrial_demo_dashboard_bridge`
- `industrial_demo_dashboard_filter`

## SEO

La demo conserva `noindex,follow`. La landing indexable y canónica continúa siendo `/vitairos-industrial-ai/`, por lo que la experiencia interactiva funciona como activo de conversión sin competir con la página principal en resultados orgánicos. Antes de indexar la demo sería necesario definir copy SEO diferenciado, canonical absoluto y estrategia de enlazado específica.

## Deep links

- `?view=exceptions`
- `?view=history`
- `?scenario=inspection-record`
- `?scenario=operational-summary`
- `?mode=presentation`
- `?attract=1`

## QA

```powershell
node tests/industrial-demo-qa.mjs
```

Las capturas y el resultado del Hito 6.2 se generan en `artifacts/hito-6-2-dashboard-navigation/`. Los artefactos de los hitos anteriores se preservan sin modificación.
