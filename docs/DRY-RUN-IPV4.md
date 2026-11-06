# Ajuste de dry-run a IPv4 · CLI 3.0.0

Proyecto fijado: `brvvycsxkupybqnxhzzt`. No se han autorizado operaciones remotas adicionales durante este ajuste.

## Diagnóstico local

Se consultaron `supabase --version`, `link --help`, `migration list --help` y `db push --help`. La versión instalada es 3.0.0. El enlace local apunta al Project Ref correcto, pero no hay URL de pooler en su caché. El éxito de `link` no confirmó una conexión IPv4 usable; la lectura posterior intentó resolver la conexión directa y falló en esta red.

No existe un flag `--ipv4` en estas ayudas. `link --skip-pooler` significa usar conexión directa y no es la solución para esta red. La CLI 3 admite `--remote=<postgres-url>` en comandos de base de datos: [guía oficial de destinos](https://supabase.com/docs/guides/local-development/local-and-hosted-projects).

## Script ajustado

`output/dry-run-remoto.ps1` conserva una lista cerrada de comandos:

```text
npx --no-install supabase link --project-ref brvvycsxkupybqnxhzzt
npx --no-install supabase migration list --remote=<URL_SIN_PASSWORD>
npx --no-install supabase db push --remote=<URL_SIN_PASSWORD> --dry-run --skip-vault
```

La URL se construye en memoria así, usando **solo el hostname real del panel**:

```text
postgresql://postgres.brvvycsxkupybqnxhzzt@HOST_DEL_PANEL:5432/postgres?sslmode=require
```

No incluye password ni dos puntos vacíos después del usuario. El puerto 5432 selecciona Session pooler, no Transaction pooler (6543). La documentación indica dónde obtenerlo y advierte que no debe deducirse de la región: [conexión Session pooler](https://supabase.com/docs/guides/database/connecting-to-postgres#shared-pooler-session-mode).

Se verificó también el código incluido en el ejecutable instalado: su parser de URL toma `PGPASSWORD` cuando no hay password en la URL. En cambio, `SUPABASE_DB_PASSWORD` no se aplica a destinos URL en v3. El script usa `PGPASSWORD` solo en el entorno del proceso, con entrada oculta cuando hace falta y restauración en `finally`. No pasa contraseñas por argumentos, no crea archivos de passwords y no inventa variables de conexión de Supabase. No modifica manualmente la caché del pooler. El reporte solo contiene comandos sin credenciales y salida filtrada.

El enlace se realiza sin enviar la contraseña de BD a `link`; si la CLI necesita autenticación de cuenta, solicita el PAT con entrada oculta. La contraseña se prepara después del enlace, solo para los dos comandos de base de datos. No se agregan `--yes`, reparaciones de historial, desbloqueos de red, resets ni despliegues.

## Datos y autorización pendientes

En el proyecto Supabase, abrir **Connect → Session pooler**. Facilitar únicamente el **hostname** que termina en `.pooler.supabase.com`; no copiar la URI completa, el usuario ni la contraseña. El script rechaza URLs, credenciales, puertos y comodines en ese parámetro.

Por defecto, ejecutar el script solo muestra instrucciones y termina sin conexiones. Después de revisar y autorizar el nuevo intento, el propietario podrá usar:

```powershell
& '.\output\dry-run-remoto.ps1' -PoolerHost 'HOST_REAL_DEL_PANEL' -AutorizarDryRun
```

Ese ejemplo contiene un marcador, no un hostname supuesto. No se ejecutó con `-AutorizarDryRun` durante este ajuste. La conectividad/autenticación del pooler y el resultado del dry-run siguen sin verificar hasta recibir el host y la autorización explícita.

## Verificación local

Se preparó `output/test-dry-run-remoto.ps1` para comprobar sintaxis, modo por defecto sin conexiones, URL sin password, lista cerrada de comandos y filtrado de credenciales sintéticas. La CLI se sustituye por una función local de prueba: esas comprobaciones no son un dry-run remoto ni demuestran conectividad.
