# Verificación de Fase 3

Fecha: 5 de noviembre de 2026, `America/Panama`.

## Condición previa completada

Docker Desktop respondió con motor 29.9.2. El acceso al pipe estaba bloqueado dentro del aislamiento de ejecución, no era un fallo del motor. Se ejecutó la pila Supabase oficial fuera de ese aislamiento, se descargaron sus imágenes y se aplicaron las dos migraciones de Fase 2. **Antes de implementar Fase 3**, pgTAP pasó sus 18 aserciones y el linter SQL no encontró errores. No se sustituyeron esas verificaciones por pruebas simuladas.

Posteriormente se reconstruyó la base local desde las seis migraciones finales, comprobando antes que no hubiera eventos ni cuentas. Las versiones de las migraciones no publicadas se normalizaron a la fecha de este trabajo antes de esa reconstrucción. No se modificó una base remota ni se borraron datos del usuario.

## Entorno ejecutado

- Windows/PowerShell, Node.js 22.14.0 y npm 11.6.0.
- Supabase CLI 3.0.0, PostgreSQL oficial 17.11 y motor Docker 29.9.2.
- Auth, PostgREST, Mailpit y Edge Runtime locales reales.
- Edge Runtime 1.77.9, compatible con Deno 2.1.4; comprobación adicional con Deno CLI 2.9.6.

## Comprobaciones

| Comprobación | Resultado |
| --- | --- |
| Pila Supabase y seis migraciones desde cero | Correcto |
| `npm run db:test` | 18 aserciones pgTAP correctas |
| `npm run db:lint` | Sin errores de esquema |
| `npm run test:integration` | 16 recorridos reales aprobados |
| `npm run typecheck:edge` | Correcto |
| `npm run lint` | Correcto |
| `npm run typecheck` | Correcto |
| `npm test` | 4 archivos, 93 pruebas correctas |
| `npm run format:check` | Correcto |
| `npm run build` | Correcto; SDK privado separado en chunk bajo demanda |
| Guardia de configuración del build | Una variable privilegiada de prueba fue rechazada antes de empaquetar |
| Escaneo del bundle | Sin valores de claves locales de servidor |
| Arranque seguro | Wrapper muestra solo URLs públicas, no claves de la CLI |

Vitest conserva pruebas rápidas de configuración, cuenta regresiva, validación, retirada de secretos de URL y PostgreSQL embebido. Esas pruebas adicionales no se presentan como sustituto de la pila real.

## Integración real reproducible

`scripts/integration.mjs` comprueba que el destino sea el Supabase local. Usa el correo real de desarrollo de Mailpit, consume un enlace de confirmación y completa PKCE con el SDK. No registra los enlaces, códigos, JWT ni secretos. Un segundo organizador se prepara mediante el API administrativo de Auth para comprobar aislamiento. Los participantes se crean mediante Auth anónimo real.

Los 16 recorridos comprueban:

1. Correo en español, verificación y canje PKCE oficiales.
2. Creación/edición de eventos y aislamiento entre organizadores.
3. Secreto de 256 bits, solo hash SHA-256 persistido y vigencia de 7 días.
4. Canje concurrente con un único ganador e identidad derivada de sesión.
5. Autorización hasta terminar el día posterior al intercambio y máximo de 90 días.
6. Confirmación propia, deseos privados y rechazo de entradas inseguras.
7. Negación de JWT inválidos, IDs suplantados, CORS no autorizado, escrituras directas y RPC privilegiadas desde el cliente.
8. Una identidad no representa a dos personas del mismo evento; el intento rechazado no consume el enlace.
9. Administración de participantes y restricciones solo por su organizador.
10. Reemisión que revoca permisos anteriores y conserva confirmación.
11. La sesión revocada no recupera acceso después de aceptar el enlace nuevo con otra sesión oficial.
12. Rechazo de invitaciones expiradas.
13. Cinco intentos de canje y bloqueo posterior persistente, incluso cuando fallan los canjes.
14. Reemisión después de una publicación ficticia sin cambiar ninguna asignación, con revocación de lectura anterior.
15. Revocación y cierre de sesión oficial; el JWT anterior ya no permite operar.
16. JSON malformado también consume el límite general de solicitudes.

Las asignaciones usadas para la prueba 14 son una fixture fija de seis personas, preparada exclusivamente en la base local, no un algoritmo de sorteo. El script limpia sus eventos y usuarios al terminar. Las claves administrativas se obtienen en memoria desde la CLI local y nunca se envían al navegador.

## Revisión de navegador

Se ejecutó el flujo completo desde la interfaz: solicitud de correo, confirmación en Mailpit, creación de evento, alta e invitación, cierre de sesión del organizador, canje anónimo, confirmación y guardado de un deseo con URL. Al recargar, el SDK recuperó la sesión y el deseo persistido. Se verificó que la URL ya no contuviera el secreto.

También se probó la recuperación después de una reemisión: la sesión anterior recibió la exigencia de renovación, apareció «Renovar mi acceso privado», el SDK inició una sesión nueva y se conservó la confirmación del participante. La prueba HTTP verificó además que la sesión anterior siguiera sin permisos después de ese canje nuevo.

La revisión móvil solicitó 390 × 844. El ancho del documento y el viewport coincidieron (390), sin desbordamiento. «Cerrar sesión» permaneció visible; los controles principales tienen un objetivo táctil de 44 px. Al navegar con Tab, el foco avanzó a «Mis eventos» con contorno sólido de 3 px. No se reportaron errores de consola durante el recorrido visual principal. Se conservó el `MotionConfig` que respeta reducción de movimiento y la composición de la demo.

Se comprobó que la demo siguiera mostrando sus ocho participantes ficticios y su modo explícito, sin mezclarlos con el evento real de revisión. Las cuentas y eventos creados para la revisión visual se eliminaron al terminar; el navegador quedó con sesión cerrada. Las evidencias de `output/` están ignoradas por Git y no contienen enlaces privados.

## Límites prácticos

No hay proyecto remoto, despliegue, entrega de correo externo ni WhatsApp enviado automáticamente. Compartir por WhatsApp requiere la acción manual del usuario; no se usó esa opción durante las pruebas.

Los límites de intentos son ventanas fijas y no constituyen una prueba de resistencia a ataques distribuidos. Antes de exposición pública faltan SMTP real, dominio, orígenes/redirecciones de producción, configuración de secretos y protección anti-bots de Auth con su UI. No se afirma tener un CAPTCHA productivo ni una auditoría completa de accesibilidad o seguridad externa.

La renovación de una sesión anónima revocada usa `signOut` y `signInAnonymously` oficiales. Puede requerir nuevos enlaces para otros intercambios del mismo navegador; se explica antes de confirmar la renovación. No se modifican deseos, participantes ni asignaciones de esos eventos.

No se implementaron generación aleatoria de asignaciones, detección anticipada de restricciones imposibles ni endpoint de sorteo. El sorteo real sigue deshabilitado y la Fase 4 espera revisión del usuario.
