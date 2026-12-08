import * as maplibregl from 'maplibre-gl';
import workerSource from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw';

// El worker se integra en el bundle y se crea localmente en el navegador.
// Así el mapa no depende de una segunda URL que pueda quedar desactualizada
// en la caché de Cloudflare o ser rechazada por el navegador.
const workerUrl = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
maplibregl.setWorkerUrl(workerUrl);

export { maplibregl };
