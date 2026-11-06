# Recuperación ante fallos

Procedimiento preparado; no ejecutado en un proyecto remoto. Cualquier cambio remoto o restauración exige autorización y confirmar el destino. Nunca usar `db reset --remote`, borrar asignaciones o sortear de nuevo para arreglar un despliegue.

## Separar los problemas

| Síntoma | Primera comprobación | Recuperación conservadora |
| --- | --- | --- |
| 404 en callback/invitación | Rewrites y salida `dist` | Volver al último frontend compatible; no tocar BD |
| Error CSP/CORS | Cabeceras y origen canónico exacto | Corregir configuración y construir/publicar de nuevo con autorización |
| CAPTCHA falla | Hostname, site/secret key, CSP y bloqueo de scripts | Corregir el par en Auth/Vercel; no desactivar la validación para admitir usuarios |
| No llega correo | Cuotas, remitente, SPF/DKIM, SMTP, spam y tracking | Reintentar tras corregir; no desactivar verificación/PKCE |
| Acceso perdido | Sesión SDK, invitación consumida o autorización expirada | Reemitir según reglas; no alterar asignaciones ni alargar vencimientos |
| Incertidumbre tras publicar | Estado del evento y respuesta idempotente | Reabrir/reintentar: devuelve el sorteo existente. No crear uno nuevo |
| Base pausada o cuota agotada | Estado y Usage del proveedor | Reactivar/esperar o pedir decisión de plan; no cambiar a pago automáticamente |

## Contención y rollback de código

1. Registrar hora, commit y operación fallida sin secretos. Mantener la familia informada sin publicar enlaces privados.
2. Si hay fallos de backend o riesgo de escrituras, activar `ACCESS_DISABLED=true` en secretos de Edge y redeplegar la misma función autorizada para asegurar que todos los workers lo reciban. Responde 503 con `Retry-After`, sin tocar datos. **No es revocación de RLS/Auth:** las lecturas directas que ya estén permitidas por RLS siguen disponibles; para un incidente de credenciales hace falta tratar además esos permisos/secretos.
3. Capturar backup antes de reparar. Si el fallo es solo frontend, seleccionar en Vercel el despliegue previamente aprobado y compatible, según las opciones de rollback/redeploy disponibles en la cuenta. Las variables Vite quedaron incluidas en ese build; revisar que sus URLs/keys sigan vigentes. No volver a un build de otra base.
4. Para Edge, restaurar el código de la revisión aprobada y desplegar únicamente `access` tras autorización; no usar `--prune`. Mantener compatibilidad con la BD actual. No revertir migraciones SQL aplicadas: preparar una migración correctiva nueva y probarla localmente antes de autorizarla.
5. Verificar acceso y mismo resultado publicado; retirar mantenimiento (`ACCESS_DISABLED=false`, redeploy) y repetir pruebas mínimas. La promoción del código no revierte datos ni reemite invitaciones automáticamente.

## Copias para Free

Después de autorizar conexión al proyecto, guardar exportaciones lógicas siguiendo la [guía oficial CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). CLI 3 usa `--remote`. Con referencia verificada y carpeta privada `backups/` (ignorada por Git):

```powershell
npx supabase db dump --remote=$productionRef --role-only --file backups/roles.sql
npx supabase db dump --remote=$productionRef --file backups/schema.sql
npx supabase db dump --remote=$productionRef --data-only --use-copy --file backups/data.sql
npx supabase db dump --remote=$productionRef --schema supabase_migrations --file backups/history-schema.sql
npx supabase db dump --remote=$productionRef --schema supabase_migrations --data-only --use-copy --file backups/history-data.sql
```

No se ejecutaron esos comandos remotos. Crear la carpeta antes; no sobreescribir la última copia buena: usar directorio por fecha/commit. Los dumps de datos pueden incluir Auth y contienen datos sensibles. Verificar que están presentes `public`, `private`, usuarios/identidades/sesiones Auth necesarios y el historial; un dump de `public` solamente no es copia completa. Conservar código/plantillas, ajustes Auth/SMTP/CAPTCHA y secretos aparte en el gestor. Cifrar la copia y conservar una segunda fuera del equipo. Confirmar integridad y practicar restauración aislada antes de depender de ella.

La copia posterior al sorteo es esencial. Si la última copia es anterior a la publicación y se perdió la BD, no se pueden reconstruir los destinatarios originales generando otro sorteo: detenerse y tratar la pérdida con el organizador.

## Restaurar datos: procedimiento controlado

- Priorizar recuperación del proyecto original cuando el proveedor la ofrezca y exista copia aplicable. En Free no prometer PITR ni backups diarios recuperables.
- No importar SQL sobre producción activa como primer intento. Preparar un destino aislado autorizado con versión PostgreSQL compatible; seguir los pasos de la guía oficial, incluidas tablas administradas de Auth, historial y particularidades de permisos/cifrado si correspondieran.
- El estado publicado congela hijos mediante triggers. Un restore normal que reinsertara filas con esos triggers activos puede fallar. La guía oficial usa un contexto de restauración con triggers suspendidos dentro de una transacción; es una operación privilegiada de mantenimiento, **no un cambio a la lógica o permisos de la app**, y no se ejecuta automáticamente aquí.
- Verificar la copia en ese destino: FK, las nueve tablas con RLS, grants de `verify-security.sql`, sesiones/autorizaciones coherentes, número de asignaciones y mismo destinatario por donante. Probar con usuarios autorizados sin exponer el mapa.
- Si se cambian claves/proyecto, pueden invalidarse sesiones y requerirse nuevos enlaces. Reemitir sin tocar asignaciones; no preservar JWT antiguos por conveniencia. Conservar las fechas de expiración originales.
- Solo después de ese ensayo, autorización y ventana de mantenimiento, acordar restauración/promoción al destino definitivo. Actualizar URLs, CAPTCHA, SMTP y frontend si cambió el origen. Reabrir con pruebas mínimas y backup nuevo.

No se afirma haber probado un restore remoto ni se incluye un comando que deshabilite triggers en producción para copiar y pegar sin revisión. El ensayo de restauración con el proveedor/configuración elegidos es una intervención pendiente del propietario antes de asumir garantías de recuperación.
