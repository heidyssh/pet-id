import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { alExpirarSesion, api, borrarSesion, guardarSesion, restaurarSesion } from '../lib/api.js';

export const ROLES_PANEL = ['administrador', 'personal_veterinario', 'personal_refugio'];

export const NOMBRES_ROL = {
  administrador: 'Administración PetID',
  personal_veterinario: 'Veterinaria aliada',
  personal_refugio: 'Refugio aliado',
  ciudadano: 'Cuenta ciudadana',
};

export function rolPrincipal(roles = []) {
  return ROLES_PANEL.find((rol) => roles.includes(rol)) ?? null;
}

export function destinoDe(usuario, organizaciones = []) {
  if (!usuario) return '/login';
  if (rolPrincipal(usuario.roles)) return '/';
  if (organizaciones.some((organizacion) => !organizacion.verificada)) return '/en-revision';
  return '/mi-cuenta';
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [organizaciones, setOrganizaciones] = useState([]);
  const [verificando, setVerificando] = useState(true);
  const [motivoSalida, setMotivoSalida] = useState(null);

  const limpiar = useCallback((motivo = null) => {
    borrarSesion();
    setUsuario(null);
    setOrganizaciones([]);
    setMotivoSalida(motivo);
  }, []);

  useEffect(() => {
    alExpirarSesion(() => limpiar('Tu sesión expiró. Vuelve a iniciar sesión.'));
  }, [limpiar]);

  const refrescar = useCallback(async () => {
    const [{ data: perfil }, { data: orgs }] = await Promise.all([
      api('/auth/me'),
      api('/auth/me/organizaciones'),
    ]);
    setUsuario(perfil);
    setOrganizaciones(orgs);
    return { usuario: perfil, organizaciones: orgs };
  }, []);

  useEffect(() => {
    let cancelado = false;
    restaurarSesion()
      .then((restaurada) => restaurada && refrescar())
      .catch(() => limpiar())
      .finally(() => !cancelado && setVerificando(false));
    return () => {
      cancelado = true;
    };
  }, [limpiar, refrescar]);

  const iniciarSesion = useCallback(async ({ correo, password, recordar }) => {
    const { data } = await api('/auth/login', {
      metodo: 'POST',
      cuerpo: { correo, password, recordar: Boolean(recordar) },
      autenticado: false,
    });
    guardarSesion({ access_token: data.access_token }, Boolean(recordar));
    setMotivoSalida(null);

    const [{ data: perfil }, { data: orgs }] = await Promise.all([
      api('/auth/me'),
      api('/auth/me/organizaciones'),
    ]);
    setUsuario(perfil);
    setOrganizaciones(orgs);
    return { usuario: perfil, organizaciones: orgs, destino: destinoDe(perfil, orgs) };
  }, []);

  const registrar = useCallback(async (datos) => {
    await api('/auth/registro', { metodo: 'POST', cuerpo: datos, autenticado: false });
    return iniciarSesion({ correo: datos.correo, password: datos.password, recordar: true });
  }, [iniciarSesion]);

  const cerrarSesion = useCallback(async () => {
    try {
      await api('/sesiones/cerrar-web', { metodo: 'POST', autenticado: false, reintento: false });
    } catch {
      // La interfaz siempre se limpia, aun si el servidor no esta disponible.
    }
    limpiar();
  }, [limpiar]);

  const actualizarUsuario = useCallback((datos) => setUsuario(datos), []);

  const valor = useMemo(() => ({
    usuario,
    organizaciones,
    destino: destinoDe(usuario, organizaciones),
    verificando,
    motivoSalida,
    iniciarSesion,
    registrar,
    refrescar,
    cerrarSesion,
    actualizarUsuario,
  }), [usuario, organizaciones, verificando, motivoSalida, iniciarSesion, registrar, refrescar, cerrarSesion, actualizarUsuario]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return contexto;
}
