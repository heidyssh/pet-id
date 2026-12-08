import { useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { api } from '../lib/api.js';
import { maplibregl } from '../lib/mapa.js';
import { Huella } from './Iconos.jsx';

let configuracionCache = null;

function geojson(puntos, tipo) {
  return {
    type: 'FeatureCollection',
    features: puntos
      .filter((p) => p.tipo === tipo)
      .map((p) => ({
        type: 'Feature',
        properties: { estado: p.estado },
        geometry: { type: 'Point', coordinates: [p.longitud, p.latitud] },
      })),
  };
}

// Mapa real de La Ceiba (MapLibre + OpenFreeMap, configurado por el backend)
// con capa de calor para extravíos y puntos para avistamientos.
export default function MapaCalor({ puntos = [], verExtravios = true, verAvistamientos = true }) {
  const contenedor = useRef(null);
  const mapa = useRef(null);
  const [listo, setListo] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelado = false;
    let observador = null;
    let temporizadorCarga;
    let mapaCargado = false;

    (async () => {
      try {
        configuracionCache ??= (await api('/mapas/configuracion', { autenticado: false })).data;
        if (cancelado || !contenedor.current) return;
        const { style_url, centro_inicial } = configuracionCache;

        const instancia = new maplibregl.Map({
          container: contenedor.current,
          style: style_url,
          center: [centro_inicial.longitud, centro_inicial.latitud],
          zoom: centro_inicial.zoom,
          attributionControl: { compact: true },
          cooperativeGestures: false,
        });
        instancia.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        mapa.current = instancia;

        // La tarjeta entra animada y cambia de tamaño: el mapa se ajusta al contenedor real.
        observador = new ResizeObserver(() => instancia.resize());
        observador.observe(contenedor.current);

        instancia.on('error', ({ error: errorCarga }) => {
          if (cancelado || mapaCargado) return;
          console.error('Error al cargar el mapa del panel', errorCarga);
          clearTimeout(temporizadorCarga);
          setError('No pudimos cargar el mapa. Actualiza la página y vuelve a intentarlo.');
        });
        temporizadorCarga = window.setTimeout(() => {
          if (!cancelado && !mapaCargado) {
            setError('El mapa está tardando demasiado. Comprueba tu conexión y vuelve a intentarlo.');
          }
        }, 15000);

        instancia.on('load', () => {
          mapaCargado = true;
          clearTimeout(temporizadorCarga);
          setError(null);
          instancia.addSource('extravios', { type: 'geojson', data: geojson([], 'extravio') });
          instancia.addSource('avistamientos', { type: 'geojson', data: geojson([], 'avistamiento') });

          instancia.addLayer({
            id: 'calor-extravios',
            type: 'heatmap',
            source: 'extravios',
            paint: {
              'heatmap-weight': 1,
              'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 3],
              'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 10, 18, 16, 48],
              'heatmap-opacity': 0.85,
              'heatmap-color': [
                'interpolate', ['linear'], ['heatmap-density'],
                0, 'rgba(255,228,214,0)',
                0.2, 'rgba(255,209,170,0.7)',
                0.5, '#FF8C42',
                0.8, '#FF6B9D',
                1, '#D93A6E',
              ],
            },
          });
          instancia.addLayer({
            id: 'puntos-extravios',
            type: 'circle',
            source: 'extravios',
            minzoom: 14,
            paint: {
              'circle-radius': 6,
              'circle-color': ['match', ['get', 'estado'], 'resuelto', '#06D6A0', '#FF6B9D'],
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2,
            },
          });
          instancia.addLayer({
            id: 'puntos-avistamientos',
            type: 'circle',
            source: 'avistamientos',
            paint: {
              'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 4, 16, 8],
              'circle-color': '#FFD166',
              'circle-stroke-color': '#8a5a00',
              'circle-stroke-width': 1.5,
            },
          });
          if (!cancelado) setListo(true);
        });
        instancia.on('error', (e) => {
          if (e?.error?.status) setError('No se pudo cargar el mapa base.');
        });
      } catch (e) {
        if (!cancelado) setError(e.message);
      }
    })();

    return () => {
      cancelado = true;
      clearTimeout(temporizadorCarga);
      observador?.disconnect();
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  // Actualiza datos, visibilidad y encuadre cuando cambian los puntos o filtros.
  useEffect(() => {
    const instancia = mapa.current;
    if (!listo || !instancia) return;
    instancia.getSource('extravios').setData(geojson(puntos, 'extravio'));
    instancia.getSource('avistamientos').setData(geojson(puntos, 'avistamiento'));
    for (const capa of ['calor-extravios', 'puntos-extravios']) {
      instancia.setLayoutProperty(capa, 'visibility', verExtravios ? 'visible' : 'none');
    }
    instancia.setLayoutProperty('puntos-avistamientos', 'visibility', verAvistamientos ? 'visible' : 'none');

    const visibles = puntos.filter(
      (p) => (p.tipo === 'extravio' && verExtravios) || (p.tipo === 'avistamiento' && verAvistamientos)
    );
    if (visibles.length) {
      const limites = new maplibregl.LngLatBounds();
      visibles.forEach((p) => limites.extend([p.longitud, p.latitud]));
      instancia.fitBounds(limites, { padding: 60, maxZoom: 14, duration: 900 });
    }
  }, [listo, puntos, verExtravios, verAvistamientos]);

  const sinPuntos = listo && !puntos.some(
    (p) => (p.tipo === 'extravio' && verExtravios) || (p.tipo === 'avistamiento' && verAvistamientos)
  );

  return (
    <div className="relative h-full min-h-[360px] overflow-hidden rounded-2xl border-[3px] border-borde bg-gris-suave">
      {/* maplibre-gl.css fuerza position: relative en el contenedor, por eso se usa tamaño completo. */}
      <div ref={contenedor} className="h-full w-full" />
      {!listo && !error && (
        <div className="absolute inset-0 grid place-items-center">
          <Huella className="size-10 text-naranja/50 animate-respirar" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-secundario">{error}</div>
      )}
      {sinPuntos && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
          <span className="animate-aparecer rounded-full border-[3px] border-borde bg-superficie/95 px-4 py-2 text-sm text-secundario shadow-clay-sm">
            Sin reportes con ubicación en este periodo
          </span>
        </div>
      )}
    </div>
  );
}
