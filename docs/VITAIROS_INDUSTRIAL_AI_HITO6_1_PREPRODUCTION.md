# VITAIROS Industrial AI · Hito 6.1

## Cierre comercial y auditoría preproducción

**Veredicto: GO PARA PRODUCCIÓN, PENDIENTE DE LA AUTORIZACIÓN DE PUBLICACIÓN**

- Rama: `feature/hito-6-1-commercial-close`
- Base auditada: `d25d0a5ac7dcc0ffa52fb08c3ed82ea8f116803e`
- Demo: `/vitairos-industrial-ai/demo/`
- Preview local: `http://127.0.0.1:4175/vitairos-industrial-ai/demo/`
- Producción, push, merge y deploy: no ejecutados

## A. Diagnóstico comercial final

El Hito 6 comunicaba correctamente la propuesta y demostraba el flujo documental, pero mantenía tres fricciones en el paso desde interés a contacto:

1. **Jerarquía invertida en el hero.** “Explorar la tecnología” tenía el tratamiento visual principal y la solicitud comercial aparecía como secundaria.
2. **Dependencia silenciosa del cliente de correo.** Los enlaces `mailto:` tenían asunto y mensaje, pero no existía una alternativa visible si el navegador no abría una aplicación de correo.
3. **Copy comercial variable.** El momento contextual decía “Conversemos sobre tu operación” y el cierre “Evaluar un piloto”, en vez de consolidar dos acciones inequívocas.

La demo no tenía formularios falsos, agenda ficticia ni mensajes de reunión confirmada.

## B. Auditoría de CTA

| Momento | Texto final | Ubicación | Destino real | Comportamiento |
| --- | --- | --- | --- | --- |
| Hero | **Solicitar demostración técnica** | Primera pantalla y barra superior | `mailto:contacto@vitairos.com` | Abre un correo con asunto y mensaje predefinidos |
| Después de validar | **Explorar un piloto** | CTA contextual después de resolver la excepción | `mailto:contacto@vitairos.com` | Abre un correo orientado a factibilidad de piloto |
| Cierre | **Solicitar demostración técnica** / **Explorar un piloto** | Resultado final | `mailto:contacto@vitairos.com` | Permite elegir reunión técnica o conversación de piloto |

En hero y cierre se añadieron:

- Correo corporativo visible.
- Copia real de `contacto@vitairos.com`.
- Confirmación solo después de copiar correctamente.
- Acceso alternativo al formulario corporativo real en `/#diagnostico`.

Los siete enlaces `mailto:` auditados usan exclusivamente `contacto@vitairos.com` y contienen asunto y mensaje predefinidos.

## C. Infraestructura comercial existente

### Correo

`contacto@vitairos.com` está publicado en el sitio corporativo y en la landing industrial. Se mantiene como el mecanismo de menor fricción y la acción principal.

### Formulario

El sitio corporativo contiene un formulario funcional de cuatro pasos:

- Endpoint existente de FormSubmit.
- Método POST y envío AJAX.
- Validación nativa.
- Consentimiento de privacidad obligatorio.
- Honeypot.
- Estados reales de error y éxito condicionados a la respuesta del proveedor.

No se duplicó dentro de la demo. Se enlaza como alternativa porque copiarlo implicaría mantener una segunda implementación de privacidad, validación y estados.

### Agenda y mensajería

No se encontró agenda corporativa, Calendly, HubSpot Meetings, WhatsApp autorizado ni mecanismo equivalente. No se añadió ninguno.

## D. Recorrido comercial

`visitante → comprensión → demostración → decisión humana → evidencia de trazabilidad → contacto → oportunidad`

1. En los primeros cinco segundos se entiende el problema, la solución y la acción comercial.
2. El visitante puede iniciar o recorrer manualmente la simulación de 26 segundos.
3. Confirmar, corregir y dejar pendiente producen consecuencias visibles.
4. Confirmar o corregir habilita trazabilidad y salida; dejar pendiente bloquea integración.
5. Después del momento de valor aparece “Explorar un piloto”.
6. El cierre vuelve a priorizar “Solicitar demostración técnica”.
7. Si `mailto:` no funciona, el visitante puede copiar el correo o usar el formulario real.

No se afirma que la reunión quedó agendada ni que el envío ocurrió dentro de la demo.

## E. Mejoras implementadas

- CTA comercial principal movido a la posición y tratamiento visual dominante del hero.
- Texto principal unificado: **Solicitar demostración técnica**.
- Texto secundario unificado: **Explorar un piloto**.
- Asuntos y mensajes comerciales prellenados.
- Correo visible y copiable en hero y cierre.
- Fallback al formulario corporativo real.
- Evento `industrial_demo_contact_copy`.
- Evento `industrial_demo_form_fallback_click`.
- Identidad visual Pavo Real, flujo técnico y MVP preservados.

Archivos modificados:

- `vitairos-industrial-ai/demo/index.html`
- `vitairos-industrial-ai/demo/demo.css`
- `vitairos-industrial-ai/demo/demo.js`
- `vitairos-industrial-ai/demo/README.md`
- `tests/industrial-demo-qa.mjs`

## F. QA

Comando:

```powershell
node tests/industrial-demo-qa.mjs
```

Resultado:

- 6/6 resoluciones aprobadas: 1920, 1440, 1024, 768, 390 y 320 px.
- Cero overflow horizontal.
- Cero imágenes rotas.
- Cero controles visibles sin nombre accesible.
- Cero errores de consola, runtime o peticiones fallidas.
- CTA principal visible y con 52 px de altura en todas las resoluciones.
- Correo visible y botón de copia disponible en todas las resoluciones.
- Copia al portapapeles verificada con el valor exacto.
- Formulario corporativo, consentimiento, honeypot y región de estado verificados.
- Confirmar, corregir y dejar pendiente aprobados.
- Trazabilidad, salida y cierre comercial aprobados.
- Modo presentación, movimiento reducido y modo atracción aprobados.
- Simulación determinista de 26 segundos preservada.
- Métricas históricas correctamente marcadas como ensayo controlado y no como resultados de clientes.

Referencia local:

- 547 nodos DOM.
- Cuatro recursos.
- 82.062 bytes transferidos.
- Carga local entre 110 y 185 ms.

Estas cifras no representan rendimiento productivo.

## G. SEO

### Recomendación

**Mantener `noindex,follow` en la demo.**

La landing `https://www.vitairos.com/vitairos-industrial-ai/` ya es indexable, tiene canonical propio y contiene el posicionamiento orgánico principal. Indexar también la demo podría:

- Dividir señales entre dos URLs con intención similar.
- Competir con la landing por las mismas consultas.
- Exponer una experiencia orientada a interacción y conversión como resultado orgánico principal.

`follow` permite que los enlaces internos sigan siendo rastreables. La demo debe operar como activo de demostración y conversión enlazado desde la landing.

Solo se recomienda evaluar indexación futura si la demo recibe contenido SEO diferenciado, metadatos sociales propios, canonical absoluto y una estrategia de búsqueda separada.

## Capturas y artefactos

- `artifacts/hito-6-1-preproduction/01-hero-contacto-directo.png`
- `artifacts/hito-6-1-preproduction/07-cierre-contacto-sin-friccion.png`
- `artifacts/hito-6-1-preproduction/08-mobile-hero-contacto.png`
- `artifacts/hito-6-1-preproduction/10-mobile-cierre-contacto.png`
- `artifacts/hito-6-1-preproduction/11-presentation.png`
- `artifacts/hito-6-1-preproduction/contact-sheet.png`
- `artifacts/hito-6-1-preproduction/qa-results.json`

## Riesgos residuales

- `mailto:` depende de una aplicación de correo configurada. Se mitiga con copia de dirección y formulario corporativo.
- El formulario usa FormSubmit, un proveedor ya existente; no se ejecutó un envío de prueba para evitar generar una oportunidad comercial falsa.
- No existe agenda corporativa autorizada, por lo que la demo no permite reservar horarios.
- La simulación sigue siendo ilustrativa y no procesa documentos operacionales externos.

## Recomendación explícita de Dirección

**Sí. La demo permite que un visitante interesado contacte efectivamente a VITAIROS sin fricción innecesaria.**

El visitante dispone de una acción principal clara, una alternativa de piloto, correo prellenado, correo visible y copiable, y acceso a un formulario corporativo funcional. No se simula una reunión ni un envío.

El activo queda **GO para producción**, sujeto únicamente a la revisión visual final y a la autorización explícita de publicación.
