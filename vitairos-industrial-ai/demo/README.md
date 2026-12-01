# VITAIROS Industrial AI · Demo documental

La demo vive en `/vitairos-industrial-ai/demo/` como una extensión nativa de la landing industrial. Representa el MVP real: transformar reportes y documentos operacionales en datos estructurados, trazables y listos para usar.

## Preview local

Desde la raíz del repositorio:

```powershell
python -m http.server 4175 --bind 127.0.0.1
```

Abrir `http://127.0.0.1:4175/vitairos-industrial-ai/demo/`.

## Flujo

`documento → extracción inteligente → reglas → control humano por excepción → dato estructurado → integración`

- Tres plantillas demostrativas: reporte de turno, registro de inspección y consolidado operacional.
- Simulación determinista de 70 segundos a 1×, con 2×, 4×, pausa y reinicio.
- En modo manual, la demo se detiene ante una excepción y espera validación humana.
- En modo feria, completa el flujo con el rótulo `Decisión humana simulada`.
- Los documentos, nombres y valores son ficticios y están marcados como datos simulados.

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
- `UI`: representación, navegación, accesibilidad y deep links.

La separación prepara el reemplazo futuro de `simulationEngine` por `realDocumentAdapter`. No existe backend, IA real, APIs externas, credenciales, login ni tracking de terceros.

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

Las capturas se generan en `artifacts/industrial-document-intelligence-demo/`.
