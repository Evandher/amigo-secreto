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

## Fase 3 · Acceso privado (implementada para revisión)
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
- [ ] Revisión del usuario antes de comenzar la Fase 4.

Resultados concretos y límites en `VERIFICACION-FASE-3.md`. No hay algoritmo de sorteo, despliegue ni recursos remotos creados.

## Fase 4 · Sorteo seguro (pendiente)
Backtracking aleatorizado con Web Crypto, prevalidación de restricciones e imposibilidad. Solo participantes confirmados, entre 6 y 15. Operación exclusivamente backend, bloqueo del evento e idempotencia. Publicación atómica de todas las asignaciones y transición de estado mediante transacción SQL. Pruebas de propiedades: no autoasignaciones, unicidad, restricciones, imposibilidad, concurrencia y reversión. Organizador sin acceso general a asignaciones.

## Fase 5 · Integración de experiencia privada (pendiente)
La conexión, deseos y aislamiento entre eventos se implementaron al completar el acceso real en Fase 3. Después del sorteo, conectar la revelación del destinatario y sus deseos, y completar estados de publicación/reintento sin exponer asignaciones ajenas.

## Fase 6 · Calidad y preparación de despliegue (pendiente)
Pruebas de integración RLS/Edge Functions y recorridos completos. Validar accesibilidad, móvil, reducción de movimiento y errores. Documentar variables, comandos CLI, migraciones, secretos, rollback y Vercel. Ejecutar lint, typecheck, tests y build. Desplegar únicamente con autorización; no crear recursos de pago sin permiso.

## Decisiones confirmadas
- Supabase Auth con correo verificado/PKCE para organizador y Auth anónimo para participantes.
- Invitaciones de un uso durante 7 días. Acceso hasta terminar el día posterior al evento, máximo 90 días.
- SDK oficial para persistencia; cierre de sesión visible. Reemisión revoca accesos anteriores y conserva asignaciones.
- USD y `America/Panama` por defecto.
- No desplegar ni crear recursos remotos sin autorización. El estado demo no constituye control de acceso.
