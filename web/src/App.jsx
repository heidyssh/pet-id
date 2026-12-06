import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { rolPrincipal, useAuth } from './auth/AuthContext.jsx';
import { Huella } from './components/Iconos.jsx';

const PanelLayout = lazy(() => import('./layout/PanelLayout.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Expedientes = lazy(() => import('./pages/Expedientes.jsx'));
const Controles = lazy(() => import('./pages/Controles.jsx'));
const Adopciones = lazy(() => import('./pages/Adopciones.jsx'));
const Reportes = lazy(() => import('./pages/Reportes.jsx'));
const Perfil = lazy(() => import('./pages/Perfil.jsx'));
const Administracion = lazy(() => import('./pages/Administracion.jsx'));
const RestablecerContrasena = lazy(() => import('./pages/RestablecerContrasena.jsx'));
const Registro = lazy(() => import('./pages/Registro.jsx'));
const EntradaCuenta = lazy(() => import('./pages/EntradaCuenta.jsx'));

function Cargando() {
  return (
    <div className="grid min-h-screen place-items-center" role="status" aria-label="Cargando">
      <Huella className="size-14 text-naranja animate-respirar" />
    </div>
  );
}

// Requiere sesión; con `panel` además exige un rol de panel (los demás van a su espacio).
function RutaProtegida({ children, panel = false }) {
  const { usuario, destino, verificando } = useAuth();
  const ubicacion = useLocation();
  if (verificando) return <Cargando />;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  if (panel && !rolPrincipal(usuario.roles)) return <Navigate to={destino} replace />;
  return children;
}

// Evita que una URL escrita a mano abra módulos ajenos al rol de la cuenta.
function SoloRoles({ permitidos, children }) {
  const { usuario } = useAuth();
  if (!permitidos.some((rol) => usuario?.roles?.includes(rol))) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Suspense fallback={<Cargando />}>
      <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/restablecer-contrasena" element={<RestablecerContrasena />} />
      <Route path="/registro" element={<Registro />} />
      <Route path="/registro/:tipo" element={<Registro />} />
      <Route path="/mi-cuenta" element={<RutaProtegida><EntradaCuenta vista="ciudadano" /></RutaProtegida>} />
      <Route path="/en-revision" element={<RutaProtegida><EntradaCuenta vista="revision" /></RutaProtegida>} />
      <Route
        element={
          <RutaProtegida panel>
            <PanelLayout />
          </RutaProtegida>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="expedientes" element={<SoloRoles permitidos={['administrador', 'personal_veterinario']}><Expedientes /></SoloRoles>} />
        <Route path="controles" element={<SoloRoles permitidos={['administrador', 'personal_veterinario']}><Controles /></SoloRoles>} />
        <Route path="adopciones" element={<SoloRoles permitidos={['administrador', 'personal_refugio']}><Adopciones /></SoloRoles>} />
        <Route path="reportes" element={<Reportes />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="administracion" element={<SoloRoles permitidos={['administrador']}><Administracion /></SoloRoles>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
