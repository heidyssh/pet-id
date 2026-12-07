# PetID móvil

Aplicación de Flutter para los usuarios de PetID. El panel de administración se
desarrolla aparte en `web/`.

Para trabajar con la API local, abre dos terminales. En la primera, inicia el
backend con PostgreSQL activo y las migraciones aplicadas.

```powershell
cd backend
pnpm dev
```

En la segunda, con un emulador o teléfono Android conectado:

```powershell
cd mobile
flutter pub get
flutter run --dart-define=PETID_API_URL=http://127.0.0.1:3000/api
```

En modo debug, `http://127.0.0.1:3000/api` puede llegar al backend local
mediante `adb reverse`. El script `run-phone.ps1` configura ese puente. También
puedes hacerlo manualmente con el ID mostrado por `flutter devices`:

```powershell
$petidDevice = 'ID_DEL_ANDROID'
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" -s $petidDevice reverse tcp:3000 tcp:3000
flutter run -d $petidDevice --dart-define=PETID_API_URL=http://127.0.0.1:3000/api
```

Para compilar en modo release, configura `PETID_API_URL` con una URL HTTPS.
Para probar directamente contra el backend desplegado no hace falta iniciar la
API local:

```powershell
flutter run --dart-define=PETID_API_URL=https://pet-id-kbzf.onrender.com/api
```

### Generar el APK sin ocupar espacio local

El workflow **Generar APK Android** compila la aplicación en GitHub y permite
descargar solamente el APK. No requiere instalar Gradle ni generar la carpeta
`build/` en la computadora.

1. Sube los cambios a GitHub y abre **Actions > Generar APK Android > Run
   workflow**.
2. En `api_url`, escribe `https://pet-id-kbzf.onrender.com/api`.
3. Cuando termine, abre la ejecución, descarga el artefacto
   `PetID-Android-N`, descomprímelo e instala `app-debug.apk` en el teléfono.

El APK generado usa Render y funciona sin que la computadora mantenga el
backend encendido. La primera petición puede tardar mientras el servicio
gratuito despierta.

### Acceso y registro

Desde `backend/`, ejecuta `pnpm install` y `pnpm db:migrate` antes de iniciar
la API. El registro de veterinaria o refugio se realiza desde la web, exige la
ubicación de la organización y queda pendiente de revisión administrativa. La
app pide permiso de ubicación únicamente cuando el ciudadano usa funciones de
mapa o configura alertas por zona.

Para verificar una cuenta o restablecer la contraseña, copia el enlace del
correo y pégalo en el formulario correspondiente de PetID. Con
`DEV_EMAIL_MODE=log` y sin SMTP, el enlace de prueba aparece en la terminal
del backend. Para entregarlo a un correo real, configura SMTP.

La bienvenida abre el registro, el inicio de sesión y el formulario público de
avistamiento. Durante esta etapa de desarrollo, las cuentas pueden iniciar
sesión sin verificación por correo.
Los reportes con foto se envían al endpoint de escaneo y los reportes sin foto
se envían al endpoint de avistamientos. Ambos admiten una referencia escrita
del lugar. La sesión se guarda en almacenamiento seguro del dispositivo.
