# Auditoría previa a aplicar las siete migraciones

Fecha: 5 de noviembre de 2026, `America/Panama`. Proyecto `brvvycsxkupybqnxhzzt`.

**Recomendación: preparados para aplicar las siete migraciones en orden, únicamente tras autorización explícita.** No se encontraron bloqueantes en la revisión del SQL ni colisiones en el destino consultado. Esto no equivale a verificar una instalación remota ya aplicada ni a autorizar despliegues.

## Comprobación remota realizada

Se ejecutó exclusivamente esta consulta de catálogos, con contraseña oculta y sin credenciales en argumentos/archivos:

```text
npx --no-install supabase db query --read-only --file output/auditoria-pre-migracion.sql --remote=postgresql://postgres.brvvycsxkupybqnxhzzt@aws-0-us-east-2.pooler.supabase.com:5432/postgres?sslmode=require
```

Resultado: código 0, `transaction_read_only=on`, PostgreSQL **17.11**, rol `postgres`.

- Cero relaciones, rutinas y tipos independientes preexistentes en `public`/`private`; cero políticas en esos esquemas. `public` existe con propietario `pg_database_owner`; `private` no existe todavía.
- Disponibles y con tipos compatibles: `auth.users.id`, `is_anonymous`, `email_confirmed_at`; `auth.sessions.id`, `user_id`, `not_after`.
- Disponibles `auth.uid()`, `auth.jwt()` y `pg_catalog.gen_random_uuid()`.
- El rol de conexión puede crear esquema/objetos en `public` y referenciar ambas tablas Auth.
- Roles `anon`, `authenticated` y `service_role` presentes. Los dos primeros no son superusuarios ni evaden RLS; `service_role` tiene bypass de RLS, como corresponde a su uso privilegiado.
- Se observaron los seis event triggers con nombres de la distribución de Supabase/PostgREST (`issue_*`, `pgrst_*`). No son objetos de la app ni colisionan con sus nombres. Su presencia coincide con el [esquema de plataforma publicado por Supabase](https://github.com/supabase/postgres/blob/develop/migrations/schema-17.sql); no se hizo auditoría del código interno de toda la plataforma.

No se consultaron datos personales, invitaciones, tokens ni asignaciones. El informe filtrado quedó en `output/auditoria-remota-resultado.json`, ignorado por Git. El historial vacío se comprobó en el dry-run anterior; no se modificó ni reparó.

## Revisión de los siete archivos

`npm run check:release` aprobó los siete hashes SHA-256 y su orden. No se editaron las migraciones.

| Orden / versión | Dependencias y resultado |
| --- | --- |
| 1 · `20261105000100_persistence.sql` | Crea esquema privado, siete tablas iniciales, UUID/FK, índices, triggers, integridad y RLS. Depende de Auth/roles/builtins, confirmados en el destino. |
| 2 · `20261105000200_access_policies.sql` | Usa las tablas anteriores; agrega helpers y políticas de lectura por propietario/sesión. Sin DML para clientes ni lectura global de asignaciones del organizador. |
| 3 · `20261105180000_real_access.sql` | Agrega límites persistentes y operaciones servidor. Comprueba sesión Auth vigente, correo verificado/propiedad y deriva la participación de la sesión. Funciones administrativas solo para rol servidor. |
| 4 · `20261105180100_single_participation.sql` | Índice único de identidad activa por evento. En una instalación nueva no hay duplicados preexistentes que impidan crearlo. |
| 5 · `20261105180200_request_limits.sql` | Reemplaza el limitador anterior, conservando grants restrictivos. La limpieza de contadores está dentro del cuerpo, no se ejecuta durante esta migración. |
| 6 · `20261105180300_revoked_session_recovery.sql` | Mueve/renombra la RPC anterior al esquema privado, revoca ejecución directa y crea el wrapper que impide reactivar una sesión revocada. Requiere el orden anterior. |
| 7 · `20261105190000_secure_draw.sql` | Agrega el registro privado de publicación, cambia la validación a 6–15 confirmados y publica bajo bloqueo/transacción. Conserva el router anterior privado y la lectura individual del resultado. |

### RLS, funciones y permisos

Las nueve tablas finales habilitan RLS. Sin sesión no hay lectura de tablas de la app; clientes autenticados no tienen DML. Las políticas limitan padrón y datos al propietario o participante autorizado, deseos a propios/destinatario y asignaciones únicamente al donante con publicación confirmada. No existe una política de lectura global de resultados para el organizador.

Las 18 funciones `SECURITY DEFINER` finales fijan `search_path=''` y usan referencias de tablas/esquemas cualificadas. No hay SQL dinámico con entradas del cliente. El trigger de actualización de deseos es invoker y también fija el path. Las revocaciones de `PUBLIC`/`anon`/`authenticated` ocurren dentro de las mismas transacciones de creación. Esto sigue la [recomendación de PostgreSQL](https://www.postgresql.org/docs/17/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY).

Se contrastó el estado final instalado en la pila local mediante una consulta de catálogos de solo lectura: `anon` no ejecuta ninguna de esas funciones; `authenticated` solo los cinco helpers RLS previstos; `public.access_command` y `access_rate_limit` solo habilitan al servidor. Los routers privados tampoco son invocables directamente por `service_role`, pero el propietario de los wrappers puede llamarlos. Las comprobaciones locales no sustituyen verificar nuevamente grants/RLS tras la instalación remota.

Las FK compuestas impiden cruces entre eventos. Checks y unicidad impiden autoasignaciones, donantes/receptores duplicados, deseos fuera de slots 1–3 y confirmaciones incoherentes. La publicación final exige cardinalidad completa de confirmados y restricciones respetadas. El bloqueo de evento serializa cambios y publicación; los reintentos publicados no regeneran resultados.

## Riesgos y observaciones

1. **Permisos de alcance amplio — controlado para este destino vacío.** La primera migración revoca `CREATE` en `public` y ajusta permisos sobre todo `private`. Sobre una base compartida podría afectar otras aplicaciones. La consulta actual no encontró objetos ajenos en esos esquemas; no reutilizar este plan sin revisar si el destino cambia.
2. **Vigencia de invitaciones — endurecimiento no bloqueante para la instalación.** El CHECK de `private.invitations` admite hasta 14 días, mientras `private.issue_participant_invitation` emite exactamente 7. Los clientes no insertan directamente y el flujo actual cumple los 7 días, pero una escritura administrativa podría excederlos. Conviene alinear el CHECK mediante una migración nueva revisada si se quiere imponer esa regla también a administradores. No se cambió silenciosamente el SQL auditado.
3. **Transacción por archivo, no por todo el lote.** Los siete archivos usan `BEGIN/COMMIT`; si uno falla, los anteriores pueden quedar aplicados. No exponer el backend hasta completar los siete y revisar permisos. Ante fallo, consultar historial y corregir hacia adelante; no resetear ni borrar para forzar la aplicación.
4. **Confianza privilegiada.** Las funciones definer y `service_role` tienen capacidad de superar RLS. La clave servidor debe seguir fuera del frontend y `private` fuera de los esquemas expuestos por la API. Esta auditoría SQL no certifica configuración de API, SMTP, CAPTCHA, hosting o gestión de secretos remotos.

No hay `DROP`, `TRUNCATE`, seeds ni DML ejecutado a nivel superior para eliminar o cambiar registros existentes. Los `DELETE/UPDATE/INSERT` revisados son cuerpos de funciones, no operaciones ejecutadas al crearlas. Sí existen FK `ON DELETE CASCADE`: una eliminación administrativa futura puede borrar datos dependientes; conservar backups y un procedimiento de mantenimiento.

## Alcance y detención

En esta auditoría solo hubo lectura de archivos, `check:release`, consultas locales de catálogos y una consulta remota `--read-only`. No se ejecutaron migraciones, cambios de permisos, escrituras de datos, reparaciones de historial, resets ni despliegues. Las pruebas de integración de fases anteriores no se repitieron con fixtures durante esta revisión, para mantenerla sin escrituras de datos.

La ausencia de conflictos es una instantánea del momento consultado. Después de una futura aplicación autorizada, verificar las nueve tablas, RLS, grants y las siete versiones antes de publicar servicios. **Esperando autorización explícita; no se aplicó ninguna migración.**
