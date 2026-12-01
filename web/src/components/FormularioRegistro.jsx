import { useState } from 'react';
import Boton from './Boton.jsx';
import { IconoAlerta } from './Iconos.jsx';
import { api } from '../lib/api.js';
import { hoyIso } from '../lib/formato.js';

export const TIPOS_REGISTRO = [
  { valor: 'vacuna', texto: 'Vacuna' },
  { valor: 'desparasitacion', texto: 'Desparasitación' },
  { valor: 'consulta', texto: 'Consulta' },
  { valor: 'tratamiento', texto: 'Tratamiento' },
];

// Sugerencias de escritura (no son datos guardados): el usuario puede escribir cualquier texto.
const SUGERENCIAS = {
  vacuna: ['Antirrábica', 'Séxtuple (DHPPI+L)', 'Parvovirus', 'Moquillo', 'Bordetella', 'Triple felina', 'Leucemia felina'],
  desparasitacion: ['Desparasitación interna', 'Desparasitación externa', 'Antipulgas y garrapatas'],
  consulta: ['Consulta general', 'Control de peso', 'Revisión post operatoria'],
  tratamiento: ['Antibiótico', 'Curación de herida', 'Tratamiento dermatológico'],
};

const campoBase =
  'campo h-12 w-full px-4 text-base text-tinta outline-none placeholder:text-[#9aa3a6] focus:border-naranja';

// Crea (POST) o edita (PATCH) un registro clínico certificado por una organización verificada.
export default function FormularioRegistro({ idMascota, organizaciones, registro, tipoInicial = 'vacuna', onGuardado }) {
  const editando = Boolean(registro);
  const [idOrganizacion, setIdOrganizacion] = useState(
    String(registro?.id_organizacion ?? organizaciones[0]?.id_organizacion ?? '')
  );
  const [tipo, setTipo] = useState(registro?.tipo_registro ?? tipoInicial);
  const [descripcion, setDescripcion] = useState(registro?.descripcion ?? '');
  const [fechaAplicacion, setFechaAplicacion] = useState(registro?.fecha_aplicacion ?? hoyIso());
  const [proximaFecha, setProximaFecha] = useState(registro?.proxima_fecha ?? '');
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  async function guardar(e) {
    e.preventDefault();
    setError(null);
    if (descripcion.trim().length < 2) return setError('Describe la aplicación (al menos 2 caracteres).');
    if (!fechaAplicacion) return setError('Indica la fecha de aplicación.');
    if (fechaAplicacion > hoyIso()) return setError('La fecha de aplicación no puede estar en el futuro.');
    if (proximaFecha && proximaFecha < fechaAplicacion) {
      return setError('La próxima fecha no puede ser anterior a la aplicación.');
    }

    const cuerpo = {
      tipo_registro: tipo,
      descripcion: descripcion.trim(),
      fecha_aplicacion: fechaAplicacion,
      proxima_fecha: proximaFecha || null,
    };
    setGuardando(true);
    try {
      // "admin" = la administración de PetID certifica sin pertenecer a una organización.
      const ruta = editando
        ? registro.certificado_por_admin
          ? `/panel/historial/${registro.id_historial}`
          : `/historial-clinico/organizaciones/${registro.id_organizacion}/${registro.id_historial}`
        : idOrganizacion === 'admin'
          ? `/panel/mascotas/${idMascota}/historial`
          : `/historial-clinico/organizaciones/${idOrganizacion}/mascotas/${idMascota}`;
      await api(ruta, { metodo: editando ? 'PATCH' : 'POST', cuerpo });
      onGuardado(editando ? 'Registro actualizado' : 'Aplicación registrada y certificada');
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} noValidate className="space-y-5">
      {error && (
        <div role="alert" className="flex animate-sacudir items-start gap-3 rounded-2xl border-[3px] border-rosa/40 bg-rosa-suave px-4 py-3 text-sm text-[#9d1745]">
          <IconoAlerta className="mt-0.5 size-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {!editando && organizaciones.length > 1 && (
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Certifica como</span>
          <select value={idOrganizacion} onChange={(e) => setIdOrganizacion(e.target.value)} className={campoBase}>
            {organizaciones.map((o) => (
              <option key={o.id_organizacion} value={o.id_organizacion}>{o.nombre}</option>
            ))}
          </select>
        </label>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-bold">Tipo de registro</legend>
        <div className="grid grid-cols-2 gap-2">
          {TIPOS_REGISTRO.map((t) => (
            <button
              key={t.valor}
              type="button"
              aria-pressed={tipo === t.valor}
              onClick={() => setTipo(t.valor)}
              className={`rounded-2xl border-[3px] px-3 py-2.5 text-sm font-bold transition-all ${
                tipo === t.valor
                  ? 'scale-[1.03] border-naranja bg-naranja-suave text-naranja-oscuro shadow-clay-sm'
                  : 'border-borde bg-white text-secundario hover:border-naranja/60'
              }`}
            >
              {t.texto}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-2 block text-sm font-bold">
          {tipo === 'vacuna' ? 'Vacuna aplicada' : tipo === 'desparasitacion' ? 'Producto o tipo' : 'Detalle'}
        </span>
        <input
          list={`sugerencias-${tipo}`}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          maxLength={5000}
          placeholder={tipo === 'vacuna' ? 'Ej.: Antirrábica' : 'Escribe el detalle'}
          className={campoBase}
        />
        <datalist id={`sugerencias-${tipo}`}>
          {SUGERENCIAS[tipo].map((s) => <option key={s} value={s} />)}
        </datalist>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Fecha de aplicación</span>
          <input type="date" value={fechaAplicacion} max={hoyIso()} onChange={(e) => setFechaAplicacion(e.target.value)} className={campoBase} />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-bold">
            {tipo === 'consulta' ? 'Próximo control' : 'Próxima dosis'} <span className="font-semibold text-secundario">(opcional)</span>
          </span>
          <input type="date" value={proximaFecha} min={fechaAplicacion} onChange={(e) => setProximaFecha(e.target.value)} className={campoBase} />
        </label>
      </div>

      <Boton type="submit" cargando={guardando} textoCargando="Guardando…">
        {editando ? 'Guardar cambios' : 'Registrar y certificar'}
      </Boton>
    </form>
  );
}
