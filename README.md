# Amigo Secreto 🎁

Aplicación familiar navideña, mobile-first y en español para intercambios de 6 a 15 personas.

**Estado: Fase 5 preparada para revisión, sin despliegue.** Las Fases 1–4 están aprobadas. Acceso privado, sorteo transaccional y revelación individual funcionan en Supabase local. Se prepararon configuración productiva, Turnstile, cabeceras Vercel y guías de publicación/recuperación. No hay recursos remotos creados; la demo sigue separada.

Para conectar y publicar después de autorizarlo: **[guía paso a paso de Supabase y Vercel](docs/PRODUCCION.md)**, [checklist](docs/CHECKLIST-PUBLICACION.md), [costos](docs/COSTOS-Y-OPERACION.md) y [recuperación](docs/RECUPERACION.md).

## Arranque local

Requiere Node.js 22.x (22.14 o posterior recomendado), npm y Docker con motor activo y contenedores Linux. Desde el proyecto:

```sh
npm ci
npm run db:start
npm run local:config
```

En otra terminal, dejar activa la Edge Function:

```sh
npm run functions:serve
```

Y en otra terminal:

```sh
npm run dev
```

Abrir la dirección de Vite. Los puertos locales autorizados son 5173 y 5174, con `localhost` o `127.0.0.1`.

- Acceso real: [localhost:5173/?modo=real](http://localhost:5173/?modo=real).
- Demo aislada: [localhost:5173/?modo=demo](http://localhost:5173/?modo=demo).
- Correo de desarrollo: [Mailpit](http://localhost:54324/). Los correos locales no se entregan a destinatarios externos.
- Administración local: [Supabase Studio](http://localhost:54323/).

`local:config` crea `.env.local` con solo URL, clave publicable LOCAL y `VITE_APP_MODE=demo`; conserva un archivo existente. `db:start` muestra URLs públicas y omite las claves que devuelve la CLI. Si no hay configuración Supabase, la demo funciona y el acceso privado muestra que no está disponible.

## Usar el acceso real

1. Elegir el acceso real y entrar con correo y contraseña. La primera vez, pulsar «Crear una cuenta» y elegir una contraseña de al menos 12 caracteres.
2. Confirmar el correo una vez. En local, abrir el mensaje desde Mailpit en el mismo navegador para completar PKCE. «Olvidé mi contraseña» permite recuperar el acceso.
3. Crear un evento con fecha y presupuesto. La moneda es USD y la zona es `America/Panama`.
4. Agregar familiares desde Participantes. Copiar cada enlace individual o abrir WhatsApp para compartirlo manualmente.
5. El participante abre su enlace, entra con su cuenta verificada y pulsa «Aceptar invitación privada». Si acaba de registrarse, confirma el correo y vuelve a abrir la invitación original. Después puede entrar desde cualquier dispositivo con correo y contraseña.
6. Confirmar participación y guardar hasta tres deseos. Solo la persona puede confirmar su ficha y editar sus deseos.
7. El organizador pulsa «Preparar el sorteo»: revisa confirmados, restricciones y viabilidad. Marca la confirmación explícita y publica. Solo entran de 6 a 15 confirmados; los pendientes quedan fuera.
8. Cada participante abre «Mi amigo secreto» y «Abrir mi regalo» para ver únicamente su destinatario y sus deseos. Puede volver a consultarlos; el resultado no cambia.
9. Cerrar sesión con el botón visible, especialmente en un equipo compartido.

Los enlaces de invitación se usan una vez y vencen a los 7 días. Las autorizaciones vencen al terminar el día posterior al intercambio, o a los 90 días desde su emisión, lo que ocurra antes. Una identidad Auth representa una sola persona activa por evento. El organizador también puede participar abriendo su propia invitación con su sesión oficial existente.

Reemitir un enlace revoca las invitaciones y autorizaciones anteriores de esa persona, conservando su ficha, deseos, confirmación y asignaciones. La cuenta vinculada recupera sus intercambios al entrar desde otra sesión Auth vigente. La sesión se conserva mediante el SDK oficial.

Los participantes anónimos anteriores pueden usar «Guardar mi acceso con correo y contraseña» desde Mis intercambios, confirmar su correo y crear una contraseña manteniendo su UUID Auth. Para simplificar la transición de quienes ya participan en un evento, el organizador puede usar «Configurar cuenta por correo» en cada ficha. Al verificar el correo autorizado y entrar, la persona verá automáticamente su intercambio y resultado. Su acceso anterior se conserva hasta completar la vinculación. El acceso legado permanece compatible durante la transición. Una sesión revocada que necesite renovación debe cerrarse antes de aceptar una nueva invitación.

La pantalla consulta una instantánea del evento; para ver confirmaciones hechas desde otro dispositivo, reabrir o recargar el evento. No se habilitó Realtime innecesariamente.

## Demo y configuración

La demo usa únicamente datos ficticios de `src/demo`; sus cambios viven en memoria y se reinician al recargar. No inicia Auth ni llama a los servicios reales. El estado genérico requiere datos iniciales explícitos; el acceso real nunca usa una semilla demo como fallback.

`.env.example` documenta las únicas variables públicas:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_APP_MODE=demo
VITE_TURNSTILE_SITE_KEY=
```

Usar `sb_publishable_*`. Para abrir el acceso real en la raíz, elegir `VITE_APP_MODE=live`; las entradas explícitas `?modo=real` y `?modo=demo` continúan disponibles. El build rechaza configuración parcial o privilegiada. No colocar `service_role`, `sb_secret_*` ni contraseñas de BD en variables `VITE_*`. La factoría solo referencia las dos variables públicas que necesita; no inyecta el entorno completo en el bundle.

La CLI proporciona las claves de servidor a las Edge Functions locales. `APP_ORIGINS` permite definir los orígenes exactos de la aplicación; hay un ejemplo sin secretos en `supabase/functions/.env.example`. El cliente del navegador solo usa una clave publicable. Los secretos de servidor no se incluyen en el frontend ni en archivos versionados.

## Verificaciones

Con Supabase y la Edge Function activos:

```sh
npm run lint
npm run typecheck
npm run typecheck:edge
npm test
npm run db:test
npm run db:lint
npm run test:integration
npm run format:check
npm run build
npm run check:release
```

`test:integration` usa correo local, Auth real, Edge Functions, PostgREST y PostgreSQL. Solo se ejecuta contra la pila local y limpia sus eventos y cuentas ficticias. No reemplaza estas verificaciones con mocks. Vitest también conserva las pruebas SQL embebidas de desarrollo y pruebas de validación/configuración.

Para reconstruir SOLO la BD local desde las migraciones (borra sus datos), ejecutar `npm run db:reset`. Para detener la pila conservando sus volúmenes, `npm run db:stop`. No hay seed automático, proyecto remoto enlazado ni comandos de despliegue ejecutados.

`npm run check:production` valida variables públicas productivas sin conectar servicios. Con `.env.local` de Docker debe rechazar la configuración; faltan URL/clave de proyecto remoto y site key Turnstile reales. Preparar `.env.production.local` ignorado desde `deploy/frontend.env.example` cuando existan. Vercel Production ejecuta la misma guardia automáticamente. `npm run preview:production` revisa localmente `dist` con las rutas/cabeceras Vercel; no despliega ni sustituye comprobar el destino real.

## Estructura

```text
src/
  components/           # Layout, UI compartida y diálogos
  pages/                # Acceso, eventos y cuatro pantallas del intercambio
  hooks/                # Estado común explícito y controladores demo/real separados
  demo/                 # Datos ficticios aislados
  services/supabase/    # SDK oficial, configuración pública y frontera HTTP de acceso
  types/                # Contratos de la UI y respuestas del servidor
supabase/
  config.toml           # Configuración local Auth/servicios/funciones
  migrations/           # Esquema, RLS, acceso y límites versionados
  functions/access/     # Edge Function de operaciones sensibles
  functions/_shared/    # Validación y criptografía compartidas
  templates/            # Correos de acceso en español
  tests/                # pgTAP y fixtures transaccionales
scripts/                # Arranque seguro, configuración e integración local real
tests/                  # Pruebas de validación, URL e integridad SQL
docs/                   # Decisiones, plan y resultados reales
```

La paleta, composición, animaciones con reducción de movimiento y navegación de la demo se conservan. El SDK del acceso real se carga bajo demanda. El sorteo real funciona solo desde el acceso privado del organizador; la revelación ficticia solo existe en la demo.

## Seguridad y límites de alcance

Nueve tablas con RLS, UUID y FKs. Los hashes de invitaciones, autorizaciones, contadores y registro de publicación viven en `private`, fuera de la API. No hay DML directo para usuarios de navegador ni una RPC privilegiada ejecutable con su rol. Cada petición sensible verifica firma, usuario y sesión Auth; el servidor deriva la identidad y el participante. Un organizador no recibe lectura global de deseos ni asignaciones.

El canje es transaccional, limita intentos y publica solo el permiso de acceso a la sesión correcta. Los límites generales incluyen cuerpos inválidos. Los errores no devuelven detalles SQL ni registran JWT, secretos o enlaces. Los enlaces privados se retiran de la barra antes de inicializar el cliente Auth. La política `verify_jwt=false` desactiva únicamente el verificador de gateway heredado: el handler verifica los JWT mediante `getClaims` y `getUser`, y falla cerrado.

El algoritmo usa backtracking, Web Crypto y poda de matching. Evita el orden fijo de inserción, pero no garantiza distribución uniforme entre todas las soluciones válidas. La publicación bloquea el evento y revalida su huella y cada asignación en una sola transacción. Los reintentos devuelven la publicación existente, sin repetir el sorteo. No se permiten cambios del padrón, fecha, presupuesto o restricciones después de publicar; deseos y reemisión/revocación de acceso siguen disponibles.

`vercel.json` prepara hosting estático, rutas y cabeceras de seguridad, con despliegues automáticos por Git desactivados. Turnstile se carga solo en acceso real cuando hay site key y entrega su token al SDK de Auth; el secreto y la validación real se configuran en Supabase Auth. El backend remoto exige `APP_ORIGINS` exacto por HTTPS y permite pausar operaciones con `ACCESS_DISABLED=true`. Estas configuraciones remotas y el SMTP requieren intervención; no se han activado ni publicado.

Consultar [arquitectura](docs/ARQUITECTURA.md), [decisiones del sorteo](docs/VERIFICACION-FASE-4.md), [verificación de Fase 5](docs/VERIFICACION-FASE-5.md) y [plan por fases](docs/PLAN.md).
