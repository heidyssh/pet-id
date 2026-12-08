import { useEffect, useRef, useState } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { api } from '../lib/api.js';
import { maplibregl } from '../lib/mapa.js';
import { IconoPin } from './Iconos.jsx';

let configuracionCache = null;

export default function SelectorUbicacion({ valor, onChange, error }) {
  const contenedor = useRef(null);
  const mapa = useRef(null);
  const marcador = useRef(null);
  const onChangeRef = useRef(onChange);
  const [listo, setListo] = useState(false);
  const [consultando, setConsultando] = useState(false);
  const [errorMapa, setErrorMapa] = useState(null);

  onChangeRef.current = onChange;

  async function seleccionar(latitud, longitud) {
    const coordenadas = {
      latitud: Number(latitud.toFixed(6)),
      longitud: Number(longitud.toFixed(6)),
    };
    onChangeRef.current({ ...coordenadas, direccion: '' });
    setConsultando(true);
    setErrorMapa(null);
    try {
      const query = new URLSearchParams({ latitud: coordenadas.latitud, longitud: coordenadas.longitud });
      const { data } = await api(`/mapas/geocodificar-reversa?${query}`, { autenticado: false });
      const direccion = data.items?.[0]?.direccion ?? '';
      if (!direccion) throw new Error('No encontramos la dirección de ese punto. Prueba marcando un lugar cercano.');
      onChangeRef.current({ ...coordenadas, direccion });
    } catch (e) {
      setErrorMapa(e.message);
    } finally {
      setConsultando(false);
    }
  }

  useEffect(() => {
    let cancelado = false;
    let observador;
    let temporizadorCarga;

    (async () => {
      try {
        configuracionCache ??= (await api('/mapas/configuracion', { autenticado: false })).data;
        if (cancelado || !contenedor.current) return;
        const { style_url, centro_inicial } = configuracionCache;
        const centro = valor?.latitud != null
          ? [valor.longitud, valor.latitud]
          : [centro_inicial.longitud, centro_inicial.latitud];
        const instancia = new maplibregl.Map({
          container: contenedor.current,
          style: style_url,
          center: centro,
          zoom: valor?.latitud != null ? 16 : centro_inicial.zoom,
          attributionControl: { compact: true },
        });

        let estiloListo = false;
        const confirmarCarga = () => {
          if (cancelado || estiloListo) return;
          estiloListo = true;
          clearTimeout(temporizadorCarga);
          setErrorMapa(null);
          setListo(true);
          requestAnimationFrame(() => instancia.resize());
        };
        const comprobarEstilo = () => {
          if (instancia.isStyleLoaded()) confirmarCarga();
        };
        const informarError = ({ error: errorCarga }) => {
          if (cancelado || estiloListo) return;
          const detalle = errorCarga?.message;
          setErrorMapa(detalle
            ? `No pudimos cargar el mapa: ${detalle}`
            : 'No pudimos cargar el mapa. Comprueba tu conexion y vuelve a intentarlo.');
        };

        // En producción los recursos pueden venir de caché y el estilo quedar
        // listo muy rápido. Escuchamos ambos estados y comprobamos el actual
        // para no dejar una capa de carga tapando un mapa ya utilizable.
        instancia.once('load', confirmarCarga);
        instancia.on('styledata', comprobarEstilo);
        instancia.on('error', informarError);
        temporizadorCarga = window.setTimeout(() => {
          if (!cancelado && !estiloListo) {
            setErrorMapa('El mapa está tardando demasiado. Comprueba tu conexión y vuelve a intentarlo.');
          }
        }, 15000);
        queueMicrotask(comprobarEstilo);

        instancia.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        mapa.current = instancia;
        observador = new ResizeObserver(() => instancia.resize());
        observador.observe(contenedor.current);

        const colocarMarcador = (latitud, longitud) => {
          if (!marcador.current) {
            marcador.current = new maplibregl.Marker({ color: '#ae4b04', draggable: true })
              .setLngLat([longitud, latitud])
              .addTo(instancia);
            marcador.current.on('dragend', () => {
              const punto = marcador.current.getLngLat();
              seleccionar(punto.lat, punto.lng);
            });
          } else {
            marcador.current.setLngLat([longitud, latitud]);
          }
        };

        if (valor?.latitud != null) colocarMarcador(valor.latitud, valor.longitud);
        instancia.on('click', ({ lngLat }) => {
          colocarMarcador(lngLat.lat, lngLat.lng);
          seleccionar(lngLat.lat, lngLat.lng);
        });
      } catch (e) {
        if (!cancelado) setErrorMapa(e.message);
      }
    })();

    return () => {
      cancelado = true;
      clearTimeout(temporizadorCarga);
      observador?.disconnect();
      marcador.current?.remove();
      marcador.current = null;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  return (
    <div>
      <div className="mb-2 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-tinta">Ubicación de la organización</p>
          <p className="mt-0.5 text-xs text-secundario">Haz clic en el lugar exacto; después puedes arrastrar el marcador.</p>
        </div>
        {valor?.latitud != null && (
          <span className="shrink-0 rounded-full bg-menta-suave px-3 py-1 text-xs font-bold text-menta-texto">Ubicación marcada</span>
        )}
      </div>
      <div className={`relative h-72 overflow-hidden rounded-2xl border bg-gris-suave ${error ? 'border-error' : 'border-borde'}`}>
        <div ref={contenedor} className="h-full w-full" />
        {!listo && !errorMapa && <div className="absolute inset-0 grid place-items-center bg-gris-suave text-sm text-secundario">Cargando mapa…</div>}
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex justify-center">
          <span className="rounded-xl border border-borde bg-superficie/95 px-3 py-2 text-xs font-bold text-secundario shadow-clay-sm backdrop-blur">
            {consultando ? 'Buscando la dirección…' : valor?.direccion || 'Marca el punto exacto en el mapa'}
          </span>
        </div>
      </div>
      {(error || errorMapa) && <p className="mt-2 text-sm text-error">{error || errorMapa}</p>}
      {valor?.latitud != null && (
        <p className="mt-2 flex items-center gap-2 text-xs text-secundario">
          <IconoPin className="size-4 text-naranja-oscuro" />
          {valor.latitud.toFixed(6)}, {valor.longitud.toFixed(6)}
        </p>
      )}
    </div>
  );
}
