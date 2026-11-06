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
- Habilitar **Anonymous sign-ins**, necesarios para participantes. No usar sesiones caseras ni anonymous keys como identidad.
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

La app ya incorpora el widget en español al solicitar correo o crear/renovar una sesión anónima. Envía `captchaToken` al SDK oficial; **Supabase Auth valida el token en servidor**. No basta con mostrar el widget, ni con validar solo en la Edge Function: Auth puede llamarse directamente. Tokens vencidos/fallidos limpian el permiso de envío; después de cada petición se requiere otra verificación. El widget se adapta a ancho compacto cuando falta espacio. Un participante con sesión válida no tiene que resolverlo para cada consulta.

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
5. Probar invitaciones individuales, canje único, confirmación y deseos en dos dispositivos/navegadores. No reutilizar perfiles/incógnito sin conservar acceso; cerrar sesión y recuperar mediante reemisión cuando haga falta.
6. En evento de **prueba** con 6–15 confirmados, revisar restricciones, confirmar y publicar. Cada persona ve solo su destinatario/deseos, el organizador no ve el mapa y un reintento no cambia resultados. Nunca usar un evento familiar activo para una prueba destructiva.
7. Verificar recuperación de sesión y reemisión después de publicar: mismo destinatario y acceso anterior denegado. No borrar cuentas de un evento publicado para «limpiar» sin procedimiento de mantenimiento revisado.
8. Repetir interfaz móvil/teclado y preferencia de movimiento reducido. Confirmar el footer «Evandev» y que la demo siga explícitamente separada.
9. Si algo falla, mantener la app sin anunciar, usar el procedimiento de recuperación y conservar resultados. Solo anunciar al aprobar estos puntos.

## 12. Operación y recuperación

Consultar [recuperación ante fallos](RECUPERACION.md) y [costos](COSTOS-Y-OPERACION.md). La publicación no convierte el plan gratuito en un servicio con SLA. Antes del evento comprobar estado del proyecto, entrega de correo, cuota y copia posterior al sorteo. No usar pings artificiales para evitar la pausa gratuita.

No activar automatizaciones de borrado de cuentas anónimas: una cuenta puede representar participaciones en varios eventos y sus FK/autorizaciones deben conservarse. La expiración ya impide operar; la retención/borrado de datos personales requiere una política separada y revisión del propietario.
