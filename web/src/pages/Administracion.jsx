import { useCallback, useEffect, useRef, useState } from 'react';
import Modal from '../components/Modal.jsx';
import { Huella, IconoAlerta, IconoCheck, IconoCorreo, IconoEscudo } from '../components/Iconos.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from '../lib/api.js';
import { usePanelEnVivo } from '../lib/realtime.js';

const ROLES = [
  { valor: 'ciudadano', texto: 'Ciudadano', detalle: 'Usa la app móvil: mascotas, reportes y avistamientos.', clase: 'bg-gris-suave text-secundario' },
  { valor: 'personal_veterinario', texto: 'Veterinaria', detalle: 'Entra al panel y certifica expedientes de su clínica verificada.', clase: 'bg-menta-suave text-menta-texto' },
  { valor: 'personal_refugio', texto: 'Refugio', detalle: 'Entra al panel y gestiona adopciones de su refugio verificado.', clase: 'bg-amarillo-suave text-amarillo-texto' },
  { valor: 'administrador', texto: 'Administrador', detalle: 'Equipo de TI: aprueba aliados, gestiona cuentas y consulta todo. No edita fichas ni certifica.', clase: 'bg-lila-suave text-lila-texto' },
];
const ROL = Object.fromEntries(ROLES.map((r) => [r.valor, r]));
const numero = new Intl.NumberFormat('es-HN');

function Aviso({ aviso, onFin }) {
  useEffect(() => {
    const t = setTimeout(onFin, 3400);
    return () => clearTimeout(t);
  }, [aviso, onFin]);
  const error = aviso.tipo === 'error';
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`fixed bottom-6 right-6 z-50 flex max-w-md animate-aparecer items-center gap-3 rounded-2xl border-[3px] bg-superficie px-5 py-4 font-bold shadow-clay ${
        error ? 'border-rosa/40 text-rosa-texto' : 'border-menta/40 text-menta-texto'
      }`}
    >
      {error ? <IconoAlerta className="size-6 shrink-0" /> : <IconoCheck className="size-6 shrink-0" />}
      {aviso.texto}
    </div>
  );
}

function Vacio({ titulo, texto }) {
  return (
    <div className="flex animate-aparecer flex-col items-center py-14 text-center">
      <div className="grid size-16 place-items-center rounded-[22px] bg-naranja-suave text-naranja animate-flotar">
        <Huella className="size-8" />
      </div>
      <p className="mt-4 font-titulo text-lg font-extrabold">{titulo}</p>
      <p className="mt-1 max-w-sm text-sm text-secundario">{texto}</p>
    </div>
  );
}

function Chip({ activo, onClick, children, contador }) {
  return (
    <button
      type="button"
      aria-pressed={activo}
      onClick={onClick}
      className={`flex items-center gap-2 rounded-full border-[3px] px-4 py-1.5 text-sm font-bold transition-all ${
        activo ? 'border-naranja bg-naranja-suave text-naranja-oscuro' : 'border-borde bg-superficie text-secundario hover:border-naranja/50'
      }`}
    >
      {children}
      {contador > 0 && <span className="rounded-full bg-rosa px-2 text-xs text-white">{contador}</span>}
    </button>
  );
}

function BotonSecundario({ children, peligro = false, ...props }) {
  return (
    <button
      type="button"
      {...props}
      className={`rounded-2xl border-[3px] bg-superficie px-4 py-2 text-sm font-extrabold transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 ${
        peligro ? 'border-rosa/50 text-rosa-texto hover:bg-rosa-suave' : 'border-naranja text-naranja-oscuro hover:bg-naranja-suave'
      } ${props.className ?? ''}`}
    >
      {children}
    </button>
  );
}

function Confirmar({ confirmacion, onCerrar }) {
  const [trabajando, setTrabajando] = useState(false);
  const [motivo, setMotivo] = useState('');
  useEffect(() => setMotivo(''), [confirmacion]);
  if (!confirmacion) return null;
  return (
    <Modal abierto titulo={confirmacion.titulo} descripcion={confirmacion.texto} onCerrar={onCerrar}>
      {confirmacion.conMotivo && (
        <label className="mb-5 block">
          <span className="mb-2 block font-bold">Motivo <span className="font-semibold text-secundario">(opcional, se envía por correo)</span></span>
          <textarea
            value={motivo}
            maxLength={300}
            rows={3}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej.: no pudimos confirmar el permiso de funcionamiento."
            className="campo w-full resize-none px-4 py-3 outline-none focus-visible:outline-none placeholder:text-tenue"
          />
          <span className="mt-1 block text-right text-xs text-secundario">{motivo.length}/300</span>
        </label>
      )}
      <div className="flex justify-end gap-3">
        <BotonSecundario onClick={onCerrar}>Cancelar</BotonSecundario>
        <button
          type="button"
          disabled={trabajando}
          onClick={async () => {
            setTrabajando(true);
            await confirmacion.accion(motivo.trim());
            setTrabajando(false);
            onCerrar();
          }}
          className={`h-11 rounded-2xl px-5 font-extrabold transition-transform active:translate-y-0.5 disabled:opacity-60 ${
            confirmacion.peligro ? 'bg-rosa text-tinta shadow-[0_4px_0_#d94f80]' : 'boton-principal'
          }`}
        >
          {trabajando ? 'Guardando…' : confirmacion.boton}
        </button>
      </div>
    </Modal>
  );
}

// ==========================================
// ORGANIZACIONES
// ==========================================

function Organizaciones({ onAviso, onConfirmar, version, onCambio }) {
  const [filtro, setFiltro] = useState('pendientes');
  const [tipo, setTipo] = useState('');
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  const cargar = useCallback(async () => {
    const params = new URLSearchParams({ limite: '100' });
    if (filtro !== 'todas') params.set('verificada', filtro === 'verificadas' ? 'true' : 'false');
    if (tipo) params.set('tipo', tipo);
    try {
      const { data } = await api(`/admin/organizaciones?${params}`);
      setDatos(data.items);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [filtro, tipo]);

  useEffect(() => {
    cargar();
  }, [cargar, version]);

  function cambiarVerificacion(org, verificada) {
    onConfirmar({
      titulo: verificada ? `Aprobar ${org.nombre}` : `Retirar verificación a ${org.nombre}`,
      texto: verificada
        ? `Sus miembros recibirán el rol de ${org.tipo === 'veterinaria' ? 'veterinaria aliada' : 'refugio aliado'} y un correo de aviso, y podrán entrar al panel para ${
            org.tipo === 'veterinaria' ? 'certificar expedientes clínicos' : 'gestionar adopciones'
          }.`
        : 'Dejará de poder certificar registros o publicar adopciones hasta que se vuelva a aprobar.',
      boton: verificada ? 'Aprobar' : 'Retirar verificación',
      peligro: !verificada,
      accion: async () => {
        try {
          await api(`/organizaciones/${org.id_organizacion}/verificacion`, { metodo: 'PATCH', cuerpo: { verificada } });
          onAviso({ texto: verificada ? `${org.nombre} quedó verificada` : `Se retiró la verificación a ${org.nombre}` });
          onCambio();
        } catch (e) {
          onAviso({ tipo: 'error', texto: e.message });
        }
      },
    });
  }

  function rechazar(org) {
    onConfirmar({
      titulo: `Rechazar a ${org.nombre}`,
      texto: 'Se borrará esta solicitud. Las cuentas de sus miembros siguen activas como ciudadanos y recibirán un correo avisando del rechazo.',
      boton: 'Rechazar solicitud',
      peligro: true,
      conMotivo: true,
      accion: async (motivo) => {
        try {
          await api(`/admin/organizaciones/${org.id_organizacion}/rechazo`, { metodo: 'POST', cuerpo: motivo ? { motivo } : {} });
          onAviso({ texto: `Se rechazó la solicitud de ${org.nombre}` });
          onCambio();
        } catch (e) {
          onAviso({ tipo: 'error', texto: e.message });
        }
      },
    });
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Chip activo={filtro === 'pendientes'} onClick={() => setFiltro('pendientes')}>Pendientes</Chip>
        <Chip activo={filtro === 'verificadas'} onClick={() => setFiltro('verificadas')}>Verificadas</Chip>
        <Chip activo={filtro === 'todas'} onClick={() => setFiltro('todas')}>Todas</Chip>
        <span className="mx-2 h-6 w-[3px] rounded-full bg-borde" aria-hidden="true" />
        <Chip activo={tipo === ''} onClick={() => setTipo('')}>Ambos tipos</Chip>
        <Chip activo={tipo === 'veterinaria'} onClick={() => setTipo('veterinaria')}>Veterinarias</Chip>
        <Chip activo={tipo === 'refugio'} onClick={() => setTipo('refugio')}>Refugios</Chip>
      </div>

      {error ? (
        <p className="mt-8 text-center text-rosa-texto">{error}</p>
      ) : !datos ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {[0, 1].map((i) => <div key={i} className="h-44 animate-pulse rounded-[20px] bg-borde/50" />)}
        </div>
      ) : datos.length === 0 ? (
        <Vacio
          titulo={filtro === 'pendientes' ? 'No hay solicitudes pendientes' : 'No hay organizaciones aquí'}
          texto={
            filtro === 'pendientes'
              ? 'Cuando una veterinaria o refugio se registre en la web, aparecerá aquí para que la apruebes o la rechaces.'
              : 'Prueba con otro filtro.'
          }
        />
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {datos.map((org, i) => (
            <li
              key={org.id_organizacion}
              className="flex animate-aparecer flex-col rounded-[20px] border-[3px] border-borde bg-superficie p-5 transition-transform hover:-translate-y-1"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-titulo text-xl font-extrabold">{org.nombre}</p>
                  <p className="text-sm text-secundario">{org.tipo === 'veterinaria' ? 'Veterinaria' : 'Refugio'}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${
                    org.verificada ? 'bg-menta-suave text-menta-texto' : 'bg-amarillo-suave text-amarillo-texto'
                  }`}
                >
                  {org.verificada ? 'Verificada' : 'Pendiente'}
                </span>
              </div>

              {(org.direccion || org.telefono) && (
                <p className="mt-3 text-sm text-secundario">{[org.direccion, org.telefono].filter(Boolean).join(' · ')}</p>
              )}

              <div className="mt-3 flex-1 space-y-2">
                {org.miembros?.length ? (
                  org.miembros.map((m) => (
                    <div key={m.id_usuario} className="rounded-2xl bg-crema px-3 py-2 text-sm">
                      <p className="font-bold">
                        {m.nombre} {m.apellido}
                        {m.UsuarioOrganizacion?.cargo && (
                          <span className="font-semibold text-secundario"> · {m.UsuarioOrganizacion.cargo}</span>
                        )}
                      </p>
                      <p className="flex flex-wrap gap-x-3 text-secundario">
                        <a href={`mailto:${m.correo}`} className="inline-flex items-center gap-1 hover:text-naranja-oscuro">
                          <IconoCorreo className="size-3.5" /> {m.correo}
                        </a>
                        {m.telefono && <a href={`tel:${m.telefono}`} className="hover:text-naranja-oscuro">{m.telefono}</a>}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-secundario">Sin miembros registrados.</p>
                )}
              </div>

              <div className="mt-4 flex justify-end gap-3">
                {org.verificada ? (
                  <BotonSecundario peligro onClick={() => cambiarVerificacion(org, false)}>Retirar verificación</BotonSecundario>
                ) : (
                  <>
                    <BotonSecundario peligro onClick={() => rechazar(org)}>Rechazar</BotonSecundario>
                    <button type="button" onClick={() => cambiarVerificacion(org, true)} className="boton-principal h-11 px-6 font-extrabold">
                      Aprobar
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ==========================================
// USUARIOS Y ROLES
// ==========================================

function EditorRoles({ usuario, esYo, onGuardado, onAviso }) {
  const [roles, setRoles] = useState(usuario.roles.map((r) => r.nombre));
  const [guardando, setGuardando] = useState(false);

  function alternar(valor) {
    setRoles((actual) => (actual.includes(valor) ? actual.filter((r) => r !== valor) : [...actual, valor]));
  }

  async function guardar() {
    setGuardando(true);
    try {
      await api(`/admin/usuarios/${usuario.id_usuario}/roles`, { metodo: 'PUT', cuerpo: { roles } });
      onAviso({ texto: `Roles de ${usuario.nombre} actualizados` });
      onGuardado();
    } catch (e) {
      onAviso({ tipo: 'error', texto: e.message });
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-3">
      {ROLES.map((r) => {
        const marcado = roles.includes(r.valor);
        const bloqueado = esYo && r.valor === 'administrador';
        return (
          <label
            key={r.valor}
            className={`flex cursor-pointer items-start gap-3 rounded-2xl border-[3px] p-3 transition-all ${
              marcado ? 'border-naranja bg-naranja-suave' : 'border-borde bg-superficie hover:border-naranja/50'
            } ${bloqueado ? 'cursor-not-allowed opacity-70' : ''}`}
          >
            <input type="checkbox" className="peer sr-only" checked={marcado} disabled={bloqueado} onChange={() => alternar(r.valor)} />
            <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border-[3px] transition ${marcado ? 'border-naranja bg-naranja' : 'border-borde bg-superficie'} peer-focus-visible:outline-3 peer-focus-visible:outline-naranja`}>
              <svg viewBox="0 0 16 16" className={`size-3.5 text-tinta transition ${marcado ? 'scale-100' : 'scale-0'}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m3.5 8.5 3 3 6-7" />
              </svg>
            </span>
            <span>
              <span className="block font-titulo font-extrabold">{r.texto}</span>
              <span className="block text-sm text-secundario">{bloqueado ? 'No puedes quitarte tu propio rol de administrador.' : r.detalle}</span>
            </span>
          </label>
        );
      })}
      <p className="text-xs text-secundario">Al guardar se cierran las sesiones abiertas de este usuario para aplicar los permisos nuevos.</p>
      <button type="button" disabled={guardando || roles.length === 0} onClick={guardar} className="boton-principal h-12 w-full font-extrabold">
        {guardando ? 'Guardando…' : roles.length === 0 ? 'Elige al menos un rol' : 'Guardar roles'}
      </button>
    </div>
  );
}

function Usuarios({ onAviso, onConfirmar, version, onCambio }) {
  const { usuario: yo } = useAuth();
  const [busqueda, setBusqueda] = useState('');
  const [rol, setRol] = useState('');
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [editando, setEditando] = useState(null);
  const pedido = useRef(0);

  const cargar = useCallback(async (texto, filtroRol, numeroPagina) => {
    const id = ++pedido.current;
    setCargando(true);
    const params = new URLSearchParams({ pagina: String(numeroPagina), limite: '15' });
    if (texto.trim()) params.set('q', texto.trim());
    if (filtroRol) params.set('rol', filtroRol);
    try {
      const { data } = await api(`/admin/usuarios?${params}`);
      if (id === pedido.current) setDatos(data);
    } catch (e) {
      if (id === pedido.current) onAviso({ tipo: 'error', texto: e.message });
    } finally {
      if (id === pedido.current) setCargando(false);
    }
  }, [onAviso]);

  useEffect(() => {
    const t = setTimeout(() => cargar(busqueda, rol, pagina), busqueda ? 300 : 0);
    return () => clearTimeout(t);
  }, [busqueda, rol, pagina, cargar, version]);

  function cambiarEstado(u) {
    const activar = !u.activo;
    onConfirmar({
      titulo: activar ? `Reactivar a ${u.nombre} ${u.apellido}` : `Desactivar a ${u.nombre} ${u.apellido}`,
      texto: activar
        ? 'Podrá volver a iniciar sesión en la app y en el panel.'
        : 'No podrá iniciar sesión y se cerrarán todas sus sesiones abiertas. Sus datos no se borran.',
      boton: activar ? 'Reactivar' : 'Desactivar',
      peligro: !activar,
      accion: async () => {
        try {
          await api(`/admin/usuarios/${u.id_usuario}/estado`, { metodo: 'PATCH', cuerpo: { activo: activar } });
          onAviso({ texto: activar ? `${u.nombre} fue reactivado` : `${u.nombre} fue desactivado` });
          onCambio();
        } catch (e) {
          onAviso({ tipo: 'error', texto: e.message });
        }
      },
    });
  }

  const items = datos?.items ?? [];
  const total = datos?.paginacion?.total ?? 0;
  const totalPaginas = datos?.paginacion?.total_paginas ?? 1;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="campo flex min-w-[260px] flex-1 items-center gap-3 px-4">
          <svg viewBox="0 0 24 24" className="size-5 shrink-0 text-secundario" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <span className="sr-only">Buscar usuario</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => {
              setBusqueda(e.target.value);
              setPagina(1);
            }}
            placeholder="Buscar por nombre, correo o teléfono"
            className="h-12 w-full bg-transparent outline-none focus-visible:outline-none placeholder:text-tenue"
          />
          {cargando && datos && <span className="size-4 shrink-0 rounded-full border-2 border-naranja/30 border-t-naranja animate-girar" aria-hidden="true" />}
        </label>
        <div className="campo relative">
          <label className="sr-only" htmlFor="filtro-rol">Rol</label>
          <select
            id="filtro-rol"
            value={rol}
            onChange={(e) => {
              setRol(e.target.value);
              setPagina(1);
            }}
            className="h-12 cursor-pointer appearance-none bg-transparent pl-4 pr-10 font-bold outline-none focus-visible:outline-none"
          >
            <option value="">Todos los roles</option>
            {ROLES.map((r) => <option key={r.valor} value={r.valor}>{r.texto}</option>)}
          </select>
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </div>
      </div>

      {!datos ? (
        <div className="mt-6 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-borde/50" />)}</div>
      ) : items.length === 0 ? (
        <Vacio titulo="Sin usuarios" texto={busqueda || rol ? 'Nadie coincide con esa búsqueda.' : 'Aún no hay cuentas registradas.'} />
      ) : (
        <div className={`mt-6 overflow-x-auto transition-opacity ${cargando ? 'opacity-60' : ''}`}>
          <table className="w-full min-w-[760px] text-left">
            <thead>
              <tr className="text-sm text-secundario">
                <th className="px-3 py-3 font-semibold">Usuario</th>
                <th className="px-3 py-3 font-semibold">Teléfono</th>
                <th className="px-3 py-3 font-semibold">Roles</th>
                <th className="px-3 py-3 font-semibold">Estado</th>
                <th className="px-3 py-3 font-semibold">Registro</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y-[3px] divide-borde/60">
              {items.map((u, i) => {
                const esYo = String(u.id_usuario) === String(yo?.id_usuario);
                return (
                  <tr key={u.id_usuario} className="animate-aparecer transition-colors hover:bg-crema" style={{ animationDelay: `${i * 35}ms` }}>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-naranja-suave font-titulo font-black text-naranja-oscuro">
                          {`${u.nombre?.[0] ?? ''}${u.apellido?.[0] ?? ''}`.toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-titulo font-extrabold">
                            {u.nombre} {u.apellido} {esYo && <span className="text-xs font-bold text-naranja-oscuro">(tú)</span>}
                          </p>
                          <p className="truncate text-sm text-secundario">
                            {u.correo}
                            {!u.correo_verificado && <span className="ml-1 text-xs text-amarillo-texto" title="Correo sin verificar">· sin verificar</span>}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-sm">{u.telefono ?? '—'}</td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {u.roles.map((r) => (
                          <span key={r.nombre} className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${ROL[r.nombre]?.clase ?? ''}`}>
                            {ROL[r.nombre]?.texto ?? r.nombre}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1.5 text-sm font-bold ${u.activo ? 'text-menta-texto' : 'text-rosa-texto'}`}>
                        <span className={`size-2 rounded-full ${u.activo ? 'bg-menta' : 'bg-rosa'}`} />
                        {u.activo ? 'Activo' : 'Desactivado'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-sm text-secundario">
                      {new Date(u.fecha_registro).toLocaleDateString('es-HN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-2">
                        <BotonSecundario onClick={() => setEditando(u)}>Roles</BotonSecundario>
                        <BotonSecundario peligro={u.activo} disabled={esYo} title={esYo ? 'No puedes desactivar tu propia cuenta' : undefined} onClick={() => cambiarEstado(u)}>
                          {u.activo ? 'Desactivar' : 'Reactivar'}
                        </BotonSecundario>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {datos && total > 0 && (
        <div className="mt-5 flex items-center justify-between text-sm text-secundario">
          <span>{numero.format(total)} {total === 1 ? 'usuario' : 'usuarios'}</span>
          <div className="flex items-center gap-2">
            <BotonSecundario disabled={pagina <= 1} onClick={() => setPagina((p) => p - 1)}>Anterior</BotonSecundario>
            <span className="px-2 font-bold">{pagina} / {Math.max(1, totalPaginas)}</span>
            <BotonSecundario disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => p + 1)}>Siguiente</BotonSecundario>
          </div>
        </div>
      )}

      <Modal
        abierto={Boolean(editando)}
        onCerrar={() => setEditando(null)}
        titulo={editando ? `Roles de ${editando.nombre} ${editando.apellido}` : ''}
        descripcion="Define qué puede hacer esta cuenta en PetID."
      >
        {editando && (
          <EditorRoles
            usuario={editando}
            esYo={String(editando.id_usuario) === String(yo?.id_usuario)}
            onAviso={onAviso}
            onGuardado={() => {
              setEditando(null);
              onCambio();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

// ==========================================
// PÁGINA
// ==========================================

export default function Administracion() {
  const [pestana, setPestana] = useState('organizaciones');
  const [resumen, setResumen] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [confirmacion, setConfirmacion] = useState(null);
  const [version, setVersion] = useState(0);

  const cargarResumen = useCallback(() => {
    api('/admin/resumen').then(({ data }) => setResumen(data)).catch(() => {});
  }, []);

  useEffect(() => {
    document.title = 'Administración · PetID';
  }, []);
  useEffect(() => {
    cargarResumen();
  }, [cargarResumen, version]);

  const refrescar = useCallback(() => setVersion((v) => v + 1), []);
  usePanelEnVivo(refrescar);
  const cerrarAviso = useCallback(() => setAviso(null), []);
  const cerrarConfirmacion = useCallback(() => setConfirmacion(null), []);

  const tarjetas = resumen
    ? [
        { titulo: 'Usuarios', valor: resumen.usuarios },
        { titulo: 'Organizaciones por aprobar', valor: resumen.organizaciones_pendientes, alerta: resumen.organizaciones_pendientes > 0 },
        { titulo: 'Adopciones disponibles', valor: resumen.adopciones_activas },
        { titulo: 'Avistamientos', valor: resumen.avistamientos },
      ]
    : [];

  return (
    <section className="mx-auto max-w-7xl">
      <header className="animate-aparecer">
        <h1 className="flex items-center gap-3 font-titulo text-5xl font-black tracking-tight">
          Administración
          <IconoEscudo className="size-9 text-naranja" />
        </h1>
        <p className="mt-2 text-lg text-secundario">Verifica aliados y controla quién puede hacer qué en PetID.</p>
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {resumen
          ? tarjetas.map((t, i) => (
              <article key={t.titulo} className="clay animate-aparecer p-5 transition-transform hover:-translate-y-1" style={{ animationDelay: `${100 + i * 60}ms` }}>
                <p className="text-secundario">{t.titulo}</p>
                <p className={`mt-1 font-titulo text-4xl font-black ${t.alerta ? 'text-rosa-fuerte' : ''}`}>{numero.format(t.valor)}</p>
              </article>
            ))
          : [0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-[20px] bg-borde/50" />)}
      </div>

      <div className="clay mt-6 animate-aparecer p-6 [animation-delay:300ms]">
        <div className="flex flex-wrap gap-2 border-b-[3px] border-borde pb-4" role="tablist">
          {[
            { id: 'organizaciones', texto: 'Veterinarias y refugios', contador: resumen?.organizaciones_pendientes },
            { id: 'usuarios', texto: 'Usuarios y roles' },
          ].map((p) => (
            <button
              key={p.id}
              role="tab"
              type="button"
              aria-selected={pestana === p.id}
              onClick={() => setPestana(p.id)}
              className={`flex items-center gap-2 rounded-2xl border-[3px] px-4 py-2 font-titulo text-base font-bold transition-all ${
                pestana === p.id ? 'border-naranja bg-naranja-suave text-naranja-oscuro shadow-[0_4px_0_rgb(255_140_66/0.25)]' : 'border-transparent text-secundario hover:bg-crema hover:text-tinta'
              }`}
            >
              {p.texto}
              {p.contador > 0 && <span className="rounded-full bg-rosa px-2 text-xs text-white">{p.contador}</span>}
            </button>
          ))}
        </div>
        <div key={pestana} className="mt-5 animate-aparecer">
          {pestana === 'organizaciones' ? (
            <Organizaciones onAviso={setAviso} onConfirmar={setConfirmacion} version={version} onCambio={refrescar} />
          ) : (
            <Usuarios onAviso={setAviso} onConfirmar={setConfirmacion} version={version} onCambio={refrescar} />
          )}
        </div>
      </div>

      <Confirmar confirmacion={confirmacion} onCerrar={cerrarConfirmacion} />
      {aviso && <Aviso aviso={aviso} onFin={cerrarAviso} />}
    </section>
  );
}

