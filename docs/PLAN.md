# Plan por fases

## Fase 1 · Base y experiencia demo (actual)
- [x] Inspeccionar directorio y crear estructura modular inicial.
- [x] Configurar React/TypeScript/Vite, Tailwind, Motion, ESLint y Vitest.
- [x] Crear resumen, participantes, deseos y revelación navegables.
- [x] Diseñar formularios, diálogos, avisos, estados pendientes/confirmados y vacíos.
- [x] Aislar datos demo y explicar ausencia de persistencia.
- [ ] Revisión del usuario antes de continuar.

Criterio: instalación reproducible, lint/typecheck/tests/build correctos, navegación usable en móvil y escritorio. Los resultados concretos se registran en `docs/VERIFICACION.md`.

## Fase 2 · Esquema e integridad (pendiente)
Configurar Supabase CLI local y migraciones SQL versionadas. Eventos, participantes, invitaciones, sesiones, restricciones, deseos y asignaciones. Constraints únicos para donante/receptor, integridad de pertenencia al evento, fechas e índices. Normalizar pares bidireccionales. RLS deny-by-default. Pruebas de aislamiento entre eventos y roles.

## Fase 3 · Acceso privado (pendiente)
Autenticación de organizador y permisos de propiedad en servidor. Invitaciones con tokens criptográficos y solo hash persistido. Canje mediante Edge Function por sesión privada expirable, rate limiting persistente y revocación. No exponer tokens en logs; retirar el token de la URL tras el canje. Definir transporte y expiración de sesión antes de implementar. Integrar enlaces individuales para compartir manualmente por WhatsApp. Nunca confiar en identidad enviada por el cliente.

## Fase 4 · Sorteo seguro (pendiente)
Backtracking aleatorizado con Web Crypto, prevalidación de restricciones e imposibilidad. Solo participantes confirmados, entre 6 y 15. Operación exclusivamente backend, bloqueo del evento e idempotencia. Publicación atómica de todas las asignaciones y transición de estado mediante transacción SQL. Pruebas de propiedades: no autoasignaciones, unicidad, restricciones, imposibilidad, concurrencia y reversión. Organizador sin acceso general a asignaciones.

## Fase 5 · Integración de experiencia privada (pendiente)
Servicios y hooks separados; extraer páginas de composición. Persistir hasta tres deseos con validación servidor y enlaces http/https. Revelar solo el destinatario autorizado y sus deseos. Estados reales de carga, error, sesión expirada, vacío y sorteo publicado; reintentos seguros. Integrar múltiples eventos sin mezcla de información.

## Fase 6 · Calidad y preparación de despliegue (pendiente)
Pruebas de integración RLS/Edge Functions y recorridos completos. Validar accesibilidad, móvil, reducción de movimiento y errores. Documentar variables, comandos CLI, migraciones, secretos, rollback y Vercel. Ejecutar lint, typecheck, tests y build. Desplegar únicamente con autorización; no crear recursos de pago sin permiso.

## Decisiones pendientes
- Definir identidad del organizador (propuesta: Supabase Auth con enlace de acceso).
- Definir revocación, duración y transporte de sesiones privadas sin cuentas para participantes.
- El presupuesto demo utiliza USD; confirmar moneda y zona horaria antes de persistir eventos.
- El estado demo no constituye control de acceso ni permite validar garantías del backend.
