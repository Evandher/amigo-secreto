# Preparación del despliegue de access

Revisión: 6 de noviembre de 2026 (America/Panama). Proyecto `brvvycsxkupybqnxhzzt`. **No se desplegó ni cambió configuración remota. No se ejecutaron migraciones.**

## Variables reales

El handler lee exactamente estas cinco variables:

| Variable | Configuración / origen |
| --- | --- |
| APP_ORIGINS | `https://amigo-secreto-evandev.vercel.app` |
| ACCESS_DISABLED | `false` para habilitar; `true` para mantenimiento |
| SUPABASE_URL | Inyectada por Supabase; debe corresponder a este proyecto |
| SUPABASE_ANON_KEY | Clave estándar inyectada por Supabase, usada por el cliente que verifica Auth |
| SUPABASE_SERVICE_ROLE_KEY | Clave estándar inyectada por Supabase, usada exclusivamente dentro de la función para RPC privilegiadas |

APP_ORIGINS es una lista separada por comas de orígenes exactos HTTPS; sin slash final, rutas, comodines, credenciales ni localhost en producción. El dominio propuesto es correcto si será el origen canónico de la aplicación. No agregar previews genéricas de Vercel. Si falta o es inválido, la función deniega con 503. ACCESS_DISABLED solo deshabilita si su valor es literalmente `true`; configurar explícitamente `false` al habilitar, evitando variantes como False o 0.

No necesita contraseña de BD, PAT, JWT secret manual, claves de firma, SMTP ni secreto Turnstile en el entorno de access. Supabase proporciona las tres variables estándar; comprobar que estén disponibles sin copiar sus valores al chat, archivos ni frontend. La implementación actual usa las claves estándar legacy por nombre; no lee SUPABASE_PUBLISHABLE_KEYS/SUPABASE_SECRET_KEYS. Si las claves legacy estuvieran deshabilitadas en el proyecto, resolver la compatibilidad antes de desplegar; no introducir silenciosamente claves en VITE_* ni desactivar controles.

Fuentes: [variables estándar de Edge Functions](https://supabase.com/docs/guides/functions/secrets) y [transición de claves](https://supabase.com/docs/guides/getting-started/migrating-to-new-api-keys).

## Autenticación y verify_jwt

Se conserva la configuración existente `[functions.access] verify_jwt=false`. No se cambió.

Esto desactiva el verificador legacy del gateway, no la autenticación del handler. Es compatible con JWT de usuarios con claves asimétricas; [Supabase documenta la incompatibilidad del verificador legacy y la validación propia](https://supabase.com/docs/guides/troubleshooting/edge-function-401-error-response).

Para cada POST de negocio:

1. Exige Authorization Bearer con formato y longitud válidos.
2. getClaims(jwt) verifica el JWT mediante SDK oficial; exige role=authenticated, sub y session_id UUID.
3. Aplica el límite general antes de leer/validar el cuerpo.
4. getUser(jwt) consulta Auth y exige coincidencia con sub.
5. Valida acción y campos permitidos; deriva actor del usuario verificado y sesión del claim, nunca del cuerpo.
6. Las RPC de servidor comprueban auth.sessions, vigencia, usuario, propiedad y autorizaciones de participación.

El organizador debe ser no anónimo con correo confirmado. El participante primero inicia sesión anónima real en Supabase Auth: su JWT tiene role=authenticated, a diferencia de una clave anon. Solo adquiere permisos del evento al canjear una invitación válida. Los preflight OPTIONS no acceden a datos ni requieren sesión. Ni una publishable key ni la clave anon sustituyen el JWT del usuario.

El frontend ya usa PKCE, persistencia/renovación oficial y functions.invoke. El SDK envía el access token de la sesión. getClaims/getUser no son una simple decodificación del token. [Referencia getClaims](https://supabase.com/docs/reference/javascript/auth-getclaims).

## CORS, permisos, privacidad y abuso

- Solo POST/OPTIONS. Origen no autorizado: 403. Origen permitido: cabecera exacta; Vary: Origin. No se usa Allow-Origin=*.
- Las llamadas sin Origin pueden llegar al handler y deben pasar Auth y SQL: CORS no protege frente a clientes directos.
- Cuerpos limitados a 32 KiB; cabecera Bearer a 8192 caracteres; campos y acciones no permitidos se rechazan.
- Rate limiting persistente: 300 solicitudes/minuto globales, 60/minuto por usuario; canje 5/15 minutos por usuario y hash de token; emisión 30/hora por usuario. Son ventanas de contadores SQL. Los formularios malformados con JWT válido también consumen el límite general. Fallo del limitador: 503; exceso: 429 con Retry-After.
- No existe en este handler limitación previa a JWT por IP: tokens inválidos, preflight e inicio de Auth dependen de protecciones de plataforma/Auth. Habilitar CAPTCHA para acceso anónimo y correo en Auth; el frontend ya transmite captchaToken. No afirmar protección DDoS completa.
- La identidad del participante para confirmar, deseos y my_result se deriva de la sesión en SQL. No acepta giver_id/recipient_id para consultar resultados. my_result devuelve únicamente el destinatario de la participación autorizada.
- El organizador no recibe el mapa de asignaciones. draw_preview devuelve solo viabilidad/conteos/revisión. draw_publish responde estado/fecha.
- Tokens de invitación: 32 bytes aleatorios criptográficos, SHA-256 en BD. El token se devuelve exclusivamente al crear/reemitir con autorización del organizador, para compartirlo; no es una filtración global. No se incluye en logs.
- Sin console.log de cuerpos/credenciales; errores de RPC no se devuelven en bruto. Cache-Control:no-store y Referrer-Policy:no-referrer. La clave privilegiada permanece dentro del handler.

## Configuración manual pendiente

En el Dashboard del proyecto autorizado, sin cambiar nada durante esta revisión:

1. Edge Functions → Secrets: APP_ORIGINS exacto y ACCESS_DISABLED=false. Confirmar disponibilidad de las tres variables estándar; no redefinirlas como variables públicas.
2. Auth: Email habilitado, confirmación de correo y registro habilitados; acceso anónimo habilitado. El flujo anónimo no funciona solo con una invitación si Auth anónimo está deshabilitado.
3. Site URL: `https://amigo-secreto-evandev.vercel.app`. Redirect URL exacta: `https://amigo-secreto-evandev.vercel.app/auth/callback`. Configurar SMTP real y CAPTCHA/Turnstile en Auth, con sus credenciales solo allí.
4. Vercel (más adelante): URL pública del proyecto, publishable key, modo live y site key pública Turnstile. Nunca service role, contraseña, PAT ni secreto CAPTCHA.
5. Data API: public expuesto, private excluido. La comprobación previa por catálogos no certificó su configuración efectiva: sigue pendiente revisar Dashboard.
6. Antes de desplegar, verificar autenticación de CLI y permisos del PAT: edge_functions_write; la ayuda señala posibles edge_functions_read/projects_read/branching_production_read según ruta. No se inspeccionó ni amplió ningún token.

No se verificaron valores efectivos de Secrets/Auth remotos: esta revisión no contactó el proyecto de producción.

## Comando exacto preparado, NO ejecutado

Desde la raíz del repositorio, CLI 3.0.0 instalada, tras resolver los bloqueos y recibir autorización de despliegue:

```powershell
npx --no-install supabase functions deploy access --remote=brvvycsxkupybqnxhzzt --use-api --yes
```

La ayuda local confirma todos esos flags. `access` limita el alcance a una función; no omitir su nombre. --use-api empaqueta en servidor sin Docker local. --yes satisface la confirmación de cambios alojados de CLI 3 y solo debe usarse con autorización explícita. La configuración local verify_jwt=false ya está presente: no se añade un flag para desactivar seguridad sin explicación. No usar --prune, desplegar todas, db push ni scripts de aplicación de migraciones. Este comando no aplica migraciones ni despliega Vercel. El CLI sigue necesitando autenticación propia, sin poner PAT en argumentos.

## Resultados y bloqueos

| Comprobación ejecutada | Resultado actual |
| --- | --- |
| npm run lint | Correcto |
| npm run typecheck | Correcto |
| npm test | 134 pruebas, 6 archivos, correctas |
| npm run format:check | Correcto |
| npm run build | Correcto |
| npm run typecheck:edge | Correcto |
| npm run check:release | Correcto; siete hashes intactos |
| docker info / supabase status | Fallan: motor Docker Desktop no disponible |

Las pruebas unitarias incluyen validación, sorteo, integridad embebida y CORS/CAPTCHA. La suite de integración existente cubre Auth real, PKCE, invitaciones, reemisión/revocación, aislamiento, CORS hostil, limitadores y privacidad del sorteo, pero **no se ejecutó hoy**: requiere la pila local real.

Diagnóstico local: contexto activo desktop-linux apunta a `dockerDesktopLinuxEngine`, cuyo pipe no existe. El ejecutable docker disponible pertenece a Rancher Desktop; no hay proceso de ese motor activo y no se encontró Docker Desktop en la ruta estándar. No se cambió el contexto ni se inicializó un motor alternativo. Tampoco se corrió la suite contra producción.

Para cerrar ese bloqueo: restaurar el motor/volúmenes locales correctos, iniciar Supabase local sin reset, servir access y ejecutar npm run test:integration. Si se necesita verificar pgTAP/linter, hacerlo solo en local. No presentar los resultados de fases anteriores como una ejecución actual.

Recomendación: **preparación revisada, despliegue todavía pendiente** por la repetición de integración local y la comprobación manual de Secrets/Auth/Data API. El procedimiento de migraciones previo mantiene además su incidencia histórica del verificador multi-SELECT; no se deben reaplicar las siete versiones ya instaladas.
