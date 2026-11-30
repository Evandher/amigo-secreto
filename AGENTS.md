# Amigo Secreto

## Alcance y flujo
- Trabajar por fases. Fases 1–4 aprobadas. Fase 5 autorizada: preparar producción y documentar Supabase/Vercel, sin crear recursos remotos ni desplegar. Detenerse antes de la publicación real.
- Mantener demo separada del acceso real. Organizadores y participantes usan correo verificado y contraseña mediante Supabase Auth, con PKCE para confirmación/recuperación. Las sesiones anónimas anteriores conservan acceso y pueden vincularse al mismo UUID Auth verificado. Invitaciones de un uso de 7 días. Acceso hasta terminar el día posterior al evento, máximo 90 días. Persistencia mediante SDK oficial y cierre de sesión visible.
- Reemitir debe revocar accesos anteriores sin tocar asignaciones. USD y America/Panama por defecto.
- Participantes y organizadores usarán Supabase Auth; `private.participant_sessions` solo almacena metadatos de autorización ligados a sesiones Auth reales.
- `private.participant_accounts` conserva la autorización de la cuenta entre sesiones Auth reales. No vincular identidades por nombre o correo suministrado por el cliente. Reemitir o revocar también invalida esta vinculación, conservando confirmación, deseos y asignaciones.
- Para fichas existentes, el organizador puede autorizar un correo en `private.account_enrollments`. Solo el correo verificado que Auth informa para el UUID actual puede adoptar esa autorización vigente. Mantener los accesos anteriores hasta que complete la vinculación y conservar todos los datos del sorteo.
- No desplegar ni crear recursos de pago sin autorización explícita.
- Mantener interfaz, errores y documentación en español.
- Conservar datos demo aislados en `src/demo`; no presentarlos como datos reales.
- Mantener componentes, páginas, hooks y servicios separados. No agregar infraestructura sin necesidad.

## Comprobaciones
- Ejecutar `npm run lint`, `npm run typecheck`, `npm test` y `npm run build` ante cambios funcionales.
- Verificar escritorio y móvil, teclado, contraste y reducción de movimiento al cambiar la UI.
- Documentar resultados reales y limitaciones; nunca afirmar comprobaciones no ejecutadas.

## Seguridad para fases posteriores
- Sorteo solo en servidor, con aleatoriedad criptográfica y publicación transaccional e idempotente.
- Nunca incluir service role ni secretos en variables `VITE_*`.
- Tokens aleatorios almacenados como hash, sesiones privadas con expiración y canje limitado.
- Derivar identidad de sesión validada; no confiar en un identificador enviado por el cliente.
- RLS restrictiva; organizador sin lectura global de asignaciones por defecto.
- Validar entradas, permisos y URLs en servidor. No registrar tokens ni enlaces privados.
- Versionar cambios de BD en `supabase/migrations`; no cambiar un esquema remoto manualmente.
