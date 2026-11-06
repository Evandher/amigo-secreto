# Verificación de Fase 5 · Preparación de producción

Fecha: 5 de noviembre de 2026, `America/Panama`. Fase 4 aprobada antes de comenzar. No se creó proyecto remoto, no se enlazó una base remota, no se aplicaron migraciones remotas y no hubo despliegue.

## Cambios preparados

- Guía secuencial `PRODUCCION.md`, checklist, costos/límites y procedimiento de recuperación. Los pasos con creación de recursos, DNS, secretos, dry-run, migraciones y despliegues requieren intervención/autorización y están identificados.
- Plantillas públicas/servidor en `deploy/`, variables separadas y SQL de auditoría **solo lectura**. No hay secretos reales en archivos versionados.
- Guard de build Vercel Production y `check:production`: exige URL remota HTTPS estándar, clave publicable, modo live y site key Turnstile de producción. Rechaza configuración local, marcadores conocidos, claves de prueba y nombres de variables VITE privilegiadas.
- Turnstile con script oficial, español, manejo de expiración/error/reintento, tamaño compacto para contenedores pequeños y token solo en memoria. Se envía al SDK oficial de Auth para correo PKCE y altas anónimas; requiere validación del lado de Supabase Auth en el destino real. No se carga en demo/local sin site key.
- Vercel estático Vite/SPA, Node 22.x, cabeceras CSP/referrer/nosniff/frame/permissions y publicación automática por Git desactivada. No se agregaron dependencias ni funciones Vercel.
- CORS remoto exacto/HTTPS y cerrado si falta configuración. Interruptor `ACCESS_DISABLED=true` para pausar Edge con 503 sin modificar datos. No reemplaza revocar RLS/Auth en un incidente de credenciales.
- Manifiesto SHA-256 de las siete migraciones y `check:release`. **La Fase 5 no modificó el SQL ni el algoritmo de sorteo**; tampoco asignaciones reales. Las pruebas usan fixtures aisladas y limpian al terminar.

## Resultados ejecutados

| Verificación | Resultado real |
| --- | --- |
| `npm run lint` | Correcto |
| `npm run typecheck` | Correcto |
| `npm test` | 134 pruebas aprobadas, seis archivos |
| `npm run build` | Correcto; SDK/acceso privado permanece en chunk diferido |
| `npm run format:check` | Correcto |
| `npm run check:release` | Siete migraciones coinciden por SHA-256; rutas/cabeceras correctas |
| Docker y Supabase local | Disponibles |
| `npm run typecheck:edge` | Correcto |
| `npm run db:test` | 18 aserciones pgTAP aprobadas |
| `npm run db:lint` | Sin errores de esquema |
| `npm run test:integration` | 25 recorridos con Auth/PKCE/correo local/Edge/PostgreSQL reales aprobados |
| `deploy/verify-security.sql` contra Supabase local | Todos los booleanos true: nueve tablas con RLS, sin escritura directa ni ejecución RPC privilegiada por usuarios; servidor habilitado |
| `npm audit --omit=dev --audit-level=high` | Cero vulnerabilidades reportadas en dependencias de producción en esta consulta |
| Bundle y guard de secretos | Sin valores de claves locales de servidor; variable privilegiada de prueba rechazada antes de empaquetar |
| Limpieza de integración | Cero eventos y cero cuentas de prueba en la base local |

Los tests agregados verifican configuraciones inseguras/incompletas, CORS exacto sin fallback remoto, bloqueo por token CAPTCHA faltante y transporte `captcha_token` del SDK en ambos flujos. Ese test de transporte controla `fetch`, **no prueba validación real de Cloudflare**. Se conserva la suite de integración real separada; no se sustituyó con mocks.

## Verificaciones de preparación de producción

Se ejecutó `check:production` con la configuración de Docker: rechazó producción, como corresponde. Se comprobó también que un build con `VERCEL_ENV=production` y esa configuración local falle antes de empaquetar. Esto sigue siendo el resultado esperado hasta que el propietario disponga de credenciales públicas productivas.

Para probar la ruta positiva sin crear recursos, se suministró configuración **sintética explícita** únicamente al proceso de prueba: `check:production` y build de Vercel Production a un directorio aislado terminaron correctamente. No son credenciales/proyectos reales, no se guardaron en `.env.local`, no se usaron para autenticarse ni sustituyen una verificación remota. El build local normal se volvió a generar con su configuración original.

`preview:production` sirvió el bundle local con `vercel.json`. GET a `/`, `/auth/callback` y `/invitacion` devolvió HTML de la SPA con 200, CSP, `no-referrer` y `nosniff`. No es una ejecución de la CDN Vercel: la aplicación de esas cabeceras en Vercel queda pendiente tras desplegar.

Se sirvió temporalmente la Edge Function local con `ACCESS_DISABLED=true`: una solicitud recibió 503 y `Retry-After: 300`. Se retiró esa configuración, restauró el servicio normal y repitieron los 25 recorridos reales, todos aprobados. No se ejecutó ninguna escritura durante el bloqueo de mantenimiento.

La primera vista previa se inició dentro del aislamiento de ejecución y no permitió conexiones desde el proceso de prueba. Se detuvo y reinició con acceso local normal; las rutas y cabeceras se comprobaron después. No fue un fallo de Vercel ni se usó una prueba simulada para ocultarlo.

## Navegador e interfaz

Se comprobó la demo con las cabeceras productivas locales: mantuvo ocho participantes ficticios, subrayados debajo de títulos y footer «© 2026 Evandev». No cargó scripts Turnstile. En viewport solicitado 390 × 844, ancho desplazable 375 px: sin desbordamiento horizontal.

La entrada directa `/invitacion` sin secreto cargó el estado incompleto y mantuvo deshabilitado «Aceptar invitación privada»; sin 404 de hosting ni errores de consola. Se conserva la configuración `MotionConfig reducedMotion="user"`, el foco visible y los colores existentes; no se cambió la preferencia de movimiento del sistema ni se afirma una auditoría completa de accesibilidad. El widget productivo requiere aún revisión de teclado/móvil con un hostname y par de claves real.

Evidencia local ignorada por Git: `output/fase-5-spa-invitacion.png`. No contiene tokens, asignaciones ni datos reales. No se crearon cuentas/eventos desde la revisión visual. La pestaña temporal de prueba se cerró y se conservó la demo del usuario.

## Lo que sigue pendiente por falta de recursos autorizados

1. Elección de región, origen canónico y proveedor/remitente SMTP; resolver dominio de correo si hace falta.
2. Crear Supabase/Vercel/widget Turnstile y configurar credenciales, DNS, callbacks, Auth y orígenes exactos. Nada de eso se creó.
3. Revisar dry-run remoto, aplicar las siete migraciones al destino autorizado y ejecutar la auditoría/aislamiento allí. No se hizo dry-run ni escritura contra remoto.
4. Autorizar y ejecutar despliegues Edge/Vercel; comprobar HTTPS/cabeceras de la plataforma real.
5. Validar SMTP externo y CAPTCHA real con usuario humano y par de claves configurado en Auth. No se resolvieron desafíos CAPTCHA ni se envió correo externo durante esta fase.
6. Probar recuperación/backup con el proveedor y destino elegidos. No se promete restore remoto, SLA, PITR gratuito, resistencia a ataques distribuidos ni disponibilidad continua de planes gratuitos.

La preparación queda completa para revisión; la publicación real sigue detenida. El paso a paso y los puntos de intervención están en `PRODUCCION.md` y `CHECKLIST-PUBLICACION.md`.
