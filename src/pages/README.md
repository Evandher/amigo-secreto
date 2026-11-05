# Páginas

`EventWorkspace.tsx` compone el layout y el proveedor de estado. `OverviewPage`, `ParticipantsPage`, `WishesPage` y `RevealPage` contienen las pantallas. Cabecera, hero, navegación, pie, encabezados, avatares y diálogos viven en `components`. `useWorkspaceState` exige datos iniciales explícitos; los controladores demo y real quedan separados.

`PrivateApp` y `AccessApp` implementan las rutas reales de acceso por correo, invitación y selección de eventos; `RealWorkspace` inyecta el controlador real en las mismas pantallas. La demo y el acceso real tienen controladores separados y comparten estado/UI sin fallback a nombres ficticios. Las clases CSS, paleta y composición base se conservan respecto a la Fase 1.
