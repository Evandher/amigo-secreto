# Plan por fases

## Fase 1 · Base y experiencia demo (aprobada)
- [x] Inspeccionar directorio y crear estructura modular inicial.
- [x] Configurar React/TypeScript/Vite, Tailwind, Motion, ESLint y Vitest.
- [x] Crear resumen, participantes, deseos y revelación navegables.
- [x] Diseñar formularios, diálogos, avisos, estados pendientes/confirmados y vacíos.
- [x] Aislar datos demo y explicar ausencia de persistencia.
- [x] Revisión del usuario: aprobada con ajustes menores.

Criterio: instalación reproducible, lint/typecheck/tests/build correctos, navegación usable en móvil y escritorio. Los resultados concretos se registran en `docs/VERIFICACION.md`.

## Fase 2 · Esquema e integridad (aprobada y verificada)
- [x] Extraer páginas, layout, diálogos, componentes y estado demo, conservando el diseño.
- [x] Instalar CLI y cliente oficial Supabase; configurar entorno local y `.env.example`.
- [x] Crear siete tablas con UUID, FKs compuestas, constraints, índices y RLS.
- [x] Separar hashes de invitaciones y autorizaciones en esquema privado no expuesto.
- [x] Preparar servicios diferidos sin conectarlos a la UI.
- [x] Proponer Supabase Auth para organizador y participante, sin sesiones caseras.
- [x] Ejecutar migraciones y pruebas de integridad y aislamiento en PostgreSQL embebido.
- [x] Preparar suite pgTAP para la pila Supabase real local.
- [x] Ejecutar pila Supabase real, migraciones, pgTAP (18 aserciones) y linter SQL; completado antes de Fase 3.
- [x] Revisión de Fase 2 y decisiones de acceso aprobadas por el usuario.

Consultar `ARQUITECTURA.md` y `VERIFICACION-FASE-2.md` para decisiones y límites concretos.

## Fase 3 · Acceso privado (aprobada)
- [x] Organizador con correo verificado, PKCE y plantillas en español.
- [x] Crear/editar eventos; administrar participantes y restricciones en servidor.
- [x] Generar invitaciones individuales, criptográficas, de un uso y 7 días.
- [x] Canje transaccional vía Edge Function y Auth anónimo oficial.
- [x] Autorizaciones hasta terminar el día posterior al evento, máximo 90 días.
- [x] Confirmación propia, deseos persistidos y múltiples eventos aislados.
- [x] Reemisión y revocación sin alterar asignaciones ni confirmaciones; una sesión revocada no recupera acceso al canjear el enlace nuevo.
- [x] Persistencia mediante SDK oficial y cierre de sesión visible.
- [x] Demo separada y diseño conservado.
- [x] Límites persistentes, cuerpos acotados y errores sin datos sensibles.
- [x] Integración HTTP real, pgTAP, linter SQL, lint, tipos y build.
- [x] Revisión de escritorio/móvil, teclado, persistencia y cierre de sesión en navegador.
- [x] Revisión del usuario: aprobada antes de comenzar Fase 4.

Resultados históricos y límites en `VERIFICACION-FASE-3.md`.

## Fase 4 · Sorteo seguro (aprobada)
- [x] Backtracking con Web Crypto y detección de imposibilidad por matching.
- [x] Solo 6–15 confirmados; sin autoasignaciones y restricciones bidireccionales.
- [x] Publicación backend atómica, bloqueo de evento, huella de revisión e idempotencia.
- [x] Confirmación explícita, estados de publicación y bloqueo de cambios incompatibles.
- [x] Revelación animada y deseos del destinatario, solo mediante sesión propia.
- [x] Pruebas reales de concurrencia, reversión, privacidad, recuperación y cardinalidad.
- [x] Revisión del usuario: Fase 4 aprobada.

Decisiones estadísticas y resultados en `VERIFICACION-FASE-4.md`. Sin despliegue ni recursos remotos.

## Fase 5 · Preparación de producción (preparada para revisión)
Alcance actualizado por solicitud del usuario; la experiencia privada se completó en Fases 3–4.
- [x] Revisar Auth, RLS, Edge, secretos, CORS, invitaciones y permisos.
- [x] Preparar Turnstile para correo y altas anónimas, sin servicios de pago obligatorios.
- [x] Preparar variables públicas/servidor y guardia de configuración productiva.
- [x] Revisar siete migraciones con manifiesto SHA-256, sin cambiar sorteo ni SQL.
- [x] Configurar SPA/cabeceras Vercel y desactivar publicación automática por Git.
- [x] Documentar proyecto remoto, callbacks exactos, SMTP y límites gratuitos.
- [x] Preparar checklist y recuperación sin modificar asignaciones.
- [x] Ejecutar regresión local y verificaciones de preparación.
- [ ] Revisión del usuario; detenerse antes de crear recursos o desplegar.

Procedimiento en `PRODUCCION.md`; resultados y límites en `VERIFICACION-FASE-5.md`.

## Publicación real (no autorizada)
Crear recursos y configurar credenciales únicamente tras autorización. Revisar dry-run remoto, aplicar migraciones no destructivas sobre el destino aprobado, desplegar Edge/Vercel y completar pruebas reales de SMTP/CAPTCHA/aislamiento antes de anunciar a la familia. La preparación local no constituye esa verificación remota.

## Decisiones confirmadas
- Supabase Auth con correo verificado/PKCE para organizador y Auth anónimo para participantes.
- Invitaciones de un uso durante 7 días. Acceso hasta terminar el día posterior al evento, máximo 90 días.
- SDK oficial para persistencia; cierre de sesión visible. Reemisión revoca accesos anteriores y conserva asignaciones.
- USD y `America/Panama` por defecto.
- No desplegar ni crear recursos remotos sin autorización. El estado demo no constituye control de acceso.
