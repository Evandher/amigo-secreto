# Verificación de Fase 2

Fecha: 4 de noviembre de 2026, zona `America/Panama`.

## Entorno

- Windows/PowerShell, Node.js 22.14.0, npm 11.6.0.
- Supabase CLI 3.0.0 instalada como dependencia local; `supabase init` completado.
- Docker CLI 28.1.1 instalada, motor Docker no disponible (pipe `docker_engine` inexistente).
- No hay proyecto remoto enlazado, claves reales ni servicios desplegados.

## Resultados

| Comprobación | Resultado |
| --- | --- |
| Instalación de dependencias | Correcta; última instalación reportó 0 vulnerabilidades |
| `npm run lint` | Correcto |
| `npm run typecheck` | Correcto, incluye pruebas TypeScript |
| `npm test` | 3 archivos, 65 pruebas correctas |
| `npm run format:check` | Correcto |
| `npm run build` | Correcto, salida `dist` |
| `git diff --check` | Sin errores de whitespace; avisos normales de conversión LF/CRLF |
| `npm run db:start` | Intentado; falla por motor Docker no disponible |
| `db:reset`, `db:test`, `db:lint` | No ejecutados: requieren la pila local activa |

## Cobertura SQL ejecutada

51 pruebas aplican las dos migraciones reales sobre PostgreSQL embebido (PGlite), con roles `anon`, `authenticated` y `service_role`, `SET ROLE` y claims de solicitud de prueba. Incluyen:

- RLS en siete tablas y ausencia de permisos de escritura cliente.
- Aislamiento entre eventos, organizadores y participantes, incluso con filtros explícitos por UUID ajenos.
- FKs compuestas que impiden mezclar participantes y eventos en asignaciones, deseos, invitaciones y restricciones.
- Donante/receptor únicos, no autoasignaciones y restricciones bidireccionales.
- Máximo 15 participantes y tres deseos, slots únicos y rechazo de enlaces javascript.
- Hashes en formato válido, expiración y una sola invitación pendiente por persona.
- Identidad Auth y sesión coherentes; revocación por autorización, invitación, vencimiento o eliminación de sesión Auth.
- Negación de privilegios de organizador a usuarios anónimos, incluso manipulando el claim `is_anonymous` de prueba.
- Organizador sin lectura global de deseos/asignaciones; participante sin revelación anticipada ni asignaciones ajenas.
- Publicación incompleta rechazada, comprobación diferida de restricciones y datos publicados congelados.
- Limpieza por cascada al eliminar un evento desde el rol de mantenimiento.

Las otras 14 pruebas cubren configuración pública (12) y cuenta regresiva (2). No son pruebas de un sorteo: las asignaciones del arnés son fijas y ficticias.

## Revisión visual y funcional

Se comprobó el resumen en escritorio y móvil (viewport solicitado 390 × 844), conservando la composición y colores anteriores. En móvil, ancho de documento y viewport coinciden (390), sin desbordamiento horizontal. El navegador no reportó errores de consola durante el recorrido final.

Se probaron las cuatro pantallas, alta demo de un participante con UUID, adición de una restricción, agregado de un deseo, confirmación y revelación ilustrativa. Tras recargar vuelve el padrón original de ocho personas. La demo no importa los servicios Supabase. La vista previa quedó en `http://localhost:5174/`; la captura de revisión está en `output/fase-2-demo.png` (ignorada por Git).

Durante la revisión se reinició Vite para renovar su caché de dependencias tras las instalaciones; la carga posterior funcionó.

## Límites pendientes

PGlite ejecuta PostgreSQL real, pero el arnés sustituye únicamente las tablas y helpers Auth usados por RLS. No prueba firmas JWT, PKCE, correo, CAPTCHA, refresh tokens, PostgREST, Edge Functions, canje o rate limiting. Tampoco prueba concurrencia de conexiones ni garantiza compatibilidad de todo el servicio Supabase.

La suite pgTAP preparada tiene 18 aserciones y fixtures transaccionales para la pila Supabase local real. No se afirma que haya pasado: falta activar Docker, ejecutar las migraciones con la CLI y correr `npm run db:test` y `npm run db:lint`. El callback y los flujos de acceso todavía no existen. La Fase 3 no está iniciada.

## Cierre posterior de la verificación pendiente · 5 de noviembre de 2026

El texto anterior conserva el resultado original de Fase 2. Antes de iniciar Fase 3 se comprobó que Docker Desktop respondía fuera del aislamiento de ejecución, se arrancó la pila Supabase real y se aplicaron ambas migraciones. pgTAP completó sus 18 aserciones y el linter SQL no encontró errores. La reconstrucción local desde migraciones también se ejecutó. La condición pendiente quedó resuelta, sin sustituir estas comprobaciones por PGlite. La Fase 3 se autorizó y comenzó después; ver `VERIFICACION-FASE-3.md`.
