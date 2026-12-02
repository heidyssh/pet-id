# PetID — contrato inicial del backend

Base local: `http://localhost:3000/api`

## Flujo de escaneo desde cámara

- `POST /avistamientos/escanear` — escaneo anónimo.
- `POST /avistamientos/escanear/registrado` — requiere autenticación.
- Formato `multipart/form-data`: archivo `foto`, `tipo_captura` con `cerca`,
  `lejos` o `desconocida`, y campo `datos` con JSON de fecha, ubicación y una
  descripción opcional.
- El backend crea el avistamiento, detecta y recorta el animal, genera DINOv2,
  combina evidencia visual y contextual, persiste hasta cinco coincidencias y
  notifica a los propietarios. Toda coincidencia requiere revisión humana.

## Alertas geográficas y dispositivos

- `PUT /notificaciones/ubicacion-alertas` guarda de forma privada una ubicación
  reciente y un radio de hasta 50 km.
- `DELETE /notificaciones/ubicacion-alertas` elimina la suscripción y ubicación.
- `POST /notificaciones/dispositivos` registra un token FCM y su plataforma.
- `DELETE /notificaciones/dispositivos` elimina el token enviado en el body.
- Cada usuario recibe como máximo una alerta por reporte de extravío. Las
  notificaciones se persisten, se emiten por Socket.IO y usan FCM si está activo.

Las respuestas exitosas usan `{ "success": true, "data": ... }`; los errores usan
`{ "success": false, "message": "..." }`. Las rutas privadas reciben
`Authorization: Bearer <access_token>`. Las fechas con hora son ISO 8601 y las
fechas clínicas son `YYYY-MM-DD`.

## Autenticación y sesiones

- `POST /auth/registro` - crea un ciudadano. Requiere `telefono` hondureño
  de 8 dígitos que empiece con 2, 3, 8 o 9. Admite el prefijo `+504`.
  Admite `organizacion: { nombre, tipo, telefono? }` para una veterinaria o refugio
  pendiente de revisión y `alertas_ubicacion: { ubicacion, radio_km? }`
  si se otorgó permiso para alertas por zona.
- `POST /auth/login` — devuelve `usuario`, `access_token`, `refresh_token`,
  `token_type` y `expires_in`.
- `POST /auth/google` - recibe `id_token` y abre una sesión PetID después
  de verificar el token. Requiere `GOOGLE_SIGN_IN_CLIENT_ID`.
- `GET /auth/me` — perfil y roles.
- `POST /auth/reenviar-verificacion`, `/auth/verificar-correo`,
  `/auth/recuperar-contrasena`, `/auth/restablecer-contrasena`.
- `POST /sesiones/renovar` — rota el refresh token.
- `GET /sesiones`, `POST /sesiones/cerrar`, `POST /sesiones/cerrar-todas`,
  `DELETE /sesiones/:idSesion`.

## Catálogos, mascotas y fotografías

- `GET /catalogos/especies`, `GET /catalogos/razas?id_especie=1`.
- `POST /mascotas`, `GET /mascotas/mias`, `GET|PATCH /mascotas/:idMascota`.
- `POST /mascotas/:idMascota/fotos` — `multipart/form-data`, archivo `foto`,
  campo opcional `es_principal=true`.

Los listados y detalles de mascotas, extravios y avistamientos incluyen sus
fotografias. Las URL bajo `/storage/imagenes/` pueden mostrarse desde el origen
web configurado sin exponer el directorio del servidor.

## Extravíos, avistamientos y mapas

- `GET|POST /extravios`, `GET /extravios/mios`,
  `GET /extravios/:idReporte`, `PATCH /extravios/:idReporte/resolver`.
- `GET|POST /avistamientos`, `POST /avistamientos/registrado`,
  `GET /avistamientos/mios`, `GET /avistamientos/:idAvistamiento`.
- `POST /avistamientos/anonimo-con-foto` — `multipart/form-data` con archivo
  `foto`, JSON del reporte en `datos` y `tipo_captura` opcional; crea ambos en
  una sola operación y no concede permisos posteriores sobre el identificador.
- `POST /avistamientos/:idAvistamiento/fotos` — privado para el autor;
  `multipart/form-data` con `foto` y `tipo_captura`.
- `GET /extravios/cercanos` y `GET /avistamientos/cercanos` — parámetros
  `latitud`, `longitud`, `radio_km`, `id_especie`, `pagina`, `limite`.
  Las coordenadas públicas se redondean a tres decimales.
- `GET /mapas/geocodificar?direccion=...` — búsqueda de direcciones restringida
  a Honduras mediante el backend.
- `GET /mapas/geocodificar-reversa?latitud=...&longitud=...` — convierte un
  punto seleccionado/GPS en una referencia legible.

- `GET /mapas/configuracion` - devuelve la configuracion publica para MapLibre
  y OpenFreeMap; nunca expone la clave de Geoapify.

## Coincidencias

- `POST /coincidencias/visuales/buscar` — autenticado, `multipart/form-data`
  con el archivo `foto`. Roboflow detecta el perro o gato, Sharp recorta la
  región y DINOv2 devuelve las cinco mascotas con extravío activo más similares.
  La similitud orienta la búsqueda y siempre requiere confirmación humana.
- `GET /coincidencias/reportes/:idReporte` — propietario del reporte.
- `PATCH /coincidencias/:idCoincidencia/revision` con
  `{ "estado_revision": "confirmada|descartada" }`.

La puntuación es compatibilidad de reglas descriptivas/geográficas, no una
probabilidad de identidad.

## Organizaciones e historial clínico

- `GET|POST /organizaciones`.
- `PATCH /organizaciones/:idOrganizacion`.
- `GET|PUT /organizaciones/:idOrganizacion/miembros`.
- `PATCH /organizaciones/:idOrganizacion/verificacion` — administrador. Al aprobar,
  los miembros reciben el rol de su organización y un correo de aviso.
- `GET /historial-clinico/mascotas/:idMascota` — propietario; devuelve una
  instantánea con `sincronizado_en` apta para caché offline.
- `POST /historial-clinico/organizaciones/:idOrganizacion/mascotas/:idMascota`.
- `PATCH /historial-clinico/organizaciones/:idOrganizacion/:idHistorial`.

## Adopciones

- `GET /adopciones/publicaciones` y
  `GET /adopciones/publicaciones/:idPublicacion`.
- `POST /adopciones/publicaciones` y
  `PATCH /adopciones/publicaciones/:idPublicacion/cerrar`.
- `POST|GET /adopciones/publicaciones/:idPublicacion/solicitudes`.
- `GET /adopciones/solicitudes/mias`.
- `PATCH /adopciones/solicitudes/:idSolicitud/revision` y `/cancelar`.

## Notificaciones y administración

- `GET /notificaciones`, `PATCH /notificaciones/:idNotificacion/leer`.
- Socket.IO: enviar el access token como `auth.token`; evento entrante
  `notificacion:nueva`. La API REST conserva el historial al reconectar.
- `GET /admin/resumen`, `GET /admin/usuarios` (filtros `q` y `rol`).
- `PATCH /admin/usuarios/:idUsuario/estado`.
- `PUT /admin/usuarios/:idUsuario/roles` (el admin no puede quitarse su propio rol).
- `GET /admin/organizaciones` - incluye pendientes y admite `tipo` y
  `verificada` como filtros; cada organización trae sus `miembros` (contacto).
- `POST /admin/organizaciones/:idOrganizacion/rechazo` - rechaza una solicitud
  pendiente (`motivo` opcional): borra la organización y sus membresías, avisa
  por correo y las cuentas quedan como ciudadanos.
- `GET /admin/extravios` y `GET /admin/avistamientos` - listados moderables.
- `PATCH /admin/avistamientos/:idAvistamiento/estado` - cambia entre
  `registrado`, `revisado` y `descartado`.

## Estados relevantes

- Mascota: `a_salvo`, `perdido`, `en_adopcion`.
- Extravío: `activo`, `resuelto`, `cancelado`.
- Avistamiento: `registrado`, `revisado`, `descartado`.
- Coincidencia: `pendiente`, `confirmada`, `descartada`.
- Publicación: `disponible`, `cerrada`, `cancelada`.
- Solicitud: `pendiente`, `aprobada`, `rechazada`, `cancelada`.

## Panel web de aliados

- `GET /panel/dashboard?dias=7|30|90|365` - administración, personal veterinario
  y de refugio. Devuelve `indicadores` (reportes activos y nuevos, reencuentros,
  tasa de reencuentro, mascotas, avistamientos, solicitudes de adopción),
  `mapa` (puntos de extravíos y avistamientos redondeados a tres decimales),
  `zonas` (barrios con más extravíos) y `recientes` (últimos 8 reportes).
- Socket.IO: las cuentas del panel entran a la sala `panel` y reciben
  `panel:actualizado` con `{ recurso }` cuando se crea o cambia un extravío,
  avistamiento, mascota o adopción. El panel vuelve a pedir los datos por REST.
- `GET /panel/mascotas?q=` - busca fichas por nombre, código `PET-0001`, o
  nombre, DNI, teléfono o correo del dueño (máximo 30 resultados).
- `GET /panel/mascotas/:idMascota` - expediente completo: datos de la mascota,
  contacto del dueño y todos los registros clínicos (certificados o propios).
- `GET /panel/organizaciones/mias` - organizaciones verificadas con las que el
  usuario puede certificar registros en `/historial-clinico/organizaciones/...`.
- `PATCH /panel/mascotas/:idMascota` - solo personal de una organización
  verificada (la administración solo consulta) corrige raza, sexo, fecha de nacimiento, color,
  tamaño y señas particulares. Nombre, especie y estado son del dueño.
- `GET /panel/adopciones` - publicaciones (con foto, salud y conteo de
  solicitudes) y solicitudes pendientes. El personal ve las de sus
  organizaciones verificadas; la administración las ve todas en modo consulta.
- Al aprobar una solicitud, la mascota pasa al adoptante (`id_dueno`) con
  estado `a_salvo`, así aparece en su app.
- `GET /panel/reportes?tipo=extravios|avistamientos&estado=&periodo=7|30|90|365|todo&q=`
  - resumen por estado y listado con foto, zona, coordenadas redondeadas,
  coincidencias visuales y (en extravíos) contacto del dueño. La moderación de
  avistamientos sigue en `PATCH /admin/avistamientos/:id/estado` (solo admin).

## Perfil

- `PATCH /auth/me` (nombre, apellido, teléfono), `PUT|DELETE /auth/me/foto`.
- `PUT /auth/me/contrasena` con `password_actual` y `password_nueva`: valida la
  actual, guarda la nueva y cierra las demás sesiones (la actual sigue abierta).
- `GET /auth/me/organizaciones` - organizaciones de la cuenta con `verificada`;
  la web lo usa para mostrar "solicitud en revisión" a quien registró una
  veterinaria o refugio que aún no se verifica.
