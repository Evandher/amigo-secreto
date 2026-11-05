# Amigo Secreto 🎁

Aplicación familiar navideña, mobile-first y en español para intercambios de 6 a 15 personas.

**Estado: Fase 3 implementada para revisión.** Acceso real con Supabase local, invitaciones privadas y persistencia. El modo demo sigue separado. No hay algoritmo real de sorteo, despliegues ni recursos remotos creados. Las Fases 1 y 2 están aprobadas; la verificación pendiente de Supabase se completó antes de comenzar esta fase.

## Arranque local

Requiere Node.js 22.12+, npm y Docker con motor activo y contenedores Linux. Desde el proyecto:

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

1. Elegir el acceso real y solicitar el enlace con el correo del organizador.
2. En local, abrir ese correo desde Mailpit; confirmar en el mismo navegador donde se solicitó para completar PKCE.
3. Crear un evento con fecha y presupuesto. La moneda es USD y la zona es `America/Panama`.
4. Agregar familiares desde Participantes. Copiar cada enlace individual o abrir WhatsApp para compartirlo manualmente.
5. El participante abre su enlace y pulsa «Aceptar invitación privada»: se inicia Auth anónimo oficial y se canjea el secreto.
6. Confirmar participación y guardar hasta tres deseos. Solo la persona puede confirmar su ficha y editar sus deseos.
7. Cerrar sesión con el botón visible, especialmente en un equipo compartido.

Los enlaces de invitación se usan una vez y vencen a los 7 días. Las autorizaciones vencen al terminar el día posterior al intercambio, o a los 90 días desde su emisión, lo que ocurra antes. Una identidad Auth representa una sola persona activa por evento. El organizador también puede participar abriendo su propia invitación con su sesión oficial existente.

Reemitir un enlace revoca las invitaciones y autorizaciones anteriores de esa persona, conservando su ficha, deseos, confirmación y asignaciones. Si se pierde una sesión o un enlace ya consumido, solicitar al organizador otro enlace. La sesión se conserva mediante el SDK oficial, no mediante tokens creados por la aplicación.

La sesión revocada no se reactiva al aceptar el enlace nuevo. Si aún está abierta en el dispositivo, un participante anónimo verá «Renovar mi acceso privado»; al aceptarlo el SDK inicia una sesión nueva. Se advierte que otros intercambios del mismo navegador podrían requerir también un enlace nuevo. Si la sesión usa correo, cerrar sesión, volver a entrar con el correo y abrir otra vez la invitación. No se modifican los deseos ni las asignaciones.

La pantalla consulta una instantánea del evento; para ver confirmaciones hechas desde otro dispositivo, reabrir o recargar el evento. No se habilitó Realtime innecesariamente.

## Demo y configuración

La demo usa únicamente datos ficticios de `src/demo`; sus cambios viven en memoria y se reinician al recargar. No inicia Auth ni llama a los servicios reales. El estado genérico requiere datos iniciales explícitos; el acceso real nunca usa una semilla demo como fallback.

`.env.example` documenta las únicas variables públicas:

```dotenv
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_APP_MODE=demo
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
```

`test:integration` usa correo local, Auth real, Edge Functions, PostgREST y PostgreSQL. Solo se ejecuta contra la pila local y limpia sus eventos y cuentas ficticias. No reemplaza estas verificaciones con mocks. Vitest también conserva las pruebas SQL embebidas de desarrollo y pruebas de validación/configuración.

Para reconstruir SOLO la BD local desde las migraciones (borra sus datos), ejecutar `npm run db:reset`. Para detener la pila conservando sus volúmenes, `npm run db:stop`. No hay seed automático, proyecto remoto enlazado ni comandos de despliegue ejecutados.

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

La paleta, composición, animaciones con reducción de movimiento y navegación de la demo se conservan. El SDK del acceso real se carga bajo demanda. El botón de sorteo real permanece deshabilitado; la revelación ficticia solo existe en la demo.

## Seguridad y límites de alcance

Ocho tablas con RLS, UUID y FKs. Los hashes de invitaciones, autorizaciones y contadores viven en `private`, fuera de la API. No hay DML directo para usuarios de navegador ni una RPC privilegiada ejecutable con su rol. Cada petición sensible verifica firma, usuario y sesión Auth; el servidor deriva la identidad y el participante. Un organizador no recibe lectura global de deseos ni asignaciones.

El canje es transaccional, limita intentos y publica solo el permiso de acceso a la sesión correcta. Los límites generales incluyen cuerpos inválidos. Los errores no devuelven detalles SQL ni registran JWT, secretos o enlaces. Los enlaces privados se retiran de la barra antes de inicializar el cliente Auth. La política `verify_jwt=false` desactiva únicamente el verificador de gateway heredado: el handler verifica los JWT mediante `getClaims` y `getUser`, y falla cerrado.

`vercel.json` solo prepara las rutas `/auth/callback` y `/invitacion` y cabeceras de seguridad. No se ha desplegado. SMTP real, dominio, orígenes y protección anti-bots de Auth se configurarán antes de cualquier exposición pública y con autorización. No se ha implementado el sorteo ni se ha iniciado la Fase 4.

Consultar [arquitectura](docs/ARQUITECTURA.md), [verificación de Fase 3](docs/VERIFICACION-FASE-3.md) y [plan por fases](docs/PLAN.md).
