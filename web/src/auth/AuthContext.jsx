import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { alExpirarSesion, api, borrarSesion, guardarSesion, leerSesion } from '../lib/api.js';

// Todas las cuentas inician sesión aquí. Al panel entran la administración y el
// personal de organizaciones verificadas; los ciudadanos siguen en la app móvil.
export const ROLES_PANEL = ['administrador', 'personal_veterinario', 'personal_refugio'];

export const NOMBRES_ROL = {
  administrador: 'Administración PetID',
  personal_veterinario: 'Veterinaria aliada',
  personal_refugio: 'Refugio aliado',
};

export function rolPrincipal(roles = []) {
  return ROLES_PANEL.find((rol) => roles.includes(rol)) ?? null;
}

// Adónde debe ir cada cuenta después de iniciar sesión.
export function destinoDe(usuario, organizaciones = []) {
  if (!usuario) return '/login';
  if (rolPrincipal(usuario.roles)) return '/';
  if (organizaciones.some((o) => !o.verificada)) return '/en-revision';
  return '/mi-cuenta';
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => leerSesion()?.usuario ?? null);
  const [organizaciones, setOrganizaciones] = useState(() => leerSesion()?.organizaciones ?? []);
  const [verificando, setVerificando] = useState(() => Boolean(leerSesion()));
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

  // Perfil, roles y organizaciones vigentes según el backend.
  const refrescar = useCallback(async () => {
    const [{ data: perfil }, { data: orgs }] = await Promise.all([api('/auth/me'), api('/auth/me/organizaciones')]);
    const sesion = leerSesion();
    if (sesion) guardarSesion({ ...sesion, usuario: perfil, organizaciones: orgs }, sesion.recordar);
    setUsuario(perfil);
    setOrganizaciones(orgs);
    return { usuario: perfil, organizaciones: orgs };
  }, []);

  // Al abrir la web se confirma con el backend que la sesión y los roles siguen vigentes.
  useEffect(() => {
    if (!leerSesion()) return;
    let cancelado = false;
    refrescar()
      .catch((error) => {
        if (!cancelado && error.estado === 401) limpiar('Tu sesión expiró. Vuelve a iniciar sesión.');
      })
      .finally(() => !cancelado && setVerificando(false));
    return () => {
      cancelado = true;
    };
  }, [limpiar, refrescar]);

  const iniciarSesion = useCallback(async ({ correo, password, recordar }) => {
    const { data } = await api('/auth/login', {
      metodo: 'POST',
      cuerpo: { correo, password },
      autenticado: false,
    });

    guardarSesion(
      {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        usuario: data.usuario,
      },
      recordar
    );
    setMotivoSalida(null);
    let orgs = [];
    try {
      orgs = (await api('/auth/me/organizaciones')).data;
    } catch {
      // Sin este dato la cuenta va a su espacio por rol.
    }
    const sesion = leerSesion();
    if (sesion) guardarSesion({ ...sesion, organizaciones: orgs }, sesion.recordar);
    setOrganizaciones(orgs);
    setUsuario(data.usuario);
    return { usuario: data.usuario, organizaciones: orgs, destino: destinoDe(data.usuario, orgs) };
  }, []);

  // Crea la cuenta (ciudadano, o con su organización pendiente) y abre sesión.
  const registrar = useCallback(
    async (datos) => {
      await api('/auth/registro', { metodo: 'POST', cuerpo: datos, autenticado: false });
      return iniciarSesion({ correo: datos.correo, password: datos.password, recordar: true });
    },
    [iniciarSesion]
  );

  const cerrarSesion = useCallback(async () => {
    try {
      await api('/sesiones/cerrar', { metodo: 'POST', reintento: false });
    } catch {
      // Aunque el servidor no responda, la sesión local se elimina.
    }
    limpiar();
  }, [limpiar]);

  // Refleja en la sesión guardada y en toda la interfaz los cambios del perfil.
  const actualizarUsuario = useCallback((datos) => {
    const sesion = leerSesion();
    if (sesion) guardarSesion({ ...sesion, usuario: datos }, sesion.recordar);
    setUsuario(datos);
  }, []);

  const valor = useMemo(
    () => ({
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
    }),
    [usuario, organizaciones, verificando, motivoSalida, iniciarSesion, registrar, refrescar, cerrarSesion, actualizarUsuario]
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return contexto;
}
