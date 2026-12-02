import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { rolPrincipal, useAuth } from './auth/AuthContext.jsx';
import { Huella } from './components/Iconos.jsx';
import PanelLayout from './layout/PanelLayout.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Expedientes from './pages/Expedientes.jsx';
import Adopciones from './pages/Adopciones.jsx';
import Reportes from './pages/Reportes.jsx';
import Perfil from './pages/Perfil.jsx';
import Administracion from './pages/Administracion.jsx';
import RestablecerContrasena from './pages/RestablecerContrasena.jsx';
import Registro from './pages/Registro.jsx';
import { CuentaCiudadano, SolicitudEnRevision } from './pages/EntradaCuenta.jsx';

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

// Solo la administración (equipo de TI) entra; el resto vuelve al inicio del panel.
function SoloAdmin({ children }) {
  const { usuario } = useAuth();
  if (!usuario?.roles?.includes('administrador')) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/restablecer-contrasena" element={<RestablecerContrasena />} />
      <Route path="/registro" element={<Registro />} />
      <Route path="/registro/:tipo" element={<Registro />} />
      <Route path="/mi-cuenta" element={<RutaProtegida><CuentaCiudadano /></RutaProtegida>} />
      <Route path="/en-revision" element={<RutaProtegida><SolicitudEnRevision /></RutaProtegida>} />
      <Route
        element={
          <RutaProtegida panel>
            <PanelLayout />
          </RutaProtegida>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="expedientes" element={<Expedientes />} />
        <Route path="adopciones" element={<Adopciones />} />
        <Route path="reportes" element={<Reportes />} />
        <Route path="perfil" element={<Perfil />} />
        <Route path="administracion" element={<SoloAdmin><Administracion /></SoloAdmin>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
