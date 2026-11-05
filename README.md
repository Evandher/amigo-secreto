# Amigo Secreto 🎁

Aplicación familiar navideña, mobile-first y en español para intercambios de 6 a 15 personas.

**Estado: Fase 1 — demo local para revisión.** No implementa autenticación, backend, invitaciones reales ni sorteo. Todos los nombres y deseos son ficticios y están aislados. No se conecta a servicios externos. Los cambios viven en memoria y se pierden al recargar.

## Iniciar

Requiere Node.js 22.12+ y npm.

```sh
npm install
npm run dev
```

Abrir la dirección local que muestra Vite. No hacen falta credenciales. Tras la instalación inicial se puede reproducir con `npm ci` usando el lockfile.

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

## Estructura

```text
src/
  components/       # Elementos compartidos, marca y diálogo accesible
  demo/             # Datos ficticios aislados
  hooks/            # Cuenta regresiva y sus pruebas
  pages/            # Espacio del evento con sus cuatro vistas demo
  services/         # Frontera reservada para servicios; sin SDK ni secretos aún
  App.tsx           # Punto de composición de la aplicación
  styles.css        # Tailwind 4, tokens y diseño responsive
supabase/
  migrations/       # Reservado; ninguna migración aplicada
  functions/        # Reservado; ninguna función implementada
docs/
  PLAN.md           # Fases, criterios de aceptación y riesgos
```

## Qué revisar

- Resumen: fecha, presupuesto, confirmaciones y cuenta regresiva (fecha del evento en Panamá).
- Editar evento: formulario con validación básica del navegador.
- Participantes: agregar hasta 15 y simular confirmaciones pendientes.
- Restricciones: agregar y quitar pares bidireccionales; sin validación de viabilidad todavía.
- Mis deseos: agregar, editar y quitar hasta tres deseos, con enlace opcional.
- Mi amigo secreto: confirmar y probar la revelación ilustrativa de un destinatario fijo. **No representa una asignación real.**
- Ayuda, avisos y estados vacíos de deseos y restricciones.
- Navegación por teclado, diálogos nativos y respeto de `prefers-reduced-motion`.

La interfaz utiliza un rol demo mixto para revisar pantallas del organizador y del participante. Esa navegación no constituye un sistema de permisos. La separación real de roles llegará con el acceso privado. Los estados de carga y error de red se implementarán al existir servicios reales.

## Stack y despliegue futuro

React, TypeScript, Vite, Tailwind CSS, Motion y Vitest. Supabase PostgreSQL/RLS/Edge Functions y Vercel están planificados, no provisionados. No se incluyen credenciales ni se ha desplegado la aplicación.

En la fase de despliegue, Vercel compilará con `npm run build` y servirá `dist`. La navegación actual no usa rutas del servidor y no requiere rewrites. Supabase tendrá CLI, configuración local, migraciones versionadas y funciones para operaciones sensibles. Solo la URL del proyecto y la clave publicable podrán estar en frontend; la service role será exclusiva del entorno servidor.

Consultar [el plan por fases](docs/PLAN.md). La implementación se detiene tras esta fase para revisión.
