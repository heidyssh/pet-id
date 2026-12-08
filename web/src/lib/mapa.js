import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

// MapLibre calcula por defecto la URL del worker a partir del archivo que lo
// importa. Al empaquetar con Vite esa URL apunta al bundle de la aplicacion y
// el worker no existe en produccion. Importarlo como recurso obliga a Vite a
// copiarlo al despliegue y nos entrega una URL estable para Cloudflare.
maplibregl.setWorkerUrl(workerUrl);

export { maplibregl };
