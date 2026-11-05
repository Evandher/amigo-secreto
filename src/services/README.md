# Servicios

`supabase/config.ts` valida URL y clave publicable moderna. `client.ts` construye un cliente bajo demanda, sin efectos al importar. `events.ts` prepara una consulta de eventos propios después de verificar al usuario con Supabase Auth. El contrato TypeScript es una frontera de lectura mantenida a mano, no una exportación de tablas privadas.

En Fase 3, `PrivateApp` carga el SDK bajo demanda; `access.ts` llama a la Edge Function con la sesión oficial. `arrival.ts` retira secretos/códigos de la URL antes de inicializar Auth. `useLiveWorkspace` transforma respuestas reales y no importa datos demo. El modo demo no inicializa el cliente. No importar lógica de sorteo en el frontend.
