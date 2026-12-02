# VITAIROS Industrial AI · Hito 6.2

## Dashboard visual y reparación de navegación

**Veredicto: GO TÉCNICO PARA PRODUCCIÓN, PENDIENTE DE AUTORIZACIÓN DE PUBLICACIÓN**

- Rama local: `feature/hito-6-2-dashboard-navigation`
- Base exacta: `c5fc4534a943a7ea9de7fefe69825c464cf3b86e`
- Demo: `/vitairos-industrial-ai/demo/`
- Preview local: `http://127.0.0.1:4175/vitairos-industrial-ai/demo/`
- Producción, push, merge y deploy: no ejecutados
- MVP Streamlit, SQLite y carpeta Hito 5: solo lectura; no modificados

## A. Diagnóstico de navegación reproducido

La regresión comercial fue reproducida sobre la base aprobada antes de modificar el código.

### Causa raíz P0

El estado de la página se almacenaba en `<body data-view="flow">`, mientras el listener se vinculaba con el selector genérico `[data-view]`. El selector incluía tanto los tres botones reales del menú como el `<body>`. Por propagación de eventos, cualquier clic descendiente podía ejecutar `UI.setView('flow')` después de la acción específica, borrar el hash y devolver la experiencia al encabezado.

Evidencia reproducida:

- “Explorar la tecnología” alcanzaba inicialmente la experiencia, pero otros clics podían reactivar `flow`.
- “Volver al flujo” dejaba `scrollY = 0` y la experiencia a aproximadamente 998 px bajo el viewport.
- El nuevo CTA de transición alcanzaba el dashboard y, antes de corregir la causa, un segundo handler restauraba inmediatamente el flujo.

Corrección:

- El listener y la actualización visual se restringieron a `.topbar nav [data-view]`.
- `setView()` ahora asigna destino y foco explícitos.
- “Volver al flujo” vuelve a `#technologyExperience`, no al inicio del documento.
- El historial del navegador conserva vistas y anclas; `popstate` restaura vista, escenario, desplazamiento y foco.
- Los enlaces internos validan un destino real y no usan `href="#"`.

### Control decorativo convertido en contenido

Los tres elementos de la bandeja documental se exponían como botones, pero `REPORTE-023.pdf` e `INSPECCION-022.pdf` no tenían acción asociada. Se convirtieron en filas informativas no interactivas. La selección del caso sigue realizándose mediante el selector funcional “Documento demostrativo”.

## B. Matriz integral de controles

| Control visible | Promesa | Acción real final | Destino/resultado esperado | Causa o corrección | Estado |
| --- | --- | --- | --- | --- | --- |
| Saltar a la demostración | Omitir hero | Navegación nativa | `#technologyExperience` | Destino existente | PASS |
| Logo VITAIROS | Volver a Industrial AI | Enlace real | `/vitairos-industrial-ai/` | Sin cambio | PASS |
| Flujo | Mostrar experiencia principal | Cambia vista y URL | Vista `flow` | Listener limitado al menú | PASS |
| Excepciones | Mostrar excepciones | Cambia vista, URL y foco | `?view=exceptions` | Historial reparado | PASS |
| Trazabilidad | Mostrar historial | Cambia vista, URL y foco | `?view=history` | Historial reparado | PASS |
| Volver al flujo (2) | Regresar a la demo | Restaura vista, foco y scroll | `#technologyExperience` | Ya no vuelve al encabezado | PASS |
| Conocer Industrial AI | Ir a la landing | Enlace real | `/vitairos-industrial-ai/` | Sin cambio | PASS |
| Solicitar demostración técnica (barra, hero, cierre) | Iniciar contacto técnico | `mailto:` prellenado | `contacto@vitairos.com` | Canal corporativo verificado | PASS |
| Explorar la tecnología | Ir a la demo | Scroll y foco explícitos | `#technologyExperience` | Hash e historial reales | PASS |
| Correo visible (hero y cierre) | Contacto alternativo | `mailto:` prellenado | `contacto@vitairos.com` | Sin afirmación de envío | PASS |
| Copiar correo (hero y cierre) | Copiar dirección | Clipboard real con fallback | `contacto@vitairos.com` | Confirma solo si copia | PASS |
| Usar formulario corporativo (hero y cierre) | Abrir formulario | Enlace real | `/#diagnostico` | Reutiliza formulario existente | PASS |
| Prioridad (4 opciones) | Reenfocar mensaje | Actualiza texto y estado | Mensaje contextual | Botones reales y accesibles | PASS |
| Documento demostrativo | Cambiar caso | Reinicia escenario determinista | 3 escenarios existentes | URL sincronizada | PASS |
| Procesar documento | Ejecutar caso | Simulación manual | Flujo de 26 s | Sin IA o carga externa | PASS |
| Reproducir flujo | Ver recorrido automático | Simulación automática | 7 etapas | Decisión humana rotulada como simulada | PASS |
| Anterior / Siguiente | Navegar etapas | Cambia progreso y destino | Etapa válida adyacente | Estados deshabilitados coherentes | PASS |
| Ir a la decisión / Ver resultado | Saltar con salvaguarda | Exige decisión antes de resultado | Revisión o cierre | No omite control humano | PASS |
| Velocidad 1× / 2× / 4× | Ajustar reproducción | Cambia multiplicador | Simulación actual | Estado `aria-pressed` | PASS |
| Pausa / Continuar | Detener o reanudar | Cambia ejecución real | Simulación actual | Texto refleja estado | PASS |
| Reiniciar | Restablecer demo | Limpia progreso y decisión | Estado inicial | No altera histórico | PASS |
| Siete etapas del pipeline | Ir a etapa | Navegación directa | Sección correspondiente | Destinos reales | PASS |
| Bandeja de tres documentos | Mostrar estado | Contenido informativo | Sin acción | Botones ficticios eliminados | PASS |
| Seis campos extraídos | Ver origen | Resalta fuente | Campo del documento | Mouse y teclado | PASS |
| Ver 6 campos adicionales | Expandir detalle | Alterna panel | Campos adicionales | `aria-expanded` real | PASS |
| Categoría de revisión | Elegir propuesta | Cambia valor de revisión | Excepción actual | Control nativo | PASS |
| Confirmar campo | Aceptar propuesta | Habilita salida y trazabilidad | Integración | Consecuencia visible | PASS |
| Corregir | Crear nueva versión | Registra corrección simulada | Versión 2 | Conserva valor original | PASS |
| Dejar pendiente | No integrar | Bloquea salida | Revisión pendiente | No simula éxito | PASS |
| Ver cómo se utiliza esta información | Pasar a indicadores | Scroll, hash y foco | `#operationalIntelligence` | Puente comercial nuevo | PASS |
| JSON / CSV / Tabla | Cambiar formato | Regenera vista | Salida estructurada | Datos del escenario | PASS |
| Copiar muestra | Copiar salida | Clipboard real | Formato activo | Sin respuesta simulada | PASS |
| Descargar JSON demo | Descargar muestra | Blob local | `vitairos-demo-output.json` | Archivo demostrativo | PASS |
| Equipo / turno / fechas / estado | Filtrar histórico | Recalcula todo | 9 KPI, 4 gráficos y tabla | Agregación común | PASS |
| Restablecer filtros | Recuperar universo | Limpia dimensiones y periodo | 12 reportes | Acción real | PASS |
| Explorar un piloto | Iniciar conversación de piloto | `mailto:` prellenado | `contacto@vitairos.com` | CTA secundario inequívoco | PASS |
| Repetir experiencia | Reiniciar recorrido | Simulación automática | `#technologyExperience` | Destino y foco reales | PASS |
| Cerrar modo atracción | Cerrar overlay | Oculta overlay | Demo actual | Acción real | PASS |
| Ver el flujo en acción | Salir de atracción | Inicia simulación | Experiencia | Acción real | PASS |

Resultado: no quedan botones ornamentales, formularios ficticios, `href="#"`, IDs inexistentes ni respuestas de éxito simuladas.

## C. Dataset recuperado y versionado

Fuente autorizada, consultada en modo solo lectura:

`VITAIROS_Industrial_AI_MVP_BIG13_HITO5/scripts/prepare_hito5_video_demo.py`

Archivo local explícito:

`vitairos-industrial-ai/demo/data/operational-history.synthetic.v1.json`

- ID: `vitairos-industrial-ai-hito5-synthetic-history`
- Versión: `2026-11-15.1`
- Clasificación: `synthetic_controlled_demo`
- Registros: 12
- Equipos: `PERF-07`, `PERF-08`, `PERF-09`
- Turnos: `DIA`, `NOCHE`
- Fechas: 10–15 de noviembre de 2026
- Estados excluyentes: confirmado; corregido pendiente de confirmación; extraído pendiente de confirmación; pendiente de revisión

Los 12 registros no se mezclan con `REPORTE-024`, con los 24 documentos de pruebas controladas ni con datos de clientes.

## D. Fórmulas y agregados

Todas las tarjetas, gráficos, estados y filas consumen el mismo arreglo filtrado y las mismas funciones `sumBy`, `groupRecords` y `aggregateRecords`.

| Indicador | Fórmula | Resultado sin filtros |
| --- | --- | ---: |
| Reportes | conteo de registros | 12 |
| Metros perforados | Σ `drilled_meters` | 1.537 m |
| Horas efectivas | Σ `effective_hours` | 78,6 h |
| Horas detenidas | Σ `downtime_hours` | 17,4 h |
| Perforaciones | Σ `drilling_count` | 229 |
| Metros/h efectiva | metros / horas efectivas | 19,55 |
| Detención | detenidas / (efectivas + detenidas) × 100 | 18,13 % |
| Promedio metros/reporte | metros / reportes | 128,08 m |
| Promedio perforaciones/reporte | perforaciones / reportes | 19,08 |

No hay constantes duplicadas para poblar KPI o gráficos. Las únicas cifras operacionales viven en el JSON versionado.

## E. Dashboard implementado

### Filtros reactivos

- Equipo.
- Turno.
- Fecha desde/hasta.
- Estado de validación.
- Restablecer filtros.
- Estado vacío real para combinaciones sin resultados.

### Cuatro visualizaciones

1. Evolución de metros por fecha.
2. Comparación horizontal por identificador de equipo real.
3. Distribución Día/Noche con metros y horas efectivas en escalas separadas.
4. Calidad documental con cuatro categorías mutuamente excluyentes.

Los gráficos son SVG accesibles, tienen nombre descriptivo, marcas enfocables y detalle nativo. No se incorporó una biblioteca externa.

### Distinción de evidencia

- **A · Simulación web:** `REPORTE-024`, recorrido interactivo actual; no suma al histórico.
- **B · Pruebas controladas:** 24 documentos sintéticos y 208 campos; evidencia técnica histórica.
- **C · Dashboard Hito 5:** 12 reportes sintéticos reproducibles; fuente exclusiva de KPI y gráficos.

## F. Cierre comercial

Después de los indicadores se usa exactamente:

- Título: **Ahora imagina esta visibilidad sobre los reportes de tu operación.**
- Texto: **Exploremos cómo transformar tus documentos operacionales en información trazable para gestionar equipos, turnos y procesos.**
- Principal: **Solicitar demostración técnica**.
- Secundario: **Explorar un piloto**.

Los destinos siguen siendo exclusivamente el correo corporativo verificado y el formulario corporativo real.

## G. QA y rendimiento

Comando:

`node tests/industrial-demo-qa.mjs`

Resultado: **PASS**, sin fallos, errores de consola, errores de página, imágenes rotas ni solicitudes fallidas.

Además del E2E automatizado, se realizó una comprobación manual en el navegador visible: navegación al flujo, acceso a validación, confirmación humana, puente al dashboard, filtro `PERF-07`, restablecimiento, apertura de trazabilidad y retorno al punto correcto del flujo.

Resoluciones verificadas:

- 320 × 720
- 390 × 844
- 768 × 1024
- 1024 × 768
- 1440 × 960
- 1920 × 1080

Recorridos verificados:

- Hero → demo.
- Siete etapas.
- Confirmar, corregir y dejar pendiente.
- Puente al dashboard.
- Equipo, turno, fecha y estado.
- Restablecer filtros y estado vacío.
- Cierre y destinos de contacto.
- Copia de correo.
- Modo presentación.
- Teclado, foco e historial del navegador.

Perfil máximo observado en la batería:

- 898 nodos DOM.
- 5 recursos locales.
- 112.664 bytes codificados.
- 163 ms de carga máxima observada en la ejecución final local.
- 0 px de overflow horizontal en las seis resoluciones.

El aumento frente al Hito 6.1 corresponde al dataset, nueve KPI, cuatro gráficos SVG y tabla reactiva. No se añadieron dependencias, llamadas externas ni renderizado pesado continuo.

Capturas y resultado JSON:

`artifacts/hito-6-2-dashboard-navigation/`

## H. Recomendación SEO

Mantener `noindex,follow` en la demo.

Justificación:

- La landing `/vitairos-industrial-ai/` ya es la URL indexable y canónica orientada a captación.
- La demo es un activo interactivo de conversión, no una segunda landing con intención de búsqueda diferenciada.
- Indexarla ahora duplicaría propuesta, diluiría señales y expondría una experiencia de preproducción sin estrategia editorial independiente.
- `follow` permite que los enlaces reales sigan siendo rastreables.

La recomendación solo debería revisarse si la demo recibe copy SEO propio, canonical absoluto, contenido indexable diferenciado y un plan de enlazado orgánico.

## I. Veredicto de Dirección

**GO técnico para producción, pendiente de la autorización explícita de publicación.**

La demo permite que un visitante interesado comprenda el flujo, vea cómo la información validada alimenta indicadores operacionales y contacte efectivamente a VITAIROS mediante acciones reales, sin fricción innecesaria ni promesas ficticias.

Detención cumplida: no se realizó push, merge, deploy ni modificación de producción.
