
import express from 'express';
import path from 'node:path';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import sesionRoutes from './routes/sesion.routes.js';
import catalogoRoutes from './routes/catalogo.routes.js';
import mascotaRoutes from './routes/mascota.routes.js';
import { env } from './config/config.js';
import extravioRoutes from './routes/extravio.routes.js';
import avistamientoRoutes from './routes/avistamiento.routes.js';
import coincidenciaRoutes from './routes/coincidencia.routes.js';
import organizacionRoutes from './routes/organizacion.routes.js';
import historialRoutes from './routes/historial.routes.js';
import adopcionRoutes from './routes/adopcion.routes.js';
import notificacionRoutes from './routes/notificacion.routes.js';
import adminRoutes from './routes/admin.routes.js';
import mapaRoutes from './routes/mapa.routes.js';
import panelRoutes from './routes/panel.routes.js';
import { avisoPanel } from './middlewares/avisoPanel.middleware.js';

import authRoutes from './routes/auth.routes.js';

import {
  notFoundMiddleware,
} from './middlewares/notFound.middleware.js';

import {
  errorMiddleware,
} from './middlewares/error.middleware.js';
import { AppError } from './utils/AppError.js';

// ==========================================
// INICIALIZACIÓN DE EXPRESS
// ==========================================

export const app = express();

if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

// ==========================================
// SEGURIDAD HTTP
// ==========================================

// Protección de cabeceras HTTP
app.disable('x-powered-by');
app.use(helmet());

// ==========================================
// CORS
// ==========================================

// Permitir únicamente el frontend autorizado
const origenesPermitidos = new Set(
  env.FRONTEND_ORIGIN.split(',').map((origen) => origen.trim().replace(/\/$/, '')).filter(Boolean)
);

app.use(cors({
  origin(origen, callback) {
    if (!origen || origenesPermitidos.has(origen.replace(/\/$/, ''))) {
      return callback(null, true);
    }
    return callback(new AppError('Origen no autorizado', 403));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-PetID-Client'],
  credentials: true,
}));

// ==========================================
// LÍMITES DE SOLICITUDES
// ==========================================

app.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) =>
    req.path === '/api/health' ||
    env.NODE_ENV === 'test',
}));

// ==========================================
// PROCESAMIENTO DE DATOS
// ==========================================

// Limitar el tamaño de las solicitudes JSON
app.use(express.json({
  limit: '16kb',
}));

app.use(
  '/storage/imagenes',
  express.static(path.resolve(process.cwd(), 'storage', 'imagenes'), {
    fallthrough: false,
    index: false,
    maxAge: env.NODE_ENV === 'production' ? '1d' : 0,
    setHeaders(res) {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  })
);

// ==========================================
// HEALTH CHECK
// ==========================================

app.get('/api/health', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).json({
    success: true,
    message: 'API PetID funcionando correctamente',
  });
});

// ==========================================
// RUTAS DE LA API
// ==========================================


// Avisos en vivo al panel web cuando cambian datos del dashboard
app.use(avisoPanel);

// Autenticación
app.use('/api/auth', authRoutes);

// Gestión de sesiones
app.use('/api/sesiones', sesionRoutes);

// Catálogos
app.use('/api/catalogos', catalogoRoutes);

// Mascotas
app.use('/api/mascotas', mascotaRoutes);

//Extravios
app.use('/api/extravios', extravioRoutes);

//Avistamientos
app.use('/api/avistamientos', avistamientoRoutes);
app.use('/api/coincidencias', coincidenciaRoutes);
app.use('/api/organizaciones', organizacionRoutes);
app.use('/api/historial-clinico', historialRoutes);
app.use('/api/adopciones', adopcionRoutes);
app.use('/api/notificaciones', notificacionRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/mapas', mapaRoutes);
app.use('/api/panel', panelRoutes);


// ==========================================
// RUTA NO ENCONTRADA
// ==========================================

app.use(notFoundMiddleware);

// ==========================================
// MANEJO GLOBAL DE ERRORES
// ==========================================

app.use(errorMiddleware);
