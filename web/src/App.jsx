import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext.jsx';
import { Huella } from './components/Iconos.jsx';
import PanelLayout from './layout/PanelLayout.jsx';
import Login from './pages/Login.jsx';
import EnConstruccion from './pages/EnConstruccion.jsx';
import RestablecerContrasena from './pages/RestablecerContrasena.jsx';

function Cargando() {
  return (
    <div className="grid min-h-screen place-items-center" role="status" aria-label="Cargando">
      <Huella className="size-14 text-naranja animate-respirar" />
    </div>
  );
}

function RutaProtegida({ children }) {
  const { usuario, verificando } = useAuth();
  const ubicacion = useLocation();
  if (verificando) return <Cargando />;
  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/restablecer-contrasena" element={<RestablecerContrasena />} />
      <Route
        element={
          <RutaProtegida>
            <PanelLayout />
          </RutaProtegida>
        }
      >
        <Route
          index
          element={
            <EnConstruccion
              titulo="Dashboard"
              descripcion="Aquí verás los reportes activos, reencuentros, mascotas registradas y el mapa de calor de extravíos con datos reales de PetID."
            />
          }
        />
        <Route
          path="expedientes"
          element={
            <EnConstruccion
              titulo="Expedientes clínicos"
              descripcion="Busca mascotas por código o DNI del dueño y certifica vacunas, desparasitaciones y consultas."
            />
          }
        />
        <Route
          path="adopciones"
          element={
            <EnConstruccion
              titulo="Adopciones"
              descripcion="Publica animales rescatados y revisa las solicitudes de adopción de los ciudadanos."
            />
          }
        />
        <Route
          path="reportes"
          element={
            <EnConstruccion
              titulo="Reportes de extravío"
              descripcion="Consulta y modera los reportes de extravío y avistamientos de La Ceiba."
            />
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
