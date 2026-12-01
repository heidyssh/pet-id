import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { alExpirarSesion, api, API_URL, borrarSesion, ErrorApi, guardarSesion, leerSesion } from '../lib/api.js';

// Solo el personal aliado y la administración entran al panel web.
// Los ciudadanos usan la app móvil.
export const ROLES_PANEL = ['administrador', 'personal_veterinario', 'personal_refugio'];

export const NOMBRES_ROL = {
  administrador: 'Administración PetID',
  personal_veterinario: 'Veterinaria aliada',
  personal_refugio: 'Refugio aliado',
};

export function rolPrincipal(roles = []) {
  return ROLES_PANEL.find((rol) => roles.includes(rol)) ?? null;
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => leerSesion()?.usuario ?? null);
  const [verificando, setVerificando] = useState(() => Boolean(leerSesion()));
  const [motivoSalida, setMotivoSalida] = useState(null);

  const limpiar = useCallback((motivo = null) => {
    borrarSesion();
    setUsuario(null);
    setMotivoSalida(motivo);
  }, []);

  useEffect(() => {
    alExpirarSesion(() => limpiar('Tu sesión expiró. Vuelve a iniciar sesión.'));
  }, [limpiar]);

  // Al abrir el panel se confirma con el backend que la sesión y los roles siguen vigentes.
  useEffect(() => {
    if (!leerSesion()) return;
    let cancelado = false;
    api('/auth/me')
      .then(({ data }) => {
        if (cancelado) return;
        if (!rolPrincipal(data.roles)) {
          limpiar('Tu cuenta ya no tiene acceso al panel de aliados.');
          return;
        }
        const sesion = leerSesion();
        if (sesion) guardarSesion({ ...sesion, usuario: data }, sesion.recordar);
        setUsuario(data);
      })
      .catch((error) => {
        if (!cancelado && error.estado === 401) limpiar('Tu sesión expiró. Vuelve a iniciar sesión.');
      })
      .finally(() => !cancelado && setVerificando(false));
    return () => {
      cancelado = true;
    };
  }, [limpiar]);

  const iniciarSesion = useCallback(async ({ correo, password, recordar }) => {
    const { data } = await api('/auth/login', {
      metodo: 'POST',
      cuerpo: { correo, password },
      autenticado: false,
    });

    if (!rolPrincipal(data.usuario.roles)) {
      // La cuenta existe pero no es aliada: se cierra la sesión recién creada.
      await fetch(`${API_URL}/sesiones/cerrar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.access_token}` },
      }).catch(() => {});
      throw new ErrorApi(
        'Esta cuenta es de ciudadano. El panel web es solo para veterinarias, refugios y administración; usa la app móvil de PetID.',
        403
      );
    }

    guardarSesion(
      {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        usuario: data.usuario,
      },
      recordar
    );
    setMotivoSalida(null);
    setUsuario(data.usuario);
    return data.usuario;
  }, []);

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
    () => ({ usuario, verificando, motivoSalida, iniciarSesion, cerrarSesion, actualizarUsuario }),
    [usuario, verificando, motivoSalida, iniciarSesion, cerrarSesion, actualizarUsuario]
  );

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const contexto = useContext(AuthContext);
  if (!contexto) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return contexto;
}
