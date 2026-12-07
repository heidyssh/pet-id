import { useEffect, useRef, useState } from 'react';
import Boton from './Boton.jsx';
import Toast from './Toast.jsx';
import { Huella, IconoAlerta } from './Iconos.jsx';
import { api } from '../lib/api.js';
import { hoyIso, urlImagen } from '../lib/formato.js';
import PasosFormulario, { NavegacionPasos } from './PasosFormulario.jsx';

const campoBase =
  'campo h-14 w-full px-4 text-base text-tinta outline-none placeholder:text-tenue focus:border-naranja';
const etiquetaBase = 'mb-2 block text-[15px] font-bold';

function Opciones({ etiqueta, opciones, valor, onCambio }) {
  return (
    <fieldset>
      <legend className={etiquetaBase}>{etiqueta}</legend>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={valor === o.valor}
            onClick={() => onCambio(valor === o.valor ? null : o.valor)}
            className={`h-12 rounded-2xl border-[3px] px-5 text-[15px] font-bold transition-all ${
              valor === o.valor
                ? 'border-naranja bg-naranja-suave text-naranja-oscuro'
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

const texto = (v) => (v == null ? '' : String(v));

// Registra al animal rescatado (ficha + foto) y lo publica en adopción a nombre
// de la organización. Con `publicacion`, corrige una publicación existente.
export default function FormularioPublicar({ organizaciones, publicacion = null, onPublicado }) {
  const editando = Boolean(publicacion);
  const original = useRef({
    nombre: texto(publicacion?.nombre),
    id_especie: texto(publicacion?.id_especie),
    id_raza: texto(publicacion?.id_raza),
    sexo: publicacion?.sexo ? publicacion.sexo.toLowerCase() : null,
    tamano: publicacion?.tamano ?? null,
    fecha_nacimiento: texto(publicacion?.fecha_nacimiento).slice(0, 10),
    color_principal: texto(publicacion?.color_principal),
    senas_particulares: texto(publicacion?.senas_particulares),
    descripcion: texto(publicacion?.descripcion),
  }).current;
  const [pasoActual, setPasoActual] = useState(0);
  const [especies, setEspecies] = useState([]);
  const [razas, setRazas] = useState([]);
  const [idOrganizacion, setIdOrganizacion] = useState(String(publicacion?.id_organizacion ?? organizaciones[0]?.id_organizacion ?? ''));
  const [foto, setFoto] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState(null);
  const [nombre, setNombre] = useState(original.nombre);
  const [idEspecie, setIdEspecie] = useState(original.id_especie);
  const [idRaza, setIdRaza] = useState(original.id_raza);
  const [sexo, setSexo] = useState(original.sexo);
  const [tamano, setTamano] = useState(original.tamano);
  const [fechaNacimiento, setFechaNacimiento] = useState(original.fecha_nacimiento);
  const [color, setColor] = useState(original.color_principal);
  const [senas, setSenas] = useState(original.senas_particulares);
  const [descripcion, setDescripcion] = useState(original.descripcion);
  const [error, setError] = useState(null);
  const [paso, setPaso] = useState(null);
  const entradaFoto = useRef(null);
  const tituloPaso = useRef(null);
  const fotoActual = editando ? urlImagen(publicacion.foto_url) : null;
  // Las fotos pertenecen a quien registró la ficha.
  const puedeCambiarFoto = !editando || Boolean(publicacion.propia);

  useEffect(() => {
    tituloPaso.current?.focus();
  }, [pasoActual]);

  useEffect(() => {
    api('/catalogos/especies', { autenticado: false })
      .then(({ data }) => {
        setEspecies(data);
        if (data[0]) setIdEspecie((actual) => actual || String(data[0].id_especie));
      })
      .catch(() => setEspecies([]));
  }, []);

  useEffect(() => {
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

  async function guardarCambios() {
    const actual = {
      nombre: nombre.trim(),
      id_especie: idEspecie,
      id_raza: idRaza,
      sexo,
      tamano,
      fecha_nacimiento: fechaNacimiento,
      color_principal: color.trim(),
      senas_particulares: senas.trim(),
      descripcion: descripcion.trim(),
    };
    const cambios = {};
    for (const [campo, valor] of Object.entries(actual)) {
      if (valor === (typeof original[campo] === 'string' ? original[campo].trim() : original[campo])) continue;
      if (campo === 'id_especie') cambios[campo] = Number(valor);
      else if (['id_raza', 'fecha_nacimiento', 'senas_particulares'].includes(campo)) cambios[campo] = valor || null;
      else cambios[campo] = valor;
    }
    if (!Object.keys(cambios).length && !foto) return onPublicado(null);
    try {
      if (Object.keys(cambios).length) {
        setPaso('Guardando cambios…');
        await api(`/adopciones/publicaciones/${publicacion.id_publicacion}`, { metodo: 'PATCH', cuerpo: cambios });
      }
      if (foto) {
        setPaso('Subiendo la foto…');
        const formulario = new FormData();
        formulario.append('foto', foto);
        formulario.append('es_principal', 'true');
        await api(`/mascotas/${publicacion.id_mascota}/fotos`, { metodo: 'POST', cuerpo: formulario });
      }
      onPublicado(`Se actualizó la información de ${actual.nombre}`);
    } catch (err) {
      setError(err.message);
      setPaso(null);
    }
  }

  async function publicar(e) {
    e.preventDefault();
    if (pasoActual < 2) return avanzar();
    if (![0, 1, 2].every(validarPaso)) return;
    if (editando) return guardarCambios();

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
      <PasosFormulario
        pasos={['Identidad', 'Características', 'Historia']}
        actual={pasoActual}
        onCambiar={(paso) => {
          setError(null);
          setPasoActual(paso);
        }}
      />
      <Toast mensaje={error} tipo="error" onCerrar={() => setError(null)} />

      <section className="animate-aparecer space-y-6" key={pasoActual}>
      <div>
      <h3 ref={tituloPaso} tabIndex="-1" className="mb-1 font-titulo text-2xl font-extrabold outline-none">
        {pasoActual === 0 ? 'Datos principales' : pasoActual === 1 ? 'Cómo es' : 'Ayúdanos a presentarlo'}
      </h3>
      <p className="text-[15px] text-secundario">
        {pasoActual === 0 ? 'Agrega una foto e identifica al animal.' : pasoActual === 1 ? 'Completa los rasgos que ayudarán a reconocerlo.' : 'Cuenta lo necesario para encontrarle un hogar adecuado.'}
      </p>
      </div>

      {pasoActual === 0 && <>
      {!editando && organizaciones.length > 1 && (
        <label className="block">
          <span className={etiquetaBase}>Publica como</span>
          <select value={idOrganizacion} onChange={(e) => setIdOrganizacion(e.target.value)} className={campoBase}>
            {organizaciones.map((o) => <option key={o.id_organizacion} value={o.id_organizacion}>{o.nombre}</option>)}
          </select>
        </label>
      )}

      <div className="flex flex-wrap items-start gap-6">
        <button
          type="button"
          disabled={!puedeCambiarFoto}
          onClick={() => entradaFoto.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (puedeCambiarFoto) elegirFoto(e.dataTransfer.files?.[0]);
          }}
          className="group relative grid size-44 shrink-0 place-items-center overflow-hidden rounded-3xl border-[3px] border-dashed border-naranja/60 bg-naranja-suave text-naranja-oscuro transition-colors hover:border-naranja disabled:cursor-not-allowed disabled:hover:border-naranja/60 sm:size-52"
        >
          {vistaPrevia || fotoActual ? (
            <>
              <img src={vistaPrevia || fotoActual} alt="Foto del animal" className="absolute inset-0 size-full object-cover" />
              {puedeCambiarFoto && (
                <span className="absolute inset-x-3 bottom-3 rounded-xl bg-tinta-fija/70 px-3 py-1.5 text-sm font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  Cambiar foto
                </span>
              )}
            </>
          ) : (
            <span className="flex flex-col items-center gap-2 text-base font-bold">
              <Huella className="size-10" />
              {puedeCambiarFoto ? 'Agregar foto' : 'Sin foto'}
            </span>
          )}
        </button>
        <input ref={entradaFoto} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => elegirFoto(e.target.files?.[0])} />
        <div className="min-w-[240px] flex-1 space-y-3">
          <label className="block">
            <span className={etiquetaBase}>Nombre</span>
            <input value={nombre} maxLength={100} onChange={(e) => setNombre(e.target.value)} placeholder="Ej.: Pelusa" className={campoBase} />
          </label>
          <p className="text-sm leading-relaxed text-secundario">
            {puedeCambiarFoto
              ? 'Una buena foto ayuda mucho a que lo adopten. JPG, PNG o WebP, hasta 5 MB.'
              : 'Solo la persona que registró la ficha puede cambiar la foto.'}
          </p>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className={etiquetaBase}>Especie</span>
          <select
            value={idEspecie}
            onChange={(e) => {
              // Una raza de otra especie ya no aplica.
              setIdEspecie(e.target.value);
              setIdRaza('');
            }}
            className={campoBase}
          >
            {especies.map((e) => <option key={e.id_especie} value={e.id_especie}>{e.nombre}</option>)}
          </select>
        </label>
        <label className="block">
          <span className={etiquetaBase}>Raza</span>
          <select value={idRaza} onChange={(e) => setIdRaza(e.target.value)} className={campoBase}>
            <option value="">Sin raza definida</option>
            {razas.map((r) => <option key={r.id_raza} value={r.id_raza}>{r.nombre}</option>)}
          </select>
        </label>
      </div>

      <NavegacionPasos siguiente={avanzar} />
      </>}

      {pasoActual === 1 && <>
      <div className="grid gap-6 sm:grid-cols-2">
        <Opciones etiqueta="Sexo" valor={sexo} onCambio={setSexo} opciones={[{ valor: 'hembra', texto: 'Hembra' }, { valor: 'macho', texto: 'Macho' }]} />
        <Opciones
          etiqueta="Tamaño"
          valor={tamano}
          onCambio={setTamano}
          opciones={[{ valor: 'pequeno', texto: 'Pequeño' }, { valor: 'mediano', texto: 'Mediano' }, { valor: 'grande', texto: 'Grande' }]}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className={etiquetaBase}>Color principal</span>
          <input value={color} maxLength={50} onChange={(e) => setColor(e.target.value)} placeholder="Ej.: Canela" className={campoBase} />
        </label>
        <label className="block">
          <span className={etiquetaBase}>
            Nacimiento <span className="font-semibold text-secundario">(aproximado, opcional)</span>
          </span>
          <input type="date" value={fechaNacimiento} max={hoyIso()} onChange={(e) => setFechaNacimiento(e.target.value)} className={campoBase} />
        </label>
      </div>

      <label className="block">
        <span className={etiquetaBase}>Señas particulares <span className="font-semibold text-secundario">(opcional)</span></span>
        <input value={senas} maxLength={2000} onChange={(e) => setSenas(e.target.value)} placeholder="Manchas, cicatrices, una oreja caída…" className={campoBase} />
      </label>

      <NavegacionPasos anterior={() => { setError(null); setPasoActual(0); }} siguiente={avanzar} />
      </>}

      {pasoActual === 2 && <>
      <label className="block">
        <span className="mb-2 flex justify-between text-[15px] font-bold">
          Sobre el animal <span className="font-semibold text-secundario">{descripcion.length}/5000</span>
        </span>
        <textarea
          value={descripcion}
          maxLength={5000}
          rows={7}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Personalidad, cómo se lleva con niños u otras mascotas, qué tipo de hogar necesita…"
          className="campo w-full resize-y px-4 py-3 text-base outline-none placeholder:text-tenue focus:border-naranja"
        />
      </label>

      <div className="flex flex-col gap-3 border-t-[3px] border-borde pt-6 sm:flex-row">
        <button type="button" disabled={Boolean(paso)} onClick={() => { setError(null); setPasoActual(1); }} className="h-14 rounded-2xl border-[3px] border-borde bg-superficie px-5 font-extrabold text-secundario transition hover:border-naranja/60 hover:text-naranja-oscuro">
          Anterior
        </button>
        <Boton type="submit" cargando={Boolean(paso)} textoCargando={paso ?? 'Publicando…'} className="sm:flex-1">
          {editando ? 'Guardar cambios' : 'Publicar en adopción'}
        </Boton>
      </div>
      </>}
      </section>
    </form>
  );
}
