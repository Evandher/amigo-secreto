# Fase 4 · Sorteo real y privado

Fecha: 5 de noviembre de 2026, `America/Panama`. Fase 3 aprobada por el usuario antes de comenzar. Sin despliegue, proyecto remoto ni recursos de pago.

## Decisiones y funcionamiento

La Edge Function protegida `access` incorpora `draw_preview`, `draw_execute` y `my_result`. Se conserva la verificación oficial `getClaims` + `getUser`, los límites persistentes y las autorizaciones Auth existentes. El actor y la sesión salen del JWT verificado. El cuerpo no admite roles, identidades de donante ni asignaciones. Las operaciones SQL internas no son ejecutables por `anon` ni `authenticated`.

Solo el propietario no anónimo con correo verificado prepara o ejecuta el sorteo. El organizador recibe número de confirmados, restricciones activas, viabilidad y huella de revisión; nunca recibe las asignaciones calculadas. La vista previa descarta la solución y no reserva resultados.

Participan exclusivamente los confirmados, entre 6 y 15. Los invitados pendientes quedan fuera, incluso si conservan acceso al evento; no pueden confirmar después de publicar. Las restricciones que involucran a pendientes se muestran como configuradas, pero solo los pares entre confirmados afectan al cálculo. Se permiten ciclos de dos personas si no hay restricción entre ellas: el requisito no exige un único ciclo ni prohíbe reciprocidad.

### Algoritmo y límites estadísticos

`supabase/functions/_shared/draw.ts` contiene backtracking con selección de la persona con menos opciones disponibles (MRV). En cada paso se usa un matching bipartito por caminos aumentantes para podar ramas sin solución completa. Esto detecta también imposibilidades globales de Hall aunque cada persona conserve alguna opción, sin depender de un número arbitrario de intentos aleatorios. Con un máximo de 15 personas el espacio de trabajo es pequeño y la poda evita explorar combinaciones que no se pueden completar.

La mezcla Fisher–Yates usa exclusivamente `crypto.getRandomValues`. Cada entero se obtiene por rechazo del sobrante de uint32 antes de aplicar módulo, evitando ese sesgo aritmético. Se mezclan opciones y desempates de donantes; el orden fijo de inserción no decide los resultados.

**No se garantiza muestreo uniforme entre todas las soluciones válidas.** MRV, poda y elección de la primera solución producen probabilidades distintas según la estructura de restricciones. Aleatoriedad criptográfica significa imprevisibilidad de los valores aleatorios, no equiprobabilidad de todas las permutaciones. No se midieron frecuencias estadísticas ni se afirma certificación de aleatoriedad. Un muestreador uniforme exigiría otro diseño y queda fuera de esta fase.

### Transacción, concurrencia e idempotencia

La migración `20261105190000_secure_draw.sql` amplía el router sin modificar migraciones anteriores. Hay nueve tablas con RLS; la nueva `private.draw_publications` guarda un único registro por evento, UUID de solicitud y fecha, sin mapa de resultados.

1. La RPC interna de instantánea verifica propiedad/sesión y toma el bloqueo del evento. Devuelve al servidor el grafo canónico y su huella.
2. La Edge Function calcula en memoria; no mantiene una transacción abierta mientras calcula.
3. La RPC de publicación vuelve a verificar sesión y propietario, bloquea la misma fila con `FOR UPDATE` y compara la huella con el estado actual. Si cambió el padrón o alguna restricción, devuelve conflicto sin insertar.
4. Inserta todas las asignaciones, el registro de solicitud y el estado publicado en **una sola transacción RPC**. FK compuestas, unicidad de donantes/receptores, validación de confirmación/restricciones y comprobación diferida de cardinalidad vuelven a validar el mapa en PostgreSQL. Un error revierte todo.
5. El primer commit gana. Las solicitudes simultáneas o posteriores del mismo organizador observan el evento publicado y devuelven ese estado, sin volver a publicar ni modificar las filas. La idempotencia está acotada por el UUID del evento, incluso si el cliente perdió su UUID de solicitud y genera otro. El UUID de solicitud no concede permisos.

La huella MD5 sobre JSON canónico sirve únicamente para detectar cambios optimistas; no es token, prueba de autorización ni mecanismo criptográfico de integridad. La seguridad depende de los permisos y de la revalidación completa del mapa bajo bloqueo, incluso si se recibiera una huella manipulada.

El bloqueo es el mismo usado por altas, confirmaciones y restricciones; estos cambios quedan serializados respecto de la publicación. El padrón, nombres, restricciones y asignaciones se congelan después. La edición de evento se rechaza en el servidor. Deseos, reemisión y revocación siguen disponibles. Reemitir no cambia el resultado y una sesión revocada sigue bloqueada.

### Consulta privada y experiencia

`my_result` valida la autorización vigente, deriva al donante desde la sesión y devuelve solo nombre y deseos de su destinatario publicado. No acepta un identificador de donante. Un propietario sin invitación personal obtiene resultado nulo; uno que participa solo puede ver el suyo. RLS conserva el mismo aislamiento para consultas directas a asignaciones y deseos. No se amplió la lectura del padrón para revelar nombres de terceros: la respuesta mínima pasa por el servidor.

La UI reutiliza paleta, navegación, diálogo y animación de regalo. Incluye carga, error, imposibilidad, confirmación explícita, publicación y consulta repetida. Los controles incompatibles quedan deshabilitados. El resultado se pide al abrir, permanece solo en memoria de esa pantalla y no se guarda en el almacenamiento del navegador. Cada apertura vuelve a comprobar permisos y consulta deseos actuales. La sesión sí persiste mediante el SDK oficial.

No se registran mapas de asignaciones, cuerpos, tokens o enlaces privados en el handler. Las respuestas conservan `no-store` y los enlaces de deseos usan `noopener noreferrer`. La privacidad es por autorización y RLS; el administrador de la infraestructura con permisos privilegiados puede acceder a la base. No se trata de cifrado de extremo a extremo.

## Resultados ejecutados

| Verificación | Resultado |
| --- | --- |
| Docker y Supabase local oficial | Disponibles |
| Migración SQL de Fase 4 | Aplicada en PostgreSQL local |
| Reconstrucción Supabase desde cero | Siete migraciones aplicadas; se comprobó antes que no hubiera eventos ni cuentas |
| `npm run db:test` | 18 aserciones pgTAP aprobadas; nueve tablas con RLS |
| `npm run db:lint` | Sin errores de esquema |
| `npm run typecheck:edge` | Correcto |
| `npm run test:integration` | 25 recorridos reales aprobados |
| `npm test` | 105 pruebas, cinco archivos, aprobadas |
| `npm run lint` | Correcto |
| `npm run typecheck` | Correcto |
| `npm run format:check` | Correcto |
| `npm run build` | Correcto; lógica del algoritmo excluida del frontend |
| Escaneo del bundle y guardia de configuración | Sin claves locales de servidor; variable privilegiada de prueba rechazada antes de empaquetar |
| Limpieza final | Cero eventos y cero cuentas de prueba en la base local |

Los nueve casos del algoritmo incluyen propiedades repetidas con 6/15 personas, restricciones bidireccionales compatibles, una persona sin opciones, imposibilidad de Hall, cardinalidades inválidas y duplicados. Las nuevas pruebas de contrato rechazan confirmación ausente/falsa, huellas o UUID inválidos, asignaciones elegidas por el cliente, acciones internas y suplantación del donante. PGlite ejecuta las siete migraciones como comprobación adicional; no sustituye Supabase real.

La integración usa Auth, correo PKCE, PostgREST y Edge Runtime reales. Mantiene las comprobaciones previas de acceso y suma:

- Rechazo de participantes, otros organizadores, payloads manipulados y publicación sin consentimiento.
- Confirmados exclusivamente; seis asignaciones con un séptimo invitado pendiente excluido.
- Revisión obsoleta rechazada, sin resultados parciales.
- Cuatro solicitudes simultáneas, algunas con la misma clave y otras con claves diferentes: un registro de publicación y seis filas únicas válidas.
- Reintentos posteriores que conservan exactamente los UUID y destinatarios persistidos.
- Inserción con primeras filas válidas y última inválida en PostgreSQL: reversión a `draft`, cero asignaciones y cero registros de publicación.
- Quince personas con restricciones globalmente imposibles; rechazo de ejecución y cero asignaciones.
- Quince personas con restricciones compatibles; quince donantes y quince destinatarios únicos.
- Organizador sin lectura global y sin resultado personal por defecto; participante con una sola asignación, deseos propios/del destinatario y sin suplantación.
- Recuperación con refresh y `setSession` del SDK tras publicar; invitación reemitida recupera el mismo resultado y no rehabilita el acceso anterior.
- Rechazo de cambios incompatibles; reemisión/revocación sin cambiar asignaciones.

Las confirmaciones masivas de las fixtures grandes se preparan solo en la base local; el cálculo y publicación de ambos sorteos pasan por HTTP a la Edge Function real. El caso de reversión llama la RPC con rol servidor exclusivamente para inyectar un mapa inválido deliberado. No se usa ese acceso administrativo en el navegador.

La primera ejecución de la ampliación encontró un cast UUID faltante en una consulta del script de prueba, después de publicar correctamente. Se corrigió la consulta; la suite completa posterior pasó. El script limpia sus eventos y cuentas al terminar.

## Navegador y accesibilidad

Se inició sesión por correo local, abrió un evento ficticio aislado y preparó el sorteo. Se comprobó que «Publicar sorteo definitivo» estuviera deshabilitado antes de marcar el consentimiento. Después de publicar apareció «Sorteado» y quedaron bloqueados edición y restricciones. El organizador no recibió destinatarios.

Tras cerrar esa sesión, una invitación individual inició Auth anónimo real. El participante abrió el regalo, vio su destinatario y el deseo con enlace, cerró y volvió a abrir: obtuvo el mismo destinatario. No se siguió el enlace externo. Cero errores de consola en este recorrido.

La revisión incluyó escritorio y viewport solicitado de 390 × 844. El ancho desplazable fue 375 px frente a 390 px de viewport, sin desbordamiento horizontal. El teclado llevó el foco al checkbox con contorno sólido; botón, etiqueta y controles son utilizables por teclado. El texto mantiene los colores de contraste existentes y el resultado tiene anuncio `aria-live`. Se conservaron `MotionConfig reducedMotion="user"` y la regla CSS de reducción de movimiento. El navegador de revisión reportó preferencia reducida desactivada; no se simuló el cambio de preferencia del sistema, ni se afirma una auditoría completa con lector de pantalla.

Las capturas locales `output/fase-4-confirmacion.png`, `fase-4-publicado.png`, `fase-4-regalo.png` y `fase-4-regalo-movil.png` contienen únicamente datos ficticios de revisión y están ignoradas por Git. Se cerró sesión y se retiraron el evento, cuentas y archivo temporal con enlace privado.

## Pendiente de revisión

La Fase 4 se detiene aquí. Permanecen pendientes la revisión del usuario y la preparación de exposición pública ya documentada (SMTP, dominio, orígenes exactos, secretos y anti-bots). No se desplegó ni se crearon recursos remotos. No se hicieron pruebas de carga distribuida, auditoría externa ni certificación estadística.

Referencias: [funciones de base de datos y privilegios](https://supabase.com/docs/guides/database/functions), [seguridad de Edge Functions](https://supabase.com/docs/guides/functions/auth) y [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).
