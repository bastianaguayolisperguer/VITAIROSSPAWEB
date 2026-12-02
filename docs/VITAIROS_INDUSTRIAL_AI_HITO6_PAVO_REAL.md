# VITAIROS Industrial AI · Hito 6 Pavo Real

## Estado

**GO PARA REVISIÓN DE DIRECCIÓN**

- Rama: `feature/hito-6-pavo-real`
- Base: `58b774fc53b82de5718e50b91a659c6bf70c95cd`
- Alcance: demo local `/vitairos-industrial-ai/demo/`
- Producción: sin cambios
- Push, merge y deploy: no ejecutados

## Diagnóstico de la versión inicial

La base representaba correctamente el MVP documental y conservaba la identidad industrial, pero tenía cuatro fricciones comerciales:

1. El titular explicaba el resultado, aunque no abría una conversación inmediata sobre el problema del visitante.
2. La simulación determinista duraba 70 segundos y la navegación manual se limitaba a velocidad, pausa y reinicio.
3. El valor extraído y su ubicación en la fuente se mostraban simultáneamente, pero no estaban relacionados mediante una interacción explícita.
4. El cierre comercial aparecía como una capa de pantalla completa después de completar el flujo, lo que interrumpía la continuidad.

La evidencia histórica era correcta y estaba separada de resultados productivos. El flujo técnico, el isotipo industrial, los datos simulados y los modos de presentación y atracción debían preservarse.

## Implementación

### Propuesta de valor

- Eyebrow: **INTELIGENCIA DOCUMENTAL PARA MINERÍA**
- Título: **Cada reporte contiene información. Convirtámosla en decisiones.**
- Subtítulo: **Transformamos documentos operacionales en datos estructurados, trazables y preparados para análisis, con extracción inteligente y validación humana.**
- CTA principal: **Explorar la tecnología**
- CTA comercial: **Solicitar demostración técnica**
- Transparencia: **Experimenta un caso ilustrativo de procesamiento documental minero. No se cargan archivos ni datos externos.**

### Experiencia interactiva

- Recorrido explícito de siete etapas: documento, extracción, reglas, excepción, validación, trazabilidad y resultado.
- Duración automática reducida de 70 a 26 segundos a velocidad 1×.
- Navegación por etapa, anterior, siguiente, acceso a la decisión, pausa, velocidad y reinicio.
- Vínculo interactivo y accesible entre campos estructurados y su origen en el documento.
- Explicación concreta de reglas: duración, catálogo de equipo y fecha.
- Consecuencias consistentes:
  - Confirmar habilita integración.
  - Corregir genera versión 2 y habilita integración.
  - Dejar pendiente mantiene la salida bloqueada.
- Cierre comercial integrado en el documento, sin popup.
- Selector de prioridad que sí modifica el mensaje: consolidación, calidad, análisis o integración.
- Modo `?mode=presentation` preservado.

## Embudo de conversión

1. **Atención:** propuesta de valor y CTA “Explorar la tecnología”.
2. **Comprensión:** recorrido libre y evidencia temprana del vínculo documento–dato.
3. **Credibilidad:** reglas visibles, transparencia de simulación y evidencia histórica controlada.
4. **Momento de valor:** decisión humana con consecuencia observable.
5. **Intención:** CTA contextual “Conversemos sobre tu operación”.
6. **Conversión:** cierre “Solicitar demostración técnica” y alternativa “Evaluar un piloto”.

La reunión se presenta como una instancia para revisar adaptación a reportes, campos, reglas y criterios de factibilidad. No se prometen resultados, diagnósticos gratuitos ni plazos.

## Canal comercial verificado

Todos los CTA de la demo utilizan `mailto:contacto@vitairos.com`, ya presente en la landing industrial y en el sitio corporativo.

El sitio corporativo contiene un formulario real procesado por FormSubmit, pero no fue copiado dentro de la demo. Reutilizarlo requeriría validar alcance, privacidad, mensajes de estado y manejo de datos para este recorrido específico. No se añadió un formulario ornamental, agenda ficticia, WhatsApp ni proveedor externo.

## Evidencia

Solo se muestra el ensayo controlado histórico:

- 24/24 documentos sintéticos procesados.
- 208 campos evaluados.
- 89,42 % de exactitud normalizada.
- 38/38 pruebas automatizadas.
- Tres plantillas.

No se incorporó evidencia del Hito 5 porque sus documentos técnicos originales no fueron verificados dentro de este alcance. No se mezclan conjuntos de pruebas.

## QA ejecutado

Comando:

```powershell
node tests/industrial-demo-qa.mjs
```

Resultado:

- 6/6 resoluciones aprobadas: 1920, 1440, 1024, 768, 390 y 320 px.
- Cero overflow horizontal.
- Cero imágenes rotas.
- Cero controles visibles sin nombre accesible.
- Cero errores runtime.
- Cero peticiones fallidas.
- Navegación profunda de escenarios y vistas aprobada.
- Simulación determinista aprobada.
- Confirmar, corregir y dejar pendiente aprobados.
- Integración y trazabilidad aprobadas.
- CTA hero, contextual y final apuntan al canal corporativo.
- Modo presentación y modo atracción aprobados.
- Movimiento reducido aprobado.
- Landing industrial original y su CTA a la demo aprobados.

Medición local observada durante QA:

- 537 nodos DOM.
- Cuatro recursos.
- 79.766 bytes transferidos por la página local.
- Carga local entre 111 y 184 ms.

Estas cifras son una referencia del entorno local, no métricas productivas.

## Eventos semánticos

La demo reutiliza `window.dataLayer` si ya existe y siempre emite `vitairos:analytics`. No se añadió un proveedor:

- `industrial_demo_open`
- `industrial_demo_explore_click`
- `industrial_demo_simulation_start`
- `industrial_demo_auto_start`
- `industrial_demo_stage_navigate`
- `industrial_demo_source_highlight`
- `industrial_demo_decision`
- `industrial_demo_skip`
- `industrial_demo_complete`
- `industrial_demo_conversion_view`
- `industrial_demo_contact_click`

## Antes y después

| Aspecto | Antes | Hito 6 |
| --- | --- | --- |
| Entrada | Resultado funcional | Problema, valor y acción en cinco segundos |
| Recorrido | 70 s, controles de reproducción | 26 s y siete etapas navegables |
| Fuente–dato | Presentes en paralelo | Relación resaltada al seleccionar o enfocar |
| Reglas | Estado y contadores | Transformaciones concretas y explicadas |
| Decisión | Confirmar, corregir o pendiente | Cada acción tiene consecuencia visible |
| Conversión | Hero y overlay final | Hero, CTA contextual y cierre integrado |
| Audiencia | Mensaje único | Prioridad seleccionable que cambia el mensaje |

## Riesgos y limitaciones

- `mailto:` depende de que el visitante tenga configurado un cliente de correo.
- No existe captación ni agenda dentro de la demo; su integración requiere aprobación funcional y de privacidad.
- La simulación es ilustrativa y no procesa archivos cargados por el visitante.
- Los resultados históricos no representan desempeño productivo ni clientes.
- La página permanece con `noindex,follow` como en la base.

## Ejecución local

```powershell
cd C:\Dev\pc-setup\vitairos-spa-web
python -m http.server 4175 --bind 127.0.0.1
```

Abrir:

`http://127.0.0.1:4175/vitairos-industrial-ai/demo/`

Presentación:

`http://127.0.0.1:4175/vitairos-industrial-ai/demo/?mode=presentation`

## Artefactos

- Base preservada: `artifacts/industrial-document-intelligence-demo/`
- Hito 6: `artifacts/hito-6-pavo-real/`
- Contact sheet: `artifacts/hito-6-pavo-real/contact-sheet.png`
