# Costos, límites y operación mínima

Consulta de fuentes oficiales: 5 de noviembre de 2026. Valores en USD y sujetos a cambios; revisar antes de crear recursos. Esto es una propuesta técnica, no una contratación.

| Servicio | Inicio propuesto | Cuotas y límites relevantes |
| --- | --- | --- |
| Supabase Free | $0/mes | 500 MB BD, 50.000 usuarios activos/mes, 5 GB de salida, 500.000 invocaciones Edge; máximo dos proyectos activos. Puede pausarse tras una semana inactivo. No incluye SLA ni la retención de backups diarios del plan Pro. |
| Vercel Hobby | $0/mes, uso personal no comercial | 100 GB de transferencia rápida y 1 millón de solicitudes CDN incluidos. Al exceder límites puede haber espera/suspensión; no garantiza disponibilidad continua. Esta app solo usa hosting estático. |
| Turnstile Free | $0 | Hasta 20 widgets y 10 hostnames por widget; challenges sin límite indicado. No requiere contratar hosting/DNS Cloudflare. |
| SMTP existente o Resend Free opcional | Desde $0 dentro de cuota | Resend anuncia 3.000 correos/mes y 100/día. Requiere remitente/dominio verificado. El costo del dominio, si falta, es separado. |

Fuentes de las cuotas: [Supabase](https://supabase.com/pricing), [Vercel Hobby y uso permitido](https://vercel.com/docs/plans/hobby), [Turnstile](https://developers.cloudflare.com/turnstile/plans/) y [Resend](https://resend.com/pricing).

Para un intercambio de 6–15 personas, se espera un consumo pequeño; no se midió carga productiva ni se garantiza un costo exacto. Los participantes usan invitaciones manuales y Auth anónimo; no se envía un correo por participante. Reemisiones, accesos repetidos y bots sí pueden aumentar usuarios, solicitudes y correo. Los usuarios anónimos también consumen recursos de Auth/BD.

No añadir tarjeta, upgrades, spend add-ons, funciones de Vercel, Branching de pago, IP dedicada, dominios de Supabase ni cron anti-pausa por defecto. Si el uso crece o pasa a comercial, revisar opciones con el propietario antes de cambiar el plan. Mantener alertas de cuotas y presupuestos que ofrezca cada cuenta; no confundir alertas con un bloqueo garantizado de facturación.

## Riesgos prácticos y respuesta

- **Pausa estacional:** revisar y reactivar manualmente Supabase antes de volver a usarlo; probar acceso con anticipación al intercambio. No confiar en que una app navideña estará activa todo el año sin intervención.
- **Cuota compartida por IP:** una familia bajo la misma Wi-Fi puede alcanzar las 30 altas anónimas/hora por reintentos. Mantener sesiones, esperar la ventana y reemitir cuando corresponda; no quitar Auth/CAPTCHA para resolverlo.
- **Correo:** hay límites de Auth y SMTP, filtrado de spam y scanners que consumen enlaces. Probar entrega externa, desactivar tracking y explicar PKCE/mismo navegador. Los bloqueadores de Turnstile deben producir un error con reintento, nunca un bypass.
- **Backups Free:** guardar exportaciones cifradas fuera del equipo/repositorio, especialmente inmediatamente después del sorteo y antes de actualizar. [Recomendación de backups de Supabase](https://supabase.com/docs/guides/platform/backups).
- **Pérdida de sesión anónima:** limpiar navegador o usar incógnito puede perder acceso. El organizador reemite un enlace; conserva resultados y revoca el anterior. No hay recuperación por correo de una cuenta anónima.
- **Fechas:** las autorizaciones terminan al finalizar el día posterior al evento o a los 90 días. Restaurar una copia no debe extenderlas ni recuperar enlaces vencidos para «hacer que funcione».
- **Privacidad y logs:** la BD contiene nombres, deseos y asignaciones. Restringir acceso de cuentas administrativas, activar MFA en paneles y guardar backups como datos sensibles. No registrar JWT, secretos, enlaces ni mapas. Revisar políticas de retención de proveedores y no copiar códigos de callback de logs de hosting a tickets.
- **Retención:** no borrar cuentas anónimas o eventos automáticamente sin diseñar la retención y sus dependencias entre eventos. Cerrar una temporada no implica consentimiento para eliminarlos.

Revisión operativa sugerida: antes de invitar, antes del sorteo, inmediatamente después de publicar y antes del día del intercambio. Comprobar cuota, estado, SMTP, acceso y backup; no se configuraron monitores ni automatizaciones remotos.
