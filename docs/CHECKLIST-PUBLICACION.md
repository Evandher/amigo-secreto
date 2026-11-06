# Checklist de publicación

Todo sin marcar hasta comprobarlo en el destino real. La preparación local no equivale a un despliegue verificado.

## Antes de crear recursos — propietario

- [ ] Autorizar expresamente creación del proyecto Supabase y del proyecto Vercel.
- [ ] Elegir región, origen canónico, cuenta responsable, remitente y SMTP.
- [ ] Confirmar uso familiar no comercial y planes gratuitos; resolver costo de dominio de envío si hace falta.
- [ ] Autorizar cuenta/widget Turnstile y cambios DNS necesarios.
- [ ] Aprobar commit y resultados de `VERIFICACION-FASE-5.md`.

## Antes de publicar — operador

- [ ] Node 22.x, instalación desde lockfile y verificaciones locales aprobadas.
- [ ] `check:release` correcto y copia segura del commit/manifiesto aprobado.
- [ ] Referencia remota comprobada; proyecto vacío o plan de migración/backup revisado.
- [ ] Dry-run revisado; siete migraciones aplicadas sin fixtures ni resets remotos.
- [ ] `verify-security.sql`: todos true; `private` no expuesto y Security Advisor revisado.
- [ ] Auth Email, confirmación, anónimos, rotación y límites habilitados según guía.
- [ ] Site URL y callback exactos; sin localhost ni wildcard de previews productivos.
- [ ] SMTP verificado, SPF/DKIM, DMARC revisado y tracking desactivado.
- [ ] Plantillas en español copiadas, sin romper `.ConfirmationURL`/PKCE.
- [ ] Turnstile Managed con hostname exacto, secreto en Auth y site key en Vercel.
- [ ] Variables Vercel solo Production; ninguna clave privilegiada en frontend/build.
- [ ] `check:production` correcto con valores públicos reales, no marcadores.
- [ ] Edge: orígenes HTTPS exactos, mantenimiento desactivado, función del commit aprobado.
- [ ] Vercel: SPA `dist`, Node 22.x, cabeceras y Git deployments desactivados.
- [ ] Backup inicial guardado fuera del repositorio y plan de recuperación revisado.
- [ ] **Autorización explícita para ejecutar ambos despliegues recibida.**

## Antes de anunciar a la familia

- [ ] Callbacks y recargas SPA, HTTPS y cabeceras comprobados en URL real.
- [ ] CAPTCHA inválido rechazado y válido comprobado manualmente con Auth real.
- [ ] Correo externo recibido y PKCE completado en el mismo navegador.
- [ ] Dos organizadores aislados y participante sin resultados ajenos.
- [ ] Canje único, deseos, sorteo de prueba, idempotencia y recuperación aprobados.
- [ ] Móvil, teclado, movimiento reducido y footer comprobados.
- [ ] Cuotas/pausa de Free revisadas y backup posterior al sorteo disponible.
- [ ] El propietario aprueba comunicar la URL canónica.

## En cada actualización posterior

- [ ] Backup nuevo, compatibilidad de frontend/Edge/SQL y dry-run revisados.
- [ ] Migraciones solo hacia adelante; no reescribir versiones ni revertir resultados.
- [ ] Repetir regresión local y pruebas remotas mínimas autorizadas.
- [ ] Registrar commit/configuración anterior para rollback del código.
- [ ] Revisar que no se introduzcan costos o integraciones automáticas.
