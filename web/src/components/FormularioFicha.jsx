import { useEffect, useState } from 'react';
import Boton from './Boton.jsx';
import { IconoAlerta } from './Iconos.jsx';
import { api } from '../lib/api.js';
import { hoyIso } from '../lib/formato.js';
import PasosFormulario, { NavegacionPasos } from './PasosFormulario.jsx';

const campoBase =
  'campo h-12 w-full px-4 text-base text-tinta outline-none placeholder:text-tenue focus:border-naranja';

const TAMANOS = [
  { valor: 'pequeno', texto: 'Pequeño' },
  { valor: 'mediano', texto: 'Mediano' },
  { valor: 'grande', texto: 'Grande' },
];

function Opciones({ opciones, valor, onCambio, etiqueta }) {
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

// Corrige los datos físicos de la ficha. Nombre, especie y estado los decide el dueño desde la app.
export default function FormularioFicha({ expediente, onGuardado }) {
  const [pasoActual, setPasoActual] = useState(0);
  const [razas, setRazas] = useState([]);
  const [idRaza, setIdRaza] = useState(expediente.id_raza ? String(expediente.id_raza) : '');
  const [sexo, setSexo] = useState(expediente.sexo?.toLowerCase() ?? null);
  const [fechaNacimiento, setFechaNacimiento] = useState(expediente.fecha_nacimiento ?? '');
  const [color, setColor] = useState(expediente.color_principal ?? '');
  const [tamano, setTamano] = useState(expediente.tamano ?? null);
  const [senas, setSenas] = useState(expediente.senas_particulares ?? '');
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    api(`/catalogos/razas?id_especie=${expediente.id_especie}`, { autenticado: false })
      .then(({ data }) => setRazas(data))
      .catch(() => setRazas([]));
  }, [expediente.id_especie]);

  function avanzar() {
    setError(null);
    if (fechaNacimiento && fechaNacimiento > hoyIso()) {
      setError('La fecha de nacimiento no puede estar en el futuro.');
      return;
    }
    setPasoActual(1);
  }

  async function guardar(e) {
    e.preventDefault();
    setError(null);
    if (pasoActual === 0) {
      avanzar();
      return;
    }
    if (!color.trim()) return setError('Indica el color principal.');
    if (fechaNacimiento && fechaNacimiento > hoyIso()) return setError('La fecha de nacimiento no puede estar en el futuro.');

    // Solo se envían los campos que cambiaron.
    const original = {
      id_raza: expediente.id_raza ? String(expediente.id_raza) : null,
      sexo: expediente.sexo?.toLowerCase() ?? null,
      fecha_nacimiento: expediente.fecha_nacimiento ?? null,
      color_principal: expediente.color_principal ?? '',
      tamano: expediente.tamano ?? null,
      senas_particulares: expediente.senas_particulares ?? null,
    };
    const nuevo = {
      id_raza: idRaza || null,
      sexo,
      fecha_nacimiento: fechaNacimiento || null,
      color_principal: color.trim(),
      tamano,
      senas_particulares: senas.trim() || null,
    };
    const cambios = Object.fromEntries(Object.entries(nuevo).filter(([k, v]) => v !== original[k]));
    if (!Object.keys(cambios).length) return onGuardado(null);

    setGuardando(true);
    try {
      await api(`/panel/mascotas/${expediente.id_mascota}`, { metodo: 'PATCH', cuerpo: cambios });
      onGuardado('Ficha actualizada');
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} noValidate className="space-y-5">
      <PasosFormulario pasos={['Datos generales', 'Rasgos físicos']} actual={pasoActual} />
      {error && (
        <div role="alert" className="flex animate-sacudir items-start gap-3 rounded-2xl border-[3px] border-rosa/40 bg-rosa-suave px-4 py-3 text-sm text-rosa-texto">
          <IconoAlerta className="mt-0.5 size-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {pasoActual === 0 && <section className="animate-aparecer space-y-5">
      <div>
        <h3 className="font-titulo text-xl font-extrabold">Datos generales</h3>
        <p className="mt-1 text-sm text-secundario">Raza, edad aproximada y sexo de la mascota.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Raza</span>
          <select value={idRaza} onChange={(e) => setIdRaza(e.target.value)} className={campoBase}>
            <option value="">Sin raza definida</option>
            {razas.map((r) => <option key={r.id_raza} value={r.id_raza}>{r.nombre}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Fecha de nacimiento</span>
          <input type="date" value={fechaNacimiento} max={hoyIso()} onChange={(e) => setFechaNacimiento(e.target.value)} className={campoBase} />
        </label>
      </div>

      <Opciones
        etiqueta="Sexo"
        valor={sexo}
        onCambio={setSexo}
        opciones={[{ valor: 'hembra', texto: 'Hembra' }, { valor: 'macho', texto: 'Macho' }]}
      />

      <p className="rounded-2xl bg-crema px-4 py-3 text-sm text-secundario">
        El nombre, la especie y el estado de la mascota solo los puede cambiar su dueño desde la app.
      </p>
      <NavegacionPasos siguiente={avanzar} />
      </section>}

      {pasoActual === 1 && <section className="animate-aparecer space-y-5">
      <div>
        <h3 className="font-titulo text-xl font-extrabold">Rasgos físicos</h3>
        <p className="mt-1 text-sm text-secundario">Color, tamaño y señas que ayudan a identificarla.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Color principal</span>
          <input value={color} maxLength={50} onChange={(e) => setColor(e.target.value)} placeholder="Ej.: Canela" className={campoBase} />
        </label>
        <Opciones etiqueta="Tamaño" valor={tamano} onCambio={setTamano} opciones={TAMANOS} />
      </div>

      <label className="block">
        <span className="mb-2 flex justify-between text-sm font-bold">
          Señas particulares <span className="font-semibold text-secundario">{senas.length}/2000</span>
        </span>
        <textarea
          value={senas}
          maxLength={2000}
          rows={3}
          onChange={(e) => setSenas(e.target.value)}
          placeholder="Manchas, cicatrices, collar, comportamiento…"
          className="campo w-full resize-y px-4 py-3 text-base outline-none placeholder:text-tenue focus:border-naranja"
        />
      </label>

      <div className="flex flex-col gap-3 border-t-[3px] border-borde pt-5 sm:flex-row">
        <button type="button" disabled={guardando} onClick={() => { setError(null); setPasoActual(0); }} className="h-14 rounded-2xl border-[3px] border-borde bg-superficie px-5 font-extrabold text-secundario transition hover:border-naranja/60 hover:text-naranja-oscuro">
          Anterior
        </button>
        <Boton type="submit" cargando={guardando} textoCargando="Guardando…" className="sm:flex-1">
          Guardar ficha
        </Boton>
      </div>
      </section>}
    </form>
  );
}
