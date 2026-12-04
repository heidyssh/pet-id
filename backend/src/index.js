
import { app } from './app.js';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { env } from './config/config.js';
import {
  sequelize,
  verificarConexion,
} from './config/sequelize.js';
import { configurarRealtime } from './services/realtime.service.js';
import { autenticarSocket, conectarSocket } from './services/socket.service.js';

async function iniciarServidor() {
  try {
    await verificarConexion();

    const servidor = createServer(app);
    // Evita conexiones incompletas retenidas indefinidamente y mantiene las
    // conexiones HTTPS reutilizables detrás del proxy de Render.
    servidor.requestTimeout = 120_000;
    servidor.keepAliveTimeout = 65_000;
    servidor.headersTimeout = 66_000;
    servidor.maxHeadersCount = 100;

    const io = new Server(servidor, {
      cors: {
        origin: env.FRONTEND_ORIGIN.split(',').map((origen) => origen.trim()),
        methods: ['GET', 'POST'],
        credentials: true,
      },
    });
    io.use(autenticarSocket);
    io.on('connection', conectarSocket);
    configurarRealtime(io);

    await new Promise((resolve, reject) => {
      servidor.once('error', reject);
      servidor.listen(env.PORT, resolve);
    });

    console.log('================================');
    console.log('PetID - Backend iniciado');
    console.log(`Entorno: ${env.NODE_ENV}`);
    console.log(`URL: http://localhost:${env.PORT}`);
    console.log('================================');

    async function cerrarServidor() {
      servidor.close(async () => {
        await sequelize.close();
        process.exit(0);
      });
    }

    process.on('SIGINT', cerrarServidor);
    process.on('SIGTERM', cerrarServidor);

  } catch (error) {
    console.error('Error al iniciar PetID:', error.message);
    await sequelize.close();
    process.exit(1);
  }
}

iniciarServidor();
