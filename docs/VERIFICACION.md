# Verificación de Fase 1

Verificado el 4 de noviembre de 2026 (Panamá), con Node.js 22.14.0.

| Comprobación | Resultado real |
| --- | --- |
| Instalación npm | Completada; `package-lock.json` generado |
| `npm run lint` | Correcto, sin errores |
| `npm run typecheck` | Correcto |
| `npm test` | 1 archivo, 2 pruebas correctas (cuenta regresiva) |
| `npm run build` | Correcto; Vite genera `dist` |
| Auditoría durante instalación final | 0 vulnerabilidades reportadas |
| HTTP de Vite | 200 |
| Revisión visual | Escritorio y viewport móvil solicitado de 390 × 844 |

## Recorridos comprobados en navegador
- Resumen con datos demo, fecha, presupuesto, confirmaciones y cuenta regresiva.
- Apertura y cierre del diálogo de edición, con campos etiquetados.
- Navegación a deseos y adición hasta tres; el botón de agregar desaparece al alcanzar el máximo.
- Confirmación demo y revelación del destinatario ilustrativo.
- Navegación a participantes, apertura del formulario y alta de «Persona de prueba»; el total pasa de 8 a 9.
- Recarga restaura los datos originales; no hay persistencia accidental.
- Inspección visual móvil; ajuste de navegación a dos filas para mostrar las cuatro secciones.
- Vista previa restablecida a escritorio y dejada abierta para revisión.

## Dependencias
La primera instalación reportó avisos en herramientas de desarrollo. Se actualizó Vitest a 5.1.0 y se fijó un override de minimatch `^11.0.1` en `@typescript-eslint/typescript-estree`, que arrastraba una versión afectada. La instalación final reportó cero vulnerabilidades. Lint, TypeScript, pruebas y build se ejecutaron después de estas actualizaciones. Revisar y retirar el override cuando la dependencia superior incorpore una versión corregida compatible.

## Límites
Las pruebas automatizadas actuales cubren únicamente la cuenta regresiva, no seguridad, permisos ni sorteos. La UI tiene foco visible, etiquetas, diálogos nativos y reducción de movimiento; no se ha realizado una auditoría completa con lector de pantalla o contraste automatizado. No se comprobaron redes reales, Supabase, Vercel, WhatsApp, autenticación o concurrencia: están fuera de esta fase.

El primer acceso por `127.0.0.1` desde el navegador falló; la revisión pudo completarse usando `http://localhost:5174/`. El servidor de revisión se mantiene activo para el usuario. Para iniciarlo de nuevo, usar `npm run dev` y abrir la dirección que imprima Vite.
