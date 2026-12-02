# Reinicio excepcional del intercambio familiar

Proyecto: `brvvycsxkupybqnxhzzt`. Evento: `66419410-d9ae-44f2-806c-32d90bf3c618`.
El propietario autorizó borrar las asignaciones del sorteo publicado el
30 de noviembre de 2026 a las 00:02:06.994603 UTC, conservando el evento.

## Alcance

La migración `20261130000100_reset_authorized_family_draw.sql` comprueba nombre,
organizador verificado, fecha de publicación y cantidades 9/9/1 antes de actuar.
En una transacción toma un bloqueo exclusivo de eventos, desactiva temporalmente
solo su trigger de publicación irreversible, cambia únicamente el evento objetivo
a `draft`, restaura el trigger y borra sus asignaciones y registro de publicación.
No deja funciones nuevas ni permisos adicionales. Cualquier fallo revierte los
cambios. En una instalación donde el evento no existe no realiza operaciones.
Un reintento con evento vacío es inocuo; rechaza otra publicación posterior.

La operación elimina los resultados anteriores; no se conserva una copia en logs.
No es un rollback general ni un botón de la aplicación. No modificar migraciones
anteriores ni ejecutar este SQL manualmente en el editor remoto.

## Aplicación

1. En los secretos de la función, establecer `ACCESS_DISABLED=true`. No desplegar.
2. Confirmar mantenimiento y esperar al menos tres minutos para drenar peticiones
   anteriores. Cerrar las pestañas de la aplicación que pudieran tener una
   confirmación del sorteo o resultados antiguos en memoria. No operar directamente
   sobre la BD durante la intervención. El script también exige respuesta de
   mantenimiento desde `access`.
3. Ejecutar desde PowerShell:

   ```powershell
   & "D:\Programacion\Amigo Secreto\output\reiniciar-sorteo-autorizado.ps1" -AplicarReinicio
   ```

4. Confirmar `PAUSADO` e introducir la contraseña de BD en el campo oculto.
   Se reutiliza Session Pooler IPv4 con `verify-full`, CA y CLI 3.0.0 auditados.
   No introducir claves en argumentos, archivos ni este chat.
5. El script exige nueve versiones remotas previas, hashes locales correctos y
   exactamente una migración pendiente en el dry-run, sin seeds ni roles.
   Solo entonces ejecuta `db push --skip-vault --yes`.
6. Comprueba estado `draft`, cero asignaciones, cero publicaciones, trigger activo,
   las diez versiones aplicadas y huellas de preservación de participantes,
   restricciones, deseos, invitaciones, autorizaciones y otros eventos.
   Resultado sin credenciales: `output/resultado-reinicio-sorteo.json`.
7. Solo con estado `COMPLETO`, restaurar `ACCESS_DISABLED=false`. Todos deben
   recargar o cerrar y abrir la app; un resultado ya visto puede seguir en una
   pestaña antigua o captura y no puede retirarse de la memoria de una persona.
8. Entrar con la cuenta organizadora y realizar un sorteo nuevo desde el flujo
   normal de la app. Esta migración no ejecuta el algoritmo ni publica resultados.

Ante fallo, mantener mantenimiento y revisar el historial antes de cualquier
reintento. No ejecutar resets, reparaciones de historial ni borrados manuales.
El bloqueo exclusivo afecta brevemente operaciones de todos los eventos; existe
un límite de espera de 10 segundos y de ejecución de 30 segundos.

## Verificaciones ejecutadas

- ESLint, TypeScript, formato, build y `check:release`: correctos.
- Vitest: 165 pruebas aprobadas en ocho archivos.
- Prueba nueva con PGlite: instalación sin evento, reinicio de nueve asignaciones,
  preservación de fichas/deseos/invitaciones/sesiones/otro evento, reintento y
  rechazo de un sorteo posterior; protección de publicación restaurada.
- Sintaxis del script PowerShell verificada sin ejecutarlo contra producción.
- Corrección del lector CLI: usar `--output-format json`. Se comprobó con el
  ejecutable real 3.0.0 contra un puerto local cerrado que `--output json` sigue
  devolviendo errores en texto, mientras `--output-format json` devuelve el objeto
  estructurado esperado. Esta prueba no conectó con producción.

No se ha aplicado la migración ni cambiado secretos remotos. PGlite no certifica
concurrencia de conexiones reales ni reemplaza una prueba con PostgreSQL remoto;
de ahí la pausa de operaciones y las comprobaciones antes y después.
