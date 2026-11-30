# Publicar Amigo Secreto con Supabase y Vercel

Preparación de Fase 5 · 5 de noviembre de 2026. **Esta guía no autoriza ni ejecuta recursos remotos o despliegues.** Los pasos marcados «intervención» se realizan después de aprobar la publicación. La lógica del sorteo y las siete migraciones existentes se conservan.

## 1. Elegir antes de crear cuentas o recursos

**Intervención del propietario:** confirmar el nombre público de la aplicación, región de Supabase, cuenta personal de Vercel, remitente de correo y proveedor SMTP. Propuesta mínima: Supabase Free, Vercel Hobby para uso familiar no comercial y Turnstile Free. No hacen falta Vercel Functions, Storage, Realtime, Branching de pago, dominio personalizado de Supabase ni otros microservicios.

Se puede usar `https://NOMBRE.vercel.app` sin comprar un dominio web. El correo es una decisión separada: usar un SMTP existente autorizado o un proveedor con cuota gratuita. Resend es un ejemplo, no una dependencia del código; requiere verificar un dominio de envío. Si no tienes dominio/remitente apto, resolverlo antes de publicar. No se promete costo cero cuando falta un dominio de correo. Consultar [costos y límites](COSTOS-Y-OPERACION.md).

Todos los nombres `REEMPLAZAR` son marcadores, no proyectos existentes. Anotar en un registro privado: propietario de las cuentas, referencia del proyecto, región, origen canónico, remitente, fecha y commit aprobado. Guardar contraseñas, PAT y secretos en un gestor; no en este registro versionado.

## 2. Verificar el repositorio local

Usar Node 22.x (verificado con 22.14) y la CLI fijada por `package-lock.json`. Docker debe estar activo.

```powershell
npm ci
npm run lint
npm run typecheck
npm test
npm run format:check
npm run build
npm run check:release
npm run db:start
npm run typecheck:edge
npm run db:test
npm run db:lint
```

Dejar `npm run functions:serve` en otra terminal y ejecutar `npm run test:integration`. Esta suite solo acepta Supabase local; crea y limpia fixtures, no se debe adaptar para producción. `db:reset` reconstruye y borra la base **local**: usarlo solo si es descartable, nunca contra producción.

`check:release` compara las siete migraciones con `deploy/migrations.sha256.json`, normalizando CRLF/LF, y revisa rutas/cabeceras. Si falla, investigar; no regenerar el manifiesto para ocultar una diferencia. Las migraciones publicadas no se editan: los cambios futuros van en archivos nuevos.

`npm run preview:production` sirve `dist` en `http://localhost:4174` con las rutas y cabeceras de `vercel.json`. Es una herramienta local de revisión, no un servidor para publicar ni una simulación de todos los servicios Vercel. Su CSP productiva bloquea Supabase por HTTP local; revisar ahí demo/SPA/cabeceras y usar Vite normal para integración con Docker. Se detiene con Ctrl+C.

## 3. Crear Supabase remoto — intervención y autorización

Después de autorizarlo, crear manualmente un proyecto **Free** en una organización elegida, con región cercana a la familia y contraseña fuerte guardada. No activar complementos ni cambiar a un plan de pago. Verificar en Dashboard que el proyecto está listo y registrar su referencia real.

En Data API, exponer `public`; `private` nunca debe figurar como esquema expuesto. No habilitar Storage o Realtime para esta aplicación. Usar la URL estándar `https://REF.supabase.co` y una clave **publishable** moderna. El guard de producción y la CSP actuales requieren ese dominio estándar; un dominio propio del backend exige revisar primero la política CSP.

En Auth:

- Habilitar proveedor Email, registro de usuarios y **Confirm email**. Conservar confirmación doble para cambios de correo.
- Conservar **Anonymous sign-ins** durante la transición de los accesos anteriores. Los nuevos participantes usan correo verificado y contraseña. La identidad sigue siendo Supabase Auth.
- Mantener rotación de refresh tokens; JWT de acceso de una hora es suficiente. No contratar controles de sesión avanzados para sustituir las autorizaciones de 90 días que ya verifica la aplicación.
- No habilitar proveedores, vinculación manual ni flujos de contraseña que la app no usa.
- Configurar CAPTCHA y SMTP en los pasos siguientes antes de admitir usuarios.

El archivo `supabase/config.toml` configura el entorno local y la política de gateway de la función. **No ejecutar `supabase config push` con esta configuración local:** sus URLs localhost y correo de desarrollo no son configuración productiva. Los ajustes remotos de Auth se realizan manualmente y se verifican en el Dashboard.

## 4. Preparar Vercel y el origen, sin publicar todavía — intervención

Elegir el nombre disponible del proyecto y su URL estable `https://NOMBRE.vercel.app`. Importar el repositorio solo cuando se autorice crear el recurso. El botón final **Deploy** de la importación puede publicar inmediatamente: dejarlo para el paso 10.

Configuración preparada en `vercel.json`:

- Framework Vite, Node 22.x, instalación `npm ci`, build `npm run build`, salida `dist`.
- `/auth/callback` y `/invitacion` se sirven con `index.html`; `/` ya es la entrada SPA. No se necesita servidor Node en Vercel.
- Git deployments desactivados (`git.deploymentEnabled=false`): un push no debe publicar automáticamente. Mantenerlo hasta acordar una política de releases. No se incluyeron workflows de publicación.
- Cabeceras `no-referrer`, `nosniff`, protección contra marcos, permisos de cámara/micrófono/ubicación desactivados y CSP.

La CSP permite únicamente scripts propios y Turnstile, conexiones a Supabase estándar y Turnstile, y estilos inline para Motion. No permite `unsafe-eval`, objetos ni incrustar la app en otros sitios. El comodín `*.supabase.co` en conexiones es una limitación explícita de una cabecera estática compartida; no concede permisos de datos ni CORS. No añadir analítica, scripts o recursos externos sin revisar esta política.

Usar el mismo origen canónico en todas partes:

| Configuración | Valor que debes sustituir |
| --- | --- |
| Supabase Auth → Site URL | `https://NOMBRE.vercel.app` |
| Supabase Auth → Redirect URLs | `https://NOMBRE.vercel.app/auth/callback` |
| Edge Function → `APP_ORIGINS` | `https://NOMBRE.vercel.app` (sin slash final) |
| Turnstile → Hostname | `NOMBRE.vercel.app` (sin esquema ni ruta) |

No autorizar `*.vercel.app` ni previews arbitrarias. Preview se queda en demo sin claves de producción. Si necesitas staging real, usar proyecto y widget separados, con un origen estable autorizado; es opcional y no se crea en esta fase. Si agregas un dominio propio de frontend, decidir cuál será canónico, actualizar todas las listas exactas y conservar el dominio anterior mientras existan invitaciones válidas.

## 5. Preparar correo SMTP real — intervención

El SMTP incluido por defecto en Supabase es para pruebas y restringe destinatarios; no es una solución de correo familiar productiva. Configurar Custom SMTP en Auth con host, puerto TLS, usuario, contraseña y remitente verificado. [Configuración SMTP oficial](https://supabase.com/docs/guides/auth/auth-smtp).

Ejemplo opcional con Resend: host `smtp.resend.com`, puerto 465/TLS, usuario `resend`, contraseña API key del proveedor. Guardarla **solo en Auth → SMTP**. Primero verificar el dominio/remitente y sus registros SPF/DKIM; configurar DMARC según el proveedor y el dominio. No comprar ni modificar DNS sin autorización. [Parámetros oficiales de Resend](https://resend.com/docs/send-with-smtp).

Desactivar tracking de enlaces/aperturas para correos de acceso. Copiar manualmente las plantillas de `supabase/templates/confirmation.html` y `magic_link.html` a las plantillas correspondientes de Auth, con asuntos en español. Conservar `{{ .ConfirmationURL }}`: permite verificación de correo y retorno PKCE al callback autorizado. El enlace se abre en el **mismo navegador/origen** donde se pidió; un verificador de enlaces del correo puede consumirlo antes. Si sucede, solicitar otro, sin quitar PKCE ni verificación de correo.

Comenzar con límites moderados: por ejemplo 20 correos/hora por proyecto y al menos 60 segundos entre solicitudes del mismo correo, siempre dentro de la cuota SMTP. Confirmar el valor efectivo en Dashboard; los límites del proveedor y de Auth se aplican juntos. Mantener inicialmente 30 altas anónimas/hora/IP: 15 familiares bajo la misma Wi-Fi caben, pero varios intentos/dispositivos pueden alcanzar el límite. No aumentarlo sin observar el motivo. [Límites de Auth](https://supabase.com/docs/guides/auth/rate-limits).

Las invitaciones de participantes se comparten manualmente por WhatsApp y no consumen correo SMTP. Solo los accesos de organizadores y otros correos de Auth usan ese servicio. No hay envíos automáticos de WhatsApp.

## 6. Preparar Turnstile — intervención

Crear un widget **Managed** en Turnstile Free para el hostname canónico. Guardar la **site key pública** en Vercel y la **secret key** únicamente en Supabase Auth → Bot/Abuse Protection → CAPTCHA → proveedor Turnstile. Habilitar CAPTCHA allí. No necesitas alojar el DNS de la app en Cloudflare. [Integración compatible con Supabase Auth](https://supabase.com/docs/guides/auth/auth-captcha).

La app incorpora el widget en español al entrar, registrarse o solicitar recuperación de contraseña. Envía `captchaToken` al SDK oficial y Supabase Auth valida el token en servidor. Tokens vencidos/fallidos limpian el permiso de envío. Después de cada petición se requiere otra verificación. El widget se adapta a ancho compacto cuando falta espacio. Un participante con sesión válida no tiene que resolverlo para cada consulta.

La demo y el acceso local sin site key no cargan Turnstile. En producción se exige una clave con formato de producción y se rechazan claves oficiales de prueba. Tenerla configurada no demuestra que el secreto/hostname coincidan: completar la prueba real del paso 11. No desactivar CAPTCHA para sortear errores; revisar hostname, CSP, secreto y red/bloqueadores.

## 7. Colocar variables en su sitio — intervención

| Variable/credencial | Destino | Pública |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Vercel, entorno **Production** | Sí |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Vercel, Production | Sí |
| `VITE_APP_MODE=live` | Vercel, Production | Sí |
| `VITE_TURNSTILE_SITE_KEY` | Vercel, Production | Sí |
| `APP_ORIGINS` | Supabase Edge Functions → Secrets | No es credencial; configuración de servidor |
| `ACCESS_DISABLED=false` | Supabase Edge Functions → Secrets | Configuración de servidor |
| Secreto Turnstile | Supabase **Auth CAPTCHA**, no Edge ni Vercel | No |
| Contraseña/API key SMTP | Supabase **Auth SMTP** | No |
| Contraseña BD / PAT CLI | Gestor de contraseñas/CLI local | No |
| `SUPABASE_SERVICE_ROLE_KEY` | Entorno servidor provisto por Supabase | No; nunca Vercel/VITE |

Plantillas: `deploy/frontend.env.example` y `deploy/edge.env.example`. No contienen credenciales. Para comprobar configuración localmente, copiar la primera a `.env.production.local`, completar **solo valores públicos reales** y ejecutar `npm run check:production`. El archivo está ignorado por Git. No modificar `.env.local` de desarrollo ni pegar secretos en la conversación.

El comando no contacta servicios: valida forma de configuración, modo live, HTTPS, CAPTCHA, manifiesto y Vercel. Con la configuración local actual **debe fallar**, porque no hay proyecto remoto ni site key real. La misma guardia se ejecuta automáticamente en builds de Vercel Production. El cambio de variables Vite requiere un nuevo build; no modifica despliegues existentes. [Variables en Vercel](https://vercel.com/docs/environment-variables).

## 8. Aplicar migraciones — solo después de autorización

Ejecutar estos comandos manualmente, con la CLI **3.0.0 instalada en este repositorio**. Esta versión usa `--remote`; tutoriales con `--linked` pueden corresponder a otra versión. No incluir contraseñas en argumentos ni usar `--debug` para compartir diagnósticos.

```powershell
$productionRef = 'REEMPLAZAR_REF_REAL'
npx supabase login
npx supabase link --project-ref $productionRef
npx supabase migration list --remote=$productionRef
npm run check:release
npx supabase db push --remote=$productionRef --dry-run --skip-vault
```

Si `link` termina pero la lectura posterior falla por IPv6, no añadir `--skip-pooler`: fuerza conexión directa. Revisar el procedimiento [dry-run mediante Session pooler IPv4](DRY-RUN-IPV4.md), que usa la URL sin password admitida por CLI 3 y credenciales solo en el proceso. Obtener el hostname real desde Connect → Session pooler y autorizar el nuevo intento antes de conectar.

**Pausa de revisión manual:** referencia/región correctas, proyecto inicialmente vacío y siete migraciones esperadas en orden. Si existe esquema de otra app, historial discrepante o datos reales, detenerse: no usar `--include-all`, reparar historial, resetear o borrar para forzar el proceso. Antes de cualquier actualización posterior, hacer backup y revisar el SQL nuevo.

Tras aprobar exactamente ese dry-run:

```powershell
npx supabase db push --remote=$productionRef --skip-vault
npx supabase migration list --remote=$productionRef
```

No pasar `--include-seed`, `--include-roles` ni `--yes`. Las fixtures de tests no son migraciones y no se copian. Esta fase no agrega ni altera migraciones SQL: prepara las siete verificadas. Si una falla, su transacción se revierte, pero las anteriores pueden haber quedado aplicadas: revisar historial y causa antes de reintentar. [Comportamiento de migraciones/RPC de CLI](https://supabase.com/docs/reference/cli/supabase-db-push).

Ejecutar `deploy/verify-security.sql` en SQL Editor del proyecto autorizado: solo consulta catálogos/permisos, sin resultados privados. Todos sus booleanos deben ser `true`. Revisar además Security Advisor; no «corregir» advertencias abriendo grants o exponiendo `private`. El chequeo de catálogos no sustituye probar aislamiento con usuarios.

## 9. Preparar y publicar la Edge Function — requiere autorización de despliegue

Mantener `APP_ORIGINS` exacto y HTTPS. En servidor remoto no hay fallback a localhost: si falta o es inválido, la función responde 503 y deniega operaciones. CORS no sustituye JWT ni permisos, y no limita clientes que omiten Origin. El handler conserva sus comprobaciones de sesión, correo y propiedad.

Configurar `APP_ORIGINS` y `ACCESS_DISABLED=false` desde Dashboard o, tras autorización, con un archivo local ignorado `.env.edge.production.local` preparado desde la plantilla:

```powershell
npx supabase secrets set --remote=$productionRef --env-file .env.edge.production.local
npx supabase functions deploy access --remote=$productionRef
```

Estos comandos **no se ejecutaron en Fase 5**. No usar `--prune`. `verify_jwt=false` permanece en la configuración de `access`: desactiva el verificador heredado del gateway, pero el handler verifica firma/claims con `getClaims`, usuario con `getUser` y sesión/permisos en SQL. No sustituirlo por un handler público sin verificación. Los secretos estándar los proporciona Supabase; no copiar service role a Vercel.

## 10. Publicar Vercel — punto de detención y autorización

Antes de pulsar Deploy, confirmar todos los puntos del [checklist](CHECKLIST-PUBLICACION.md), hacer backup inicial y registrar commit/configuración. Verificar que las variables estén en **Production**, no en todos los entornos. No conectar integraciones de provisioning automático de Supabase.

Solo después de autorizar el despliegue real, publicar el commit aprobado desde Vercel con los ajustes del paso 4. Si el guard falla, completar la configuración; no desactivarlo. Confirmar el dominio canónico y HTTPS. No compartir todavía con la familia.

## 11. Prueba real posterior a publicación, antes de invitar a la familia

Estas pruebas quedan pendientes porque no hay despliegue. Usar correos y cuentas de prueba propios autorizados; identificar el evento como prueba y no copiar datos privados a logs.

1. Abrir `/`, `/auth/callback` sin código y `/invitacion` sin token: deben cargar la SPA con estados seguros, sin 404 de hosting ni bypass de acceso. Probar recarga directa.
2. Confirmar cabeceras CSP/no-referrer/nosniff/frame protections en Network; no debe haber errores CSP que bloqueen Supabase o Turnstile. No capturar ni compartir URLs con códigos/tokens.
3. Comprobar que Auth rechace solicitudes sin CAPTCHA o con token inválido cuando corresponda; completar manualmente la verificación válida y solicitar correo. Confirmar recepción en una bandeja externa autorizada, remitente y spam, y entrada PKCE en el mismo navegador.
4. Crear dos organizadores de prueba: el segundo no debe leer ni administrar el evento del primero. El organizador no debe consultar asignaciones globales ni hashes.
5. Probar invitaciones individuales, canje único, confirmación y deseos en dos dispositivos/navegadores. Cerrar sesión y volver con correo y contraseña. Probar recuperación de contraseña y revocación por el organizador.
6. En evento de **prueba** con 6–15 confirmados, revisar restricciones, confirmar y publicar. Cada persona ve solo su destinatario/deseos, el organizador no ve el mapa y un reintento no cambia resultados. Nunca usar un evento familiar activo para una prueba destructiva.
7. Verificar recuperación de sesión y reemisión después de publicar: mismo destinatario y acceso anterior denegado. No borrar cuentas de un evento publicado para «limpiar» sin procedimiento de mantenimiento revisado.
8. Repetir interfaz móvil/teclado y preferencia de movimiento reducido. Confirmar el footer «Evandev» y que la demo siga explícitamente separada.
9. Si algo falla, mantener la app sin anunciar, usar el procedimiento de recuperación y conservar resultados. Solo anunciar al aprobar estos puntos.

## 12. Operación y recuperación

Consultar [recuperación ante fallos](RECUPERACION.md) y [costos](COSTOS-Y-OPERACION.md). La publicación no convierte el plan gratuito en un servicio con SLA. Antes del evento comprobar estado del proyecto, entrega de correo, cuota y copia posterior al sorteo. No usar pings artificiales para evitar la pausa gratuita.

No activar automatizaciones de borrado de cuentas anónimas: una cuenta puede representar participaciones en varios eventos y sus FK/autorizaciones deben conservarse. La expiración ya impide operar; la retención/borrado de datos personales requiere una política separada y revisión del propietario.

## Invitaciones por correo — 29 de noviembre de 2026

El organizador puede indicar un correo opcional al crear una persona o renovar su invitación. La función `access` envía el enlace generado después de comprobar sesión, permisos SQL y límites existentes. El correo del destinatario se usa durante la petición y no se persiste. La demo continúa aislada y no envía mensajes.

Configurar estas variables adicionales en **Edge Functions → Secrets**, solo en servidor. Los valores SMTP de Auth no se heredan automáticamente.

| Variable | Valor requerido |
| --- | --- |
| INVITATION_SMTP_HOST | Host del proveedor SMTP |
| INVITATION_SMTP_PORT | 465 con TLS directo, o 2525/2587 con STARTTLS obligatorio |
| INVITATION_SMTP_USER | Usuario SMTP |
| INVITATION_SMTP_PASSWORD | Contraseña/API key SMTP, únicamente en Secrets |
| INVITATION_SMTP_FROM | Dirección simple de remitente verificado, sin nombre entre ángulos |
| INVITATION_APP_ORIGIN | https://amigo-secreto-evandev.vercel.app, incluido también en APP_ORIGINS |

Supabase Auth envía sus propios mensajes de acceso. Su servicio de correo predeterminado no ofrece una API genérica para enviar estas invitaciones. Si Auth usa SMTP personalizado, se puede reutilizar ese proveedor/remitente respetando sus cuotas y usando un puerto permitido. Si usa el servicio predeterminado, hace falta configurar un proveedor SMTP para esta función antes de habilitar el envío.

Los puertos 25 y 587 están bloqueados para conexiones salientes de Edge Functions. Se exige TLS, comprobación de certificado y origen canónico configurado por el servidor. El cliente no puede indicar URL de invitación ni remitente. Referencias oficiales de [límites de Edge Functions](https://supabase.com/docs/guides/functions/limits) y [SMTP con Nodemailer](https://nodemailer.com/smtp).

El estado mostrado significa que el servidor SMTP aceptó el mensaje, no que ya llegó a la bandeja de entrada. Si falla o hay timeout tras crear la invitación, se conserva y muestra el enlace para copiarlo/WhatsApp. No hay reintentos automáticos. Renovar una invitación crea un enlace nuevo y revoca los anteriores según el flujo existente, manteniendo asignaciones. Si falta configuración, el envío solicitado se rechaza antes de crear/reemitir y se puede continuar sin correo.

Para publicar este cambio hacen falta el frontend actualizado en Vercel y una nueva versión de **access**, además de esos secretos. Solo volver a desplegar Vercel no actualiza la función. No se necesitan nuevas migraciones y se conservan los siete SQL auditados.

Verificación local de este cambio: 145 pruebas automatizadas, validación de correo/SMTP y compatibilidad con invitaciones sin email. Formularios revisados con datos sintéticos en navegador a 390×844 y 1366×900, navegación por teclado y movimiento reducido. Se comprobó que creación/renovación transmiten el correo y el aviso de revocación. Falta probar entrega SMTP con credenciales y remitente reales, y repetir integración con la pila Supabase local disponible. No se enviaron correos reales ni se modificaron recursos de producción durante el desarrollo.

## Acceso por cuenta — actualización del 29 de noviembre de 2026

Esta actualización sustituye el acceso habitual sin contraseña para organizadores y participantes. El frontend usa Supabase Auth para signUp, signInWithPassword, updateUser y resetPasswordForEmail. Confirmación y recuperación conservan PKCE. Las contraseñas no se guardan en tablas de la app, enlaces, logs ni estado persistente propio. Los registros y contraseñas nuevas exigen al menos 12 caracteres, y las sesiones se conservan con el SDK oficial.

### Qué falta publicar y configurar

1. Revisar y autorizar únicamente la migración nueva `20261129000100_account_access.sql`. Las siete anteriores ya aplicadas conservan sus hashes. El manifiesto ahora contiene ocho migraciones. Los auxiliares de instalación inicial que exigen siete pendientes o historial vacío son históricos y no sirven para esta actualización.
2. Antes de aplicar en producción, verificar historial y dry-run con la conexión verify-full ya validada. El plan debe contener solo la octava migración. Detenerse ante discrepancias y obtener autorización explícita antes del push real.
3. Auth debe tener Email, registro y confirmación de correo habilitados. Sincronizar la longitud mínima a 12 caracteres para nuevas contraseñas. Conservar rotación de refresh tokens. No desactivar Anonymous sign-ins durante la transición de participantes existentes.
4. Mantener Site URL canónica y permitir ambos redirects exactos: `https://amigo-secreto-evandev.vercel.app/auth/callback` y `https://amigo-secreto-evandev.vercel.app/auth/callback?password=setup`. Añadir equivalentes solo para el entorno local utilizado. El segundo se usa al recuperar contraseña o confirmar el correo de un acceso anterior.
5. Revisar en Auth las plantillas de confirmación, recuperación y cambio de correo. Las versiones locales en supabase/templates están en español. config.toml no actualiza automáticamente las plantillas remotas.
6. Publicar el frontend después de aplicar y verificar la migración autorizada. La cuenta necesita la vinculación nueva para recuperar el evento entre sesiones. El envío personalizado de invitaciones por correo, implementado por separado, sigue necesitando la actualización de access y sus secretos SMTP descritos arriba.

### Participantes existentes

Quien conserva una sesión anónima válida entra a Mis intercambios y pulsa «Guardar mi acceso con correo y contraseña». updateUser vincula el correo al mismo UUID Auth. Primero verifica ese correo y después establece la contraseña. La primera petición verificada copia su autorización vigente a private.participant_accounts. Quien ya tenía una cuenta verificada puede crear su contraseña desde su sesión o por recuperación.

Si la sesión anónima se perdió, la app no puede demostrar que una cuenta recién creada pertenece a aquella persona. El organizador debe reemitir su invitación una última vez y esa persona aceptarla con su cuenta verificada. Si el correo ya pertenece a otra cuenta, se usa este mismo procedimiento. No se transfieren participaciones por coincidencia de nombre o correo enviado por el cliente.

Las confirmaciones, deseos y asignaciones conservan sus identificadores. Una cuenta representa una persona por evento. La vinculación durable exige correo verificado, autorización vigente y una sesión Auth real en cada solicitud. Reemitir/revocar invalida también esta vinculación. Su vencimiento conserva el límite del día posterior al evento y máximo 90 días, sin renovarlo al iniciar sesión. El enlace consumido puede volver a abrir el evento únicamente para la misma cuenta vinculada y verificada. Otra cuenta sigue recibiendo invitación inválida. El backend conserva el canje anónimo legado para clientes anteriores durante el despliegue gradual, aunque la nueva UI solicita cuenta para aceptar.

### Persistencia y verificaciones

La octava migración agrega private.participant_accounts con RLS y sin permisos de cliente. Reutiliza la RPC validada en servidor, verifica sesiones Auth vigentes, incorpora esa autorización a la lectura y conserva el algoritmo de sorteo. La tabla de asignaciones no se altera. El único backfill adopta autorizaciones vigentes del mismo UUID ya verificado, conservando su expiración. Se agregan diez tablas finales en total. Las funciones internas nuevas tienen search_path vacío y ejecución revocada para clientes.

Resultados locales de esta actualización: 155 pruebas correctas. Se probaron desaparición de la sesión anterior y nuevo acceso, lectura exclusiva del resultado propio, revocación, expiración, reemisión tras publicar, aislamiento por UUID aunque coincida el correo y retirada del código PKCE del historial. Las pruebas de integridad usan PostgreSQL embebido PGlite y no certifican Supabase Auth real.

Los formularios reales se revisaron en navegador a 390×844 y 1366×900 con transporte simulado. Se comprobaron login, registro, contraseñas diferentes, recuperación, conversión del acceso anónimo y establecimiento de contraseña tras confirmar correo. El formulario transmite email solo durante la conversión y password solo al crearlo después. Se verificaron movimiento reducido, campos password y ausencia de desbordamiento en las pantallas comprobadas.

La integración con Supabase local real está pendiente. Docker devuelve que no existe el pipe dockerDesktopLinuxEngine. Antes de publicar se debe restaurar el motor local, aplicar allí la migración revisada y probar registro/confirmación, recuperación y regreso entre dispositivos con Auth y Mailpit reales. No se sustituyó esa verificación por los transportes simulados. Durante el desarrollo no se aplicó la migración a producción ni se publicaron servicios.

## Configurar por correo las fichas de un sorteo existente

El organizador dispone de «Configurar cuenta por correo» en cada participante, incluso con el sorteo publicado. Escribe el correo de esa persona y confirma explícitamente la vinculación. La app envía instrucciones para crear una cuenta, confirmar ese mismo correo e iniciar sesión. Si ya tiene cuenta, entra directamente. El intercambio aparece automáticamente al consultar Mis intercambios.

La migración nueva `20261129000200_existing_account_setup.sql` depende de `20261129000100_account_access.sql`. Revisar el historial antes de publicar y autorizar solo las versiones aún pendientes. En una producción con las siete migraciones originales, están pendientes ambas. Si la octava ya está aplicada, únicamente falta la novena. No reutilizar scripts de instalación inicial ni volver a aplicar versiones registradas.

El correo que el organizador autoriza se almacena en private.account_enrollments durante este flujo. RLS está habilitado y anon/authenticated carecen de acceso directo. La tabla no se expone en Data API. La vinculación utiliza exclusivamente auth.users.email confirmado para el UUID de la sesión vigente, no un correo enviado por el participante en el cuerpo o en sus metadatos. Un correo solo puede representar una persona por evento. La autorización de configuración vence en siete días.

Enviar las instrucciones conserva la sesión y los enlaces anteriores. Al completar la vinculación se revocan los accesos anteriores de esa ficha y se crea la autorización durable de la cuenta. Confirmación, deseos, participantes y asignaciones permanecen. Si esa misma cuenta ya estaba vinculada y vigente, el envío repetido no modifica su resultado ni renueva la vigencia de acceso. Revocar o reemitir una invitación cancela también las configuraciones pendientes para esa ficha. El evento debe seguir dentro de su plazo de acceso.

El límite general sigue activo. Los correos de configuración comparten el cupo de 30 emisiones por organizador y hora con las invitaciones normales. SMTP sigue utilizando INVITATION_SMTP_* e INVITATION_APP_ORIGIN. Estos secretos no se heredan de Auth. Si falta configuración SMTP, la petición se detiene antes de registrar la autorización. Si SMTP falla después de registrarla, la interfaz indica que la vinculación está preparada pero el envío no fue confirmado, y permite volver a intentarlo.

Para activar este cambio se requiere la migración revisada, la versión nueva de access y el frontend actualizado. El correo de configuración contiene la URL normal de acceso a la app. No contiene contraseña ni un enlace que otorgue permisos sin verificar la cuenta. Las plantillas y callbacks de confirmación/recuperación de Auth siguen siendo los descritos en el apartado de cuentas.

Verificaciones de esta actualización: 164 pruebas correctas, incluidas transición de una ficha confirmada con sorteo publicado, conservación exacta de asignaciones/deseos, mantenimiento del acceso anterior hasta confirmar correo, rechazo de otro organizador, correo distinto, autorizaciones vencidas/revocadas, duplicados e idempotencia. Estas pruebas SQL se ejecutaron en PGlite con las migraciones reales y estructuras Auth de prueba. Los formularios se comprobaron con transporte simulado, sin correos ni usuarios reales. Docker no está disponible, por lo que sigue pendiente repetir integración con Supabase Auth y SMTP reales antes de producción.
