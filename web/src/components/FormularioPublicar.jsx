import { useEffect, useRef, useState } from 'react';
import Boton from './Boton.jsx';
import { Huella, IconoAlerta } from './Iconos.jsx';
import { api } from '../lib/api.js';
import { hoyIso } from '../lib/formato.js';
import PasosFormulario, { NavegacionPasos } from './PasosFormulario.jsx';

const campoBase =
  'campo h-12 w-full px-4 text-base text-tinta outline-none placeholder:text-tenue focus:border-naranja';

function Opciones({ etiqueta, opciones, valor, onCambio }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold">{etiqueta}</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={valor === o.valor}
            onClick={() => onCambio(valor === o.valor ? null : o.valor)}
            className={`rounded-2xl border-[3px] px-4 py-2 text-sm font-bold transition-all ${
              valor === o.valor
                ? 'scale-[1.03] border-naranja bg-naranja-suave text-naranja-oscuro shadow-clay-sm'
                : 'border-borde bg-superficie text-secundario hover:border-naranja/60'
            }`}
          >
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

// Registra al animal rescatado (ficha + foto) y lo publica en adopción a nombre de la organización.
export default function FormularioPublicar({ organizaciones, onPublicado }) {
  const [pasoActual, setPasoActual] = useState(0);
  const [especies, setEspecies] = useState([]);
  const [razas, setRazas] = useState([]);
  const [idOrganizacion, setIdOrganizacion] = useState(String(organizaciones[0]?.id_organizacion ?? ''));
  const [foto, setFoto] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState(null);
  const [nombre, setNombre] = useState('');
  const [idEspecie, setIdEspecie] = useState('');
  const [idRaza, setIdRaza] = useState('');
  const [sexo, setSexo] = useState(null);
  const [tamano, setTamano] = useState(null);
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [color, setColor] = useState('');
  const [senas, setSenas] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [error, setError] = useState(null);
  const [paso, setPaso] = useState(null);
  const entradaFoto = useRef(null);
  const tituloPaso = useRef(null);

  useEffect(() => {
    tituloPaso.current?.focus();
  }, [pasoActual]);

  useEffect(() => {
    api('/catalogos/especies', { autenticado: false })
      .then(({ data }) => {
        setEspecies(data);
        if (data[0]) setIdEspecie(String(data[0].id_especie));
      })
      .catch(() => setEspecies([]));
  }, []);

  useEffect(() => {
    setIdRaza('');
    if (!idEspecie) return setRazas([]);
    api(`/catalogos/razas?id_especie=${idEspecie}`, { autenticado: false })
      .then(({ data }) => setRazas(data))
      .catch(() => setRazas([]));
  }, [idEspecie]);

  useEffect(() => () => vistaPrevia && URL.revokeObjectURL(vistaPrevia), [vistaPrevia]);

  function elegirFoto(archivo) {
    if (!archivo) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) return setError('La foto debe ser JPG, PNG o WebP.');
    if (archivo.size > 5 * 1024 * 1024) return setError('La foto no puede pesar más de 5 MB.');
    setError(null);
    setFoto(archivo);
    setVistaPrevia(URL.createObjectURL(archivo));
  }

  function validarPaso(indice) {
    setError(null);
    const fallar = (mensaje) => {
      setError(mensaje);
      return false;
    };
    if (indice === 0 && !idOrganizacion) return fallar('Selecciona el refugio que publica.');
    if (indice === 0 && !nombre.trim()) return fallar('Escribe el nombre del animal.');
    if (indice === 0 && !idEspecie) return fallar('Elige la especie.');
    if (indice === 1 && !color.trim()) return fallar('Indica el color principal.');
    if (indice === 1 && fechaNacimiento && fechaNacimiento > hoyIso()) return fallar('La fecha de nacimiento no puede estar en el futuro.');
    if (indice === 2 && descripcion.trim().length < 10) return fallar('Cuenta un poco sobre el animal (al menos 10 caracteres).');
    return true;
  }

  function avanzar() {
    if (validarPaso(pasoActual)) setPasoActual((actual) => Math.min(actual + 1, 2));
  }

  async function publicar(e) {
    e.preventDefault();
    if (pasoActual < 2) return avanzar();
    if (![0, 1, 2].every(validarPaso)) return;

    let idMascota = null;
    try {
      setPaso('Creando la ficha…');
      const { data: mascota } = await api('/mascotas', {
        metodo: 'POST',
        cuerpo: {
          nombre: nombre.trim(),
          id_especie: Number(idEspecie),
          ...(idRaza ? { id_raza: idRaza } : {}),
          sexo,
          tamano,
          color_principal: color.trim(),
          senas_particulares: senas.trim() || null,
          fecha_nacimiento: fechaNacimiento || null,
        },
      });
      idMascota = mascota.id_mascota;

      if (foto) {
        setPaso('Subiendo la foto…');
        const formulario = new FormData();
        formulario.append('foto', foto);
        formulario.append('es_principal', 'true');
        await api(`/mascotas/${idMascota}/fotos`, { metodo: 'POST', cuerpo: formulario });
      }

      setPaso('Publicando…');
      await api('/adopciones/publicaciones', {
        metodo: 'POST',
        cuerpo: { id_mascota: idMascota, id_organizacion: idOrganizacion, descripcion: descripcion.trim() },
      });
      onPublicado(`${nombre.trim()} ya está disponible para adopción`);
    } catch (err) {
      setError(
        idMascota
          ? `La ficha se creó, pero no se pudo terminar: ${err.message}. Puedes verla en Expedientes clínicos.`
          : err.message
      );
      setPaso(null);
    }
  }

  return (
    <form onSubmit={publicar} noValidate className="space-y-5">
      <PasosFormulario pasos={['Identidad', 'Características', 'Historia']} actual={pasoActual} />
      {error && (
        <div role="alert" className="flex animate-sacudir items-start gap-3 rounded-2xl border-[3px] border-rosa/40 bg-rosa-suave px-4 py-3 text-sm text-rosa-texto">
          <IconoAlerta className="mt-0.5 size-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <section className="animate-aparecer" key={pasoActual}>
      <h3 ref={tituloPaso} tabIndex="-1" className="mb-1 font-titulo text-xl font-extrabold outline-none">
        {pasoActual === 0 ? 'Datos principales' : pasoActual === 1 ? 'Cómo es' : 'Ayúdanos a presentarlo'}
      </h3>
      <p className="mb-5 text-sm text-secundario">
        {pasoActual === 0 ? 'Agrega una foto e identifica al animal.' : pasoActual === 1 ? 'Completa los rasgos que ayudarán a reconocerlo.' : 'Cuenta lo necesario para encontrarle un hogar adecuado.'}
      </p>

      {pasoActual === 0 && <>
      {organizaciones.length > 1 && (
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Publica como</span>
          <select value={idOrganizacion} onChange={(e) => setIdOrganizacion(e.target.value)} className={campoBase}>
            {organizaciones.map((o) => <option key={o.id_organizacion} value={o.id_organizacion}>{o.nombre}</option>)}
          </select>
        </label>
      )}

      <div className="flex flex-wrap items-center gap-5">
        <button
          type="button"
          onClick={() => entradaFoto.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            elegirFoto(e.dataTransfer.files?.[0]);
          }}
          className="group relative grid size-32 shrink-0 place-items-center overflow-hidden rounded-[22px] border-[3px] border-dashed border-naranja/60 bg-naranja-suave text-naranja-oscuro transition hover:scale-[1.03]"
        >
          {vistaPrevia ? (
            <img src={vistaPrevia} alt="Vista previa" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-sm font-bold">
              <Huella className="size-8 transition-transform group-hover:-rotate-12" />
              Agregar foto
            </span>
          )}
        </button>
        <input ref={entradaFoto} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => elegirFoto(e.target.files?.[0])} />
        <div className="min-w-[220px] flex-1 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-bold">Nombre</span>
            <input value={nombre} maxLength={100} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Pelusa" className={campoBase} />
          </label>
          <p className="text-xs text-secundario">Una buena foto ayuda mucho a que lo adopten. JPG, PNG o WebP, hasta 5 MB.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Especie</span>
          <select value={idEspecie} onChange={(e) => setIdEspecie(e.target.value)} className={campoBase}>
            {especies.map((e) => <option key={e.id_especie} value={e.id_especie}>{e.nombre}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Raza</span>
          <select value={idRaza} onChange={(e) => setIdRaza(e.target.value)} className={campoBase}>
            <option value="">Sin raza definida</option>
            {razas.map((r) => <option key={r.id_raza} value={r.id_raza}>{r.nombre}</option>)}
          </select>
        </label>
      </div>

      <NavegacionPasos siguiente={avanzar} />
      </>}

      {pasoActual === 1 && <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Opciones etiqueta="Sexo" valor={sexo} onCambio={setSexo} opciones={[{ valor: 'hembra', texto: 'Hembra' }, { valor: 'macho', texto: 'Macho' }]} />
        <Opciones
          etiqueta="Tamaño"
          valor={tamano}
          onCambio={setTamano}
          opciones={[{ valor: 'pequeno', texto: 'Pequeño' }, { valor: 'mediano', texto: 'Mediano' }, { valor: 'grande', texto: 'Grande' }]}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Color principal</span>
          <input value={color} maxLength={50} onChange={(e) => setColor(e.target.value)} placeholder="Ej.: Canela" className={campoBase} />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-bold">
            Nacimiento <span className="font-semibold text-secundario">(aproximado, opcional)</span>
          </span>
          <input type="date" value={fechaNacimiento} max={hoyIso()} onChange={(e) => setFechaNacimiento(e.target.value)} className={campoBase} />
        </label>
      </div>

      <label className="block">
        <span className="mb-2 block text-sm font-bold">Señas particulares <span className="font-semibold text-secundario">(opcional)</span></span>
        <input value={senas} maxLength={2000} onChange={(e) => setSenas(e.target.value)} placeholder="Manchas, cicatrices, una oreja caída…" className={campoBase} />
      </label>

      <NavegacionPasos anterior={() => { setError(null); setPasoActual(0); }} siguiente={avanzar} />
      </>}

      {pasoActual === 2 && <>
      <label className="block">
        <span className="mb-2 flex justify-between text-sm font-bold">
          Sobre el animal <span className="font-semibold text-secundario">{descripcion.length}/5000</span>
        </span>
        <textarea
          value={descripcion}
          maxLength={5000}
          rows={4}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Personalidad, cómo se lleva con niños u otras mascotas, qué tipo de hogar necesita…"
          className="campo w-full resize-y px-4 py-3 text-base outline-none placeholder:text-tenue focus:border-naranja"
        />
      </label>

      <div className="flex flex-col gap-3 border-t-[3px] border-borde pt-5 sm:flex-row">
        <button type="button" disabled={Boolean(paso)} onClick={() => { setError(null); setPasoActual(1); }} className="h-14 rounded-2xl border-[3px] border-borde bg-superficie px-5 font-extrabold text-secundario transition hover:border-naranja/60 hover:text-naranja-oscuro">
          Anterior
        </button>
        <Boton type="submit" cargando={Boolean(paso)} textoCargando={paso ?? 'Publicando…'} className="sm:flex-1">
          Publicar en adopción
        </Boton>
      </div>
      </>}
      </section>
    </form>
  );
}
