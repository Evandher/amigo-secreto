# Arquitectura de persistencia, acceso y sorteo · Fase 5

Las Fases 1–4 están aprobadas. La Fase 5 prepara producción conservando el sorteo y sus siete migraciones. Todo se verifica en Supabase local; no hay infraestructura remota ni despliegues.

## Modelo

| Tabla | Contenido y garantías |
| --- | --- |
| `public.events` | UUID, organizador de `auth.users`, nombre, fecha, presupuesto, USD y `America/Panama` por defecto. Organizador no anónimo con correo confirmado. Identidad y propietario inmutables. |
| `public.participants` | UUID, evento, nombre, estado y confirmación coherentes. FK compuesta `(event_id,id)` y bloqueo por evento para limitar a 15 participantes. Se permiten eventos en preparación con menos de seis. |
| `private.invitations` | UUID y participante del mismo evento, hash SHA-256 único, vencimiento, canje y revocación. Un enlace pendiente por persona. El servidor genera 32 bytes criptográficos, guarda solo el hash y fija 7 días de vigencia. |
| `private.participant_sessions` | Metadatos de autorización con UUID y referencias a invitación, `auth.users` y `auth.sessions`. Identidad, sesión, evento y participante coherentes; vencimiento y revocación. No almacena access/refresh tokens ni emite sesiones. |
| `public.restrictions` | Par de UUID ordenados, único por evento; representa ambas direcciones. Impide autorrestricciones y cruces entre eventos mediante FKs compuestas. |
| `public.wishes` | UUID y participante del mismo evento; slots 1–3 únicos, descripción de hasta 300 caracteres y URL opcional http/https de hasta 2048 caracteres. |
| `public.assignments` | UUID, donante y receptor únicos por evento, sin autoasignación ni participantes ajenos. Valida confirmaciones y restricciones antes de persistir. Solo publica la operación backend transaccional. |
| `private.access_limits` | Contadores atómicos por ventanas fijas, con clave de ámbito y fecha. No guarda tokens en claro ni IP. Los registros antiguos se limpian al ejecutar el limitador. |
| `private.draw_publications` | Un registro por evento (PK/FK UUID), UUID de solicitud y fecha. Se escribe junto a asignaciones y publicación. No contiene el mapa de destinatarios y no tiene lectura cliente. |

Las nueve tablas tienen RLS activa. Los UUID de entidades se generan en PostgreSQL con `gen_random_uuid()`; el UUID de solicitud se genera en el cliente y solo identifica reintentos, nunca autoriza. Los índices cubren propiedad, referencias entre eventos, pares, hashes, identidad/sesión y vencimientos. Una identidad Auth solo representa una participación no revocada por evento. Puede participar en varios eventos.

La publicación exige 6–15 confirmados y asignaciones completas válidas, comprobadas al terminar la transacción. Los pendientes quedan excluidos y no pueden confirmar después. El padrón, restricciones y asignaciones se congelan después de publicar. Deseos y accesos pueden mantenerse sin modificar resultados. El cálculo real vive exclusivamente en `supabase/functions/_shared/draw.ts`; sus decisiones y límites están en `VERIFICACION-FASE-4.md`.

## Fronteras de confianza

La UI usa una clave publicable y el SDK oficial. No tiene permisos directos de escritura sobre tablas ni de ejecución de RPC privilegiadas. El esquema `private` no se expone en PostgREST. `draw_preview` y `draw_execute` pasan por la Edge Function `access` protegida; `my_result` deriva al donante desde su sesión y devuelve solo nombre y deseos de su destinatario. RLS conserva la misma protección en consultas directas.

La Edge Function `access` valida cada solicitud: origen, método, JWT con `getClaims`, usuario actual con `getUser`, tamaño y contrato exacto de entradas. El `sub` y `session_id` provienen del JWT verificado, nunca del cuerpo. Se exige rol `authenticated`, que también corresponde a los usuarios anónimos de Auth; eso por sí solo no otorga permisos de organizador.

La configuración `verify_jwt=false` evita el verificador de gateway heredado; no hace pública la operación sensible. El handler realiza verificación explícita con el SDK y falla cerrado ante cualquier error. Las pruebas envían JWT inválidos y solicitudes sin permiso para comprobar la negación real.

El servidor llama `public.access_command` con rol privilegiado. La función comprueba que la sesión Auth pertenece al actor y no venció. Las operaciones de administración comprueban propiedad y correo confirmado en la BD. Confirmación y deseos derivan al participante desde la autorización de esa sesión. Los UUID de participante enviados por el organizador siempre se validan contra su evento; los participantes no pueden elegir una identidad en el payload.

`private.access_command_core` contiene las operaciones y solo se ejecuta mediante la frontera validada; tampoco puede invocarse desde un cliente. Los helpers y funciones privilegiadas fijan `search_path=''` y usan nombres cualificados. No se confía en `user_metadata` para autorizar.

## Matriz de permisos

| Recurso | Sin sesión | Organizador verificado | Participante con autorización vigente |
| --- | --- | --- | --- |
| Eventos | Sin lectura | Sus eventos | Solo sus eventos autorizados |
| Participantes | Sin lectura | Padrón de su evento | Solo su propia ficha |
| Restricciones | Sin lectura | Las de su evento | Sin lectura |
| Deseos | Sin lectura | Sin lectura global | Propios y del destinatario después de publicación |
| Asignaciones | Sin lectura | Sin lectura global | RLS permite solo la propia después de publicación |
| Invitaciones, autorizaciones y límites | Sin acceso directo | Sin acceso directo | Sin acceso directo |
| Escrituras directas / RPC privilegiada | Denegadas | Denegadas | Denegadas |

La administración se realiza únicamente a través de la Edge Function validada. Ser propietario del evento no permite leer todas las asignaciones. Un organizador que participa usa su invitación y autorización individual; eso solo amplía la lectura de su propia asignación.

## Autenticación y recuperación

### Organizador

Correo verificado mediante enlace y PKCE, sin contraseña en el producto. El SDK guarda el verificador, intercambia el código y administra persistencia/refresco. Se pide abrir el correo en el mismo navegador. El código se retira de la barra antes de inicializar el cliente. Las plantillas de confirmación y acceso están en español, sin recursos externos ni analítica.

### Participante

El enlace contiene un secreto de 256 bits en el fragmento. Se retira inmediatamente de la barra y solo se mantiene en memoria. Abrir el enlace no consume la invitación: hace falta pulsar «Aceptar invitación privada», evitando consumo por vistas previas. Se utiliza la sesión oficial existente, o se crea una sesión Auth anónima. El canje se envía por POST a la Edge Function, que calcula SHA-256 y no registra el secreto.

El canje bloquea primero el evento y después la invitación, en el mismo orden que la reemisión. Consumo y autorización se persisten en una transacción; dos canjes concurrentes no pueden ganar. La autorización vence a las 00:00 de Panamá al comenzar el segundo día posterior al intercambio (incluye completo el día posterior), o 90 días desde su emisión, lo que ocurra antes.

El enlace demuestra posesión, no identidad familiar: debe compartirse individualmente. El organizador puede reemitir o revocar; ambas acciones cortan las autorizaciones anteriores sin cambiar deseos, ficha, confirmación ni asignaciones.

**Una sesión revocada no se reactiva al aceptar el enlace nuevo.** El servidor exige una sesión Auth nueva. Un participante anónimo ve «Renovar mi acceso privado» y decide explícitamente: el SDK cierra la sesión anterior y crea otra anónima antes de canjear. La interfaz advierte que otros intercambios del mismo navegador podrían pedir también un enlace nuevo. No se borran sus deseos ni asignaciones. Un usuario con correo vuelve a iniciar sesión con su correo y abre otra vez la invitación recibida.

Esto evita que un JWT anterior recupere acceso indirectamente después de un canje nuevo. RLS y la RPC verifican el `session_id` concreto, existencia en `auth.sessions`, `not_after`, autorización no expirada y ausencia de revocación. Cerrar sesión usa `signOut({scope:'local'})`; al eliminarse la sesión Auth se eliminan sus autorizaciones por FK. No se implementan JWT propios, cookies firmadas caseras ni una alternativa a Supabase Auth.

## Protección contra abuso

| Ámbito | Límite implementado |
| --- | --- |
| Solicitudes verificadas por identidad | 60 por minuto, incluidos JSON y formularios inválidos |
| Global de la función | 300 por minuto |
| Intentos de canje por identidad | 5 por 15 minutos |
| Intentos por hash de invitación | 5 por 15 minutos |
| Emisión por organizador | 30 invitaciones por hora |
| Alta anónima | Límite de Supabase Auth configurado en 30 por hora por IP en local |

El límite general se consume después de verificar la firma y antes de leer/parsear el cuerpo y consultar el usuario. Los intentos sensibles se contabilizan en una RPC independiente de la transacción de negocio, por lo que no desaparecen si esta falla. Las ventanas son fijas; sus bordes pueden permitir ráfagas consecutivas. Se devuelve `429` con un `Retry-After` conservador. No se usa Redis ni otro servicio.

Se limita el cuerpo a 32 KiB y el encabezado bearer a 8 KiB. Se rechazan claves inesperadas, suplantación de identidad en payload, fechas imposibles, presupuestos no válidos, URLs con credenciales o protocolos distintos de http/https. Los deseos admiten varios renglones. No se descargan URLs de deseos desde el servidor.

Los errores de invitación son genéricos. No se registran JWT, cuerpos, enlaces ni secretos, y las respuestas sensibles usan `Cache-Control: no-store`. `APP_ORIGINS` usa una lista exacta, sin wildcard; CORS no sustituye la autorización.

## UI, demo y configuración

`useWorkspaceState` exige una semilla explícita. `useDemoWorkspace` aporta únicamente datos ficticios; `useLiveWorkspace` parte vacío y carga datos del servidor. No hay fallback a participantes demo ante un fallo real. La demo no inicializa Auth. `PrivateApp` carga el SDK solo al entrar al acceso real.

El cliente solo referencia URL y clave publicable. Vite valida el entorno antes de empaquetar y rechaza variables privilegiadas o claves secretas. `.env.local`, volúmenes locales y evidencias de revisión están ignorados por Git. El arranque local filtra las claves de la salida de la CLI. Los contratos TypeScript del frontend se mantienen a mano; no se presentan como una exportación autogenerada de una instancia remota.

## Verificación y despliegue pendiente

Docker y la pila Supabase local funcionan. Las migraciones, pgTAP, linter SQL, Auth/correo/Edge Functions/PostgREST reales y revisión de navegador se ejecutaron. Los resultados de acceso están en `VERIFICACION-FASE-3.md` y los del sorteo en `VERIFICACION-FASE-4.md`; PGlite se conserva como prueba rápida, no como sustituto de la integración real.

No hay proyecto remoto enlazado ni despliegue. La UI Turnstile ya está preparada: el SDK envía `captchaToken` a Auth para correo/altas anónimas y se renueva tras cada intento. Auth debe validar el token con el secreto configurado en el Dashboard; no se confía en el estado del widget. Demo/local sin clave no cargan scripts de Cloudflare. No se afirma haber verificado CAPTCHA productivo ni SMTP externo.

Vercel Production exige URL remota HTTPS estándar, clave publicable, modo live y site key Turnstile. La CSP admite scripts propios/Turnstile, conexiones Supabase/Turnstile y estilos inline para Motion, sin marcos externos salvo el widget. Los previews no reciben variables productivas; Git deployments permanecen desactivados.

El backend exige orígenes canónicos exactos y HTTPS en remoto, sin fallback local; una configuración vacía o inválida falla cerrada. `ACCESS_DISABLED=true` pausa todas las operaciones de Edge con 503, sin borrar datos ni cambiar RLS. Se conservan autenticación, permisos, límites y semántica del sorteo.

La configuración y pasos que requieren intervención se documentan en `PRODUCCION.md`, `CHECKLIST-PUBLICACION.md` y `RECUPERACION.md`. El manifiesto `deploy/migrations.sha256.json` detecta cambios respecto del SQL revisado; no reemplaza revisar migraciones ni respalda datos.

## Referencias oficiales

- [Auth anónimo](https://supabase.com/docs/guides/auth/auth-anonymous).
- [Sesiones oficiales y session_id](https://supabase.com/docs/guides/auth/sessions).
- [Verificación con getClaims](https://supabase.com/docs/reference/javascript/auth-getclaims).
- [Seguridad de Edge Functions](https://supabase.com/docs/guides/functions/auth).
- [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
- [Plantillas de correo locales](https://supabase.com/docs/guides/local-development/customizing-email-templates).
