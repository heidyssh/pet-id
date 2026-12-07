# PetID

PetID es una plataforma web y móvil para registrar mascotas, reportar extravíos y avistamientos, encontrar posibles coincidencias visuales, gestionar expedientes veterinarios y publicar animales en adopción.

La web y la app móvil consumen la misma API y comparten usuarios, mascotas, organizaciones y notificaciones.

## Componentes

| Componente | Uso principal | Tecnología |
|---|---|---|
| `backend/` | API, autenticación, permisos, tiempo real y persistencia | Node.js, Express, Sequelize, PostgreSQL/PostGIS y Socket.IO |
| `web/` | Panel para administración, veterinarias y refugios | React, Vite, Tailwind CSS y MapLibre |
| `mobile/` | Aplicación para ciudadanos | Flutter, MapLibre y almacenamiento seguro |

## Perfiles y alcance

- **Ciudadano:** registra sus mascotas, reporta extravíos y avistamientos, recibe alertas, autoriza acceso veterinario y solicita adopciones desde la app.
- **Veterinaria:** solicita acceso a una mascota mediante su código privado y administra el expediente únicamente después de la autorización del propietario.
- **Refugio:** publica animales rescatados, actualiza su información y revisa solicitudes de adopción.
- **Administrador:** verifica organizaciones, modera información y gestiona usuarios y roles.

Las veterinarias y los refugios solicitan acceso desde la web. El panel se habilita cuando una cuenta administradora verifica la organización. Un rol no reemplaza las comprobaciones de membresía, organización o propiedad realizadas por el backend.

## Requisitos

- Node.js 22 LTS o superior.
- pnpm 12 (el repositorio declara la versión esperada).
- PostgreSQL con la extensión PostGIS.
- Flutter 3.32.2 o una versión estable compatible.
- Android SDK para ejecutar o compilar la app Android.

## Configuración local

### Backend

```bash
cd backend
pnpm install
```

Copia `backend/.env.example` como `backend/.env` y completa, como mínimo:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://usuario:contrasena@localhost:5432/petid
JWT_SECRET=UNA_CLAVE_ALEATORIA_DE_32_CARACTERES_O_MAS
FRONTEND_ORIGIN=http://localhost:5173
IMAGE_STORAGE_PROVIDER=local
```

Prepara la base de datos y levanta la API:

```bash
pnpm db:migrate
pnpm db:seed
pnpm dev
```

La comprobación de disponibilidad queda en `http://localhost:3000/api/health`.

### Web

```bash
cd web
pnpm install
pnpm dev
```

La URL se abre normalmente en `http://localhost:5173`. Para usar otra API, crea `web/.env`:

```env
VITE_API_URL=http://localhost:3000/api
```

Para conectar la web local con el backend desplegado:

```env
VITE_API_URL=https://pet-id-kbzf.onrender.com/api
```

El origen de la web también debe estar incluido en `FRONTEND_ORIGIN` del backend.

### Aplicación móvil

```bash
cd mobile
flutter pub get
flutter run --dart-define=PETID_API_URL=http://127.0.0.1:3000/api
```

En un Android físico conectado a la computadora puede utilizarse `mobile/run-phone.ps1`, que configura `adb reverse`. Para probar contra Render no es necesario iniciar el backend local:

```bash
flutter run --dart-define=PETID_API_URL=https://pet-id-kbzf.onrender.com/api
```

Las compilaciones que no sean de depuración exigen una URL HTTPS válida.

## Despliegue en Render

Configuración del servicio web:

- **Root Directory:** `backend`
- **Build Command:** `pnpm install --frozen-lockfile`
- **Start Command:** `pnpm db:migrate && pnpm start`
- **Health Check Path:** `/api/health`

Las variables de `backend/.env.example` deben configurarse en **Environment**. No se debe copiar el archivo `.env` al repositorio ni escribir secretos en comandos, commits o logs.

Para generar datos de demostración en Render, consulta [backend/SEED_DEMO.md](backend/SEED_DEMO.md). Las cuentas demo y su contraseña deben retirarse antes de utilizar el entorno con usuarios reales.

## Generar un APK desde GitHub

1. Sube los cambios a la rama que deseas compilar.
2. Abre **GitHub → Actions → Generar APK Android**.
3. Selecciona **Run workflow**.
4. En `api_url`, utiliza:

   ```text
   https://pet-id-kbzf.onrender.com/api
   ```

5. Descarga el artefacto `PetID-Android-N` y extrae `app-debug.apk`.

El workflow ejecuta `flutter analyze` y todas las pruebas móviles antes de generar el APK.

## Comandos de verificación

### Backend

Las pruebas integrales requieren una base PostgreSQL/PostGIS local configurada. El entorno de pruebas fuerza almacenamiento local y no contacta Cloudinary ni proveedores visuales externos.

```bash
cd backend
pnpm test:models
pnpm test:organization
pnpm test:clients
pnpm test:patients
pnpm test:integration
pnpm test:vision
pnpm test:embedding
pnpm audit --prod
```

La prueba visual de extremo a extremo es opcional porque depende del proveedor configurado:

```bash
pnpm test:visual:e2e
```

### Web

```bash
cd web
pnpm build
pnpm audit --prod
```

### Móvil

```bash
cd mobile
flutter analyze
flutter test --no-pub
```

## Controles de seguridad

- Access tokens JWT de corta duración con emisor, audiencia y algoritmo verificados.
- Refresh tokens aleatorios, rotados en cada uso, almacenados como hash y revocados al detectar reutilización.
- La web conserva el access token en memoria y recibe el refresh token mediante cookie `HttpOnly`, `Secure` y restringida a las rutas de sesión.
- La app guarda las credenciales de sesión con `flutter_secure_storage` y rechaza HTTP fuera de modo debug.
- CORS usa una lista explícita de orígenes; las operaciones web con cookie validan también el origen.
- Helmet, límites globales y específicos por ruta, cuerpo JSON limitado y validación estricta con Zod.
- Autorización en el backend por propiedad, rol, membresía activa, tipo de organización y estado de verificación.
- Imágenes limitadas a JPG, PNG o WebP y a 5 MB antes de procesarlas.
- Android desactiva copias de seguridad de la aplicación.

Los archivos `.env`, certificados, llaves, almacenes locales y configuraciones del dispositivo están excluidos por `.gitignore`. Si una clave se expone fuera del repositorio, debe rotarse de inmediato aunque posteriormente se elimine del archivo local.

## Documentación adicional

- [API del backend](docs/API_BACKEND.md)
- [Integraciones externas](docs/INTEGRACIONES.md)
- [Datos demo](backend/SEED_DEMO.md)
- [Notas de la aplicación móvil](mobile/README.md)

## Estado actual

- Backend, web y móvil integrados sobre la misma API.
- Autenticación con sesiones renovables y cierre remoto.
- Flujos de mascotas, extravíos, avistamientos, coincidencias y alertas.
- Consentimiento del propietario para expedientes veterinarios.
- Publicaciones y solicitudes de adopción.
- Panel por rol con mapas vectoriales y actualizaciones en tiempo real.
- Pruebas de modelos, sesiones, organizaciones, pacientes, integración y flujos móviles.

---

Proyecto académico de Ingeniería en Informática, CEUTEC La Ceiba.
