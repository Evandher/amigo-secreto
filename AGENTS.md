# Amigo Secreto

## Alcance y flujo
- Trabajar por fases. La fase 1 es una demo local; no iniciar la fase 2 hasta la revisión del usuario.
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
