# Entrada al intercambio y avisos móviles

Se incorporó una tarjeta con fecha legible, presupuesto y botón explícito
«Entrar al intercambio». La creación de otro evento permanece plegada y las
acciones de cuenta se presentan aparte. Se distinguen carga, lista vacía y fallo
de consulta, con reintento para este último. No se cambiaron permisos ni Auth.

Los avisos del espacio del evento se renderizan en `document.body` mediante
portal. Se corrige el desplazamiento horizontal heredado de escritorio en móvil,
se aumenta el texto y el botón de cierre, y se reserva espacio sobre la navegación
inferior y el área segura. No se ocultan automáticamente. El guardado real de
deseos muestra «Tus deseos se guardaron correctamente» cuando termina la operación.

## Verificaciones locales

- ESLint, TypeScript, formato, build y check:release: correctos.
- Vitest: 165 pruebas aprobadas en ocho archivos.
- Navegador: tarjeta y formulario plegado en móvil de 320/390 px y escritorio
  de 1440 px, sin desbordamiento horizontal en los anchos móviles comprobados.
- Acceso con teclado mediante Enter y apertura del formulario con summary nativo.
- Componente AccessApp con cliente de prueba aislado: fallo de consulta seguido
  de reintento correcto; no se muestra lista vacía durante el fallo.
- Guardado demo: aviso completo a 390 × 844, límites horizontales 12–378 px,
  borde inferior 754 px, navegación a partir de 768,5 px. Portal bajo body y
  role=status verificados. Movimiento reducido activado durante esta prueba.
- Revisión visual de contraste: texto crema sobre verde y texto verde sobre crema.

Las capturas y vistas de prueba están en `output/playwright`. No se usaron cuentas
ni datos de producción, no se enviaron correos ni se aplicaron migraciones. Las
pruebas de navegador usan fixtures locales y no certifican un guardado remoto.
No se ejecutó auditoría exhaustiva de accesibilidad ni prueba de teclado virtual
en un dispositivo físico. El navegador local registró el favicon ausente (404).
