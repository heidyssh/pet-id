import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/sequelize.js';
import { Mascota } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { validarEspecieRaza } from './mascota.service.js';

export const PERIODOS_DASHBOARD = Object.freeze([7, 30, 90, 365]);

const consultar = (sql, replacements = {}) =>
  sequelize.query(sql, { replacements, type: QueryTypes.SELECT });

// La primera parte de la referencia que guarda la app (separada por " · ")
// es el barrio o colonia elegido en el mapa.
const ZONA_SQL = `NULLIF(TRIM(SPLIT_PART(COALESCE(referencia_lugar, ''), ' · ', 1)), '')`;

async function indicadores(desde) {
  const [extravios] = await consultar(
    `SELECT
       COUNT(*) FILTER (WHERE estado = 'activo')::int AS activos,
       COUNT(*) FILTER (WHERE fecha_reporte >= :desde)::int AS nuevos,
       COUNT(*) FILTER (WHERE estado = 'resuelto' AND fecha_resolucion >= :desde)::int AS reencuentros,
       COUNT(*) FILTER (WHERE fecha_reporte >= :desde AND estado <> 'cancelado')::int AS casos_periodo,
       COUNT(*) FILTER (WHERE fecha_reporte >= :desde AND estado = 'resuelto')::int AS resueltos_periodo
     FROM reportes_extravio`,
    { desde }
  );
  const [mascotas] = await consultar(
    `SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE fecha_registro >= :desde)::int AS nuevas
     FROM mascotas`,
    { desde }
  );
  const [solicitudes] = await consultar(
    `SELECT COUNT(*) FILTER (WHERE fecha_solicitud >= :desde)::int AS periodo,
            COUNT(*) FILTER (WHERE estado = 'pendiente')::int AS pendientes
     FROM solicitudes_adopcion`,
    { desde }
  );
  const [avistamientos] = await consultar(
    `SELECT COUNT(*) FILTER (WHERE fecha_registro >= :desde)::int AS periodo
     FROM avistamientos`,
    { desde }
  );

  return {
    reportes_activos: extravios.activos,
    reportes_nuevos: extravios.nuevos,
    reencuentros: extravios.reencuentros,
    // Porcentaje de los casos abiertos en el periodo que ya terminaron en reencuentro.
    tasa_reencuentro: extravios.casos_periodo
      ? Math.round((extravios.resueltos_periodo / extravios.casos_periodo) * 100)
      : null,
    mascotas_registradas: mascotas.total,
    mascotas_nuevas: mascotas.nuevas,
    solicitudes_adopcion: solicitudes.periodo,
    solicitudes_pendientes: solicitudes.pendientes,
    avistamientos: avistamientos.periodo,
  };
}

// Coordenadas redondeadas a 3 decimales (~100 m), igual que los listados públicos.
async function puntosMapa(desde) {
  return consultar(
    `SELECT 'extravio' AS tipo, estado,
            ROUND(ST_Y(ubicacion::geometry)::numeric, 3)::float AS latitud,
            ROUND(ST_X(ubicacion::geometry)::numeric, 3)::float AS longitud
     FROM reportes_extravio
     WHERE ubicacion IS NOT NULL AND fecha_reporte >= :desde AND estado <> 'cancelado'
     UNION ALL
     SELECT 'avistamiento', estado,
            ROUND(ST_Y(ubicacion::geometry)::numeric, 3)::float,
            ROUND(ST_X(ubicacion::geometry)::numeric, 3)::float
     FROM avistamientos
     WHERE ubicacion IS NOT NULL AND fecha_registro >= :desde AND estado <> 'descartado'`,
    { desde }
  );
}

async function zonas(desde) {
  return consultar(
    `SELECT zona, COUNT(*)::int AS extravios
     FROM (SELECT ${ZONA_SQL} AS zona FROM reportes_extravio
           WHERE fecha_reporte >= :desde AND estado <> 'cancelado') r
     WHERE zona IS NOT NULL
     GROUP BY zona
     ORDER BY extravios DESC, zona
     LIMIT 5`,
    { desde }
  );
}

async function recientes() {
  return consultar(
    `(SELECT 'extravio' AS tipo, r.id_reporte AS id, r.estado,
             COALESCE(r.fecha_resolucion, r.fecha_reporte) AS fecha,
             m.nombre AS mascota, ra.nombre AS raza, e.nombre AS especie,
             NULL AS color, ${ZONA_SQL.replace('referencia_lugar', 'r.referencia_lugar')} AS zona
      FROM reportes_extravio r
      JOIN mascotas m ON m.id_mascota = r.id_mascota
      LEFT JOIN razas ra ON ra.id_raza = m.id_raza
      LEFT JOIN especies e ON e.id_especie = m.id_especie
      ORDER BY COALESCE(r.fecha_resolucion, r.fecha_reporte) DESC
      LIMIT 8)
     UNION ALL
     (SELECT 'avistamiento', a.id_avistamiento, a.estado, a.fecha_registro,
             NULL, NULL, e.nombre, a.color_principal,
             ${ZONA_SQL.replace('referencia_lugar', 'a.referencia_lugar')}
      FROM avistamientos a
      LEFT JOIN especies e ON e.id_especie = a.id_especie
      ORDER BY a.fecha_registro DESC
      LIMIT 8)
     ORDER BY fecha DESC
     LIMIT 8`
  );
}

export async function dashboard({ dias }) {
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  const [kpis, mapa, topZonas, ultimos] = await Promise.all([
    indicadores(desde),
    puntosMapa(desde),
    zonas(desde),
    recientes(),
  ]);
  return {
    periodo: { dias, desde: desde.toISOString(), generado_en: new Date().toISOString() },
    indicadores: kpis,
    mapa: mapa.filter((p) => Number.isFinite(p.latitud) && Number.isFinite(p.longitud)),
    zonas: topZonas,
    recientes: ultimos,
  };
}

// ==========================================
// EXPEDIENTES CLÍNICOS
// ==========================================

// Código visible de la ficha: PET-0001 corresponde a id_mascota = 1.
export const codigoMascota = (id) => `PET-${String(id).padStart(4, '0')}`;

const FOTO_PRINCIPAL_SQL = `(
  SELECT COALESCE(f.url_recorte, f.url_original) FROM fotos_mascotas f
  WHERE f.id_mascota = m.id_mascota
  ORDER BY f.es_principal DESC, f.id_foto ASC LIMIT 1
)`;

export async function buscarMascotas({ q = '', limite = 30, usuario }) {
  const texto = q.trim().slice(0, 100);
  const codigo = texto.match(/^(?:pet-?)?0*(\d{1,12})$/i)?.[1] ?? null;
  const esAdmin = usuario.roles?.includes('administrador');
  const ids = usuario.organizaciones ?? [];
  if (!esAdmin && ids.length === 0) return [];
  const acceso = esAdmin ? '' : `AND EXISTS (
    SELECT 1 FROM mascota_organizaciones v
    WHERE v.id_mascota = m.id_mascota AND v.estado = 'activa'
      AND v.id_organizacion IN (:ids)
  )`;
  const filas = await consultar(
    `SELECT m.id_mascota, m.nombre, m.sexo, m.estado, m.color_principal,
            e.nombre AS especie, ra.nombre AS raza,
            u.nombre AS dueno_nombre, u.apellido AS dueno_apellido,
            ${FOTO_PRINCIPAL_SQL} AS foto_url,
            (SELECT COUNT(*)::int FROM historial_clinico h WHERE h.id_mascota = m.id_mascota) AS registros
     FROM mascotas m
     JOIN usuarios u ON u.id_usuario = m.id_dueno
     LEFT JOIN especies e ON e.id_especie = m.id_especie
     LEFT JOIN razas ra ON ra.id_raza = m.id_raza
     WHERE (:texto = ''
        OR (:codigo::bigint IS NOT NULL AND m.id_mascota = :codigo::bigint)
        OR m.nombre ILIKE :patron
        OR (u.nombre || ' ' || u.apellido) ILIKE :patron
        OR u.dni ILIKE :patron
        OR u.telefono ILIKE :patron
        OR u.correo ILIKE :patron)
       ${acceso}
     ORDER BY (:codigo::bigint IS NOT NULL AND m.id_mascota = :codigo::bigint) DESC,
              m.fecha_registro DESC
     LIMIT :limite`,
    {
      texto,
      codigo,
      // Se escapan % y _ para que se busquen como texto literal.
      patron: `%${texto.replace(/[\%_]/g, (c) => `\${c}`)}%`,
      limite,
      ...(esAdmin ? {} : { ids }),
    }
  );
  return filas.map((f) => ({ ...f, codigo: codigoMascota(f.id_mascota) }));
}

export async function expedienteMascota(idMascota, usuario) {
  const esAdmin = usuario?.roles?.includes('administrador');
  const ids = usuario?.organizaciones ?? [];
  if (!esAdmin && ids.length === 0) return null;
  const acceso = esAdmin ? '' : `AND EXISTS (
    SELECT 1 FROM mascota_organizaciones v
    WHERE v.id_mascota = m.id_mascota AND v.estado = 'activa'
      AND v.id_organizacion IN (:ids)
  )`;
  const [mascota] = await consultar(
    `SELECT m.id_mascota, m.id_especie, m.id_raza, m.nombre, m.sexo, m.estado, m.color_principal, m.tamano,
            m.senas_particulares, m.fecha_nacimiento, m.fecha_registro,
            e.nombre AS especie, ra.nombre AS raza,
            ${FOTO_PRINCIPAL_SQL} AS foto_url,
            u.nombre AS dueno_nombre, u.apellido AS dueno_apellido,
            u.telefono AS dueno_telefono, u.correo AS dueno_correo, u.dni AS dueno_dni
     FROM mascotas m
     JOIN usuarios u ON u.id_usuario = m.id_dueno
     LEFT JOIN especies e ON e.id_especie = m.id_especie
     LEFT JOIN razas ra ON ra.id_raza = m.id_raza
     WHERE m.id_mascota = :idMascota ${acceso}`,
    { idMascota, ...(esAdmin ? {} : { ids }) }
  );
  if (!mascota) return null;

  const registros = await consultar(
    `SELECT h.id_historial, h.tipo_registro, h.descripcion, h.fecha_aplicacion, h.proxima_fecha,
            h.id_organizacion, o.nombre AS organizacion, o.tipo AS organizacion_tipo,
            u.nombre AS registrado_nombre, u.apellido AS registrado_apellido
     FROM historial_clinico h
     JOIN usuarios u ON u.id_usuario = h.id_usuario_registro
     LEFT JOIN organizaciones o ON o.id_organizacion = h.id_organizacion
     WHERE h.id_mascota = :idMascota
     ORDER BY h.fecha_aplicacion DESC, h.id_historial DESC`,
    { idMascota }
  );
  const organizacionesAutorizadas = esAdmin ? [] : await consultar(
    `SELECT v.id_organizacion
     FROM mascota_organizaciones v
     WHERE v.id_mascota = :idMascota AND v.estado = 'activa'
       AND v.id_organizacion IN (:ids)`,
    { idMascota, ids }
  );

  return {
    ...mascota,
    codigo: codigoMascota(mascota.id_mascota),
    registros,
    organizaciones_autorizadas: organizacionesAutorizadas.map((item) => String(item.id_organizacion)),
  };
}

// Organizaciones verificadas en las que el usuario puede certificar registros
// (mismas reglas que autorizarOrganizacion).
export async function misOrganizaciones(idUsuario) {
  return consultar(
    `SELECT o.id_organizacion, o.nombre, o.tipo, o.telefono, o.direccion, o.referencia, uo.cargo
     FROM usuario_organizaciones uo
     JOIN organizaciones o ON o.id_organizacion = uo.id_organizacion
     WHERE uo.id_usuario = :idUsuario AND uo.activo AND o.verificada
       AND EXISTS (
         SELECT 1 FROM usuario_roles ur JOIN roles r ON r.id_rol = ur.id_rol
         WHERE ur.id_usuario = uo.id_usuario
           AND r.nombre = CASE o.tipo WHEN 'veterinaria' THEN 'personal_veterinario' ELSE 'personal_refugio' END
       )
     ORDER BY o.nombre`,
    { idUsuario }
  );
}

// Solo el personal de una veterinaria verificada corrige la ficha.
// La administración (TI) consulta, pero no modifica datos clínicos.
export async function editarFicha(idMascota, datos, usuario) {
  const veterinarias = (await misOrganizaciones(usuario.id_usuario))
    .filter((organizacion) => organizacion.tipo === 'veterinaria');
  if (veterinarias.length === 0) {
    throw new AppError('Solo el personal de una veterinaria verificada puede editar fichas clínicas', 403);
  }
  const idsVeterinarias = veterinarias.map((organizacion) => organizacion.id_organizacion);
  const [vinculo] = await consultar(
    `SELECT id_vinculo FROM mascota_organizaciones
     WHERE id_mascota = :idMascota AND estado = 'activa'
       AND id_organizacion IN (:idsVeterinarias)
     LIMIT 1`,
    { idMascota, idsVeterinarias }
  );
  if (!vinculo) throw new AppError('El propietario no ha autorizado a tu veterinaria', 403);
  await sequelize.transaction(async (transaction) => {
    const mascota = await Mascota.findByPk(idMascota, { transaction, lock: transaction.LOCK.UPDATE });
    if (!mascota) throw new AppError('Mascota no encontrada', 404);
    if (datos.id_raza !== undefined) await validarEspecieRaza(mascota.id_especie, datos.id_raza, transaction);
    await mascota.update(datos, { transaction });
  });
  return expedienteMascota(idMascota, usuario);
}

// Agenda clínica derivada de las próximas fechas registradas por veterinarias.
// El personal ve únicamente sus clínicas; administración puede auditar todas en modo consulta.
export async function proximosControles(usuario) {
  const esAdmin = usuario.roles?.includes('administrador');
  const ids = usuario.organizaciones ?? [];
  if (!esAdmin && ids.length === 0) return [];

  const filtroOrganizacion = esAdmin ? '' : 'AND h.id_organizacion IN (:ids)';
  return consultar(
    `SELECT h.id_historial, h.tipo_registro, h.descripcion, h.fecha_aplicacion, h.proxima_fecha,
            m.id_mascota, m.nombre AS mascota, e.nombre AS especie, ra.nombre AS raza,
            u.nombre AS dueno_nombre, u.apellido AS dueno_apellido, u.telefono AS dueno_telefono,
            o.id_organizacion, o.nombre AS organizacion
     FROM historial_clinico h
     JOIN mascotas m ON m.id_mascota = h.id_mascota
     JOIN usuarios u ON u.id_usuario = m.id_dueno
     JOIN organizaciones o ON o.id_organizacion = h.id_organizacion
     JOIN mascota_organizaciones v
       ON v.id_mascota = m.id_mascota
      AND v.id_organizacion = o.id_organizacion
      AND v.estado = 'activa'
     LEFT JOIN especies e ON e.id_especie = m.id_especie
     LEFT JOIN razas ra ON ra.id_raza = m.id_raza
     WHERE o.tipo = 'veterinaria' AND o.verificada
       AND h.proxima_fecha IS NOT NULL
       AND h.proxima_fecha >= CURRENT_DATE - INTERVAL '90 days'
       AND h.proxima_fecha <= CURRENT_DATE + INTERVAL '120 days'
       ${filtroOrganizacion}
     ORDER BY h.proxima_fecha, m.nombre
     LIMIT 100`,
    esAdmin ? {} : { ids }
  );
}

// ==========================================
// PORTAL DE ADOPCIONES
// ==========================================

// El personal ve las publicaciones de sus organizaciones verificadas; la
// administración (TI) ve todas en modo consulta.
export async function adopcionesPanel(usuario) {
  const esAdmin = usuario.roles?.includes('administrador');
  const organizaciones = await misOrganizaciones(usuario.id_usuario);
  const ids = organizaciones.map((o) => o.id_organizacion);
  if (!esAdmin && !ids.length) return { organizaciones, publicaciones: [], solicitudes: [] };

  const filtro = esAdmin ? '' : 'WHERE p.id_organizacion IN (:ids)';
  const publicaciones = await consultar(
    `SELECT p.id_publicacion, p.id_organizacion, p.descripcion, p.fecha_publicacion, p.estado,
            o.nombre AS organizacion,
            m.id_mascota, m.nombre, m.sexo, m.tamano, m.color_principal, m.fecha_nacimiento,
            m.senas_particulares, m.id_especie, m.id_raza, (m.id_dueno = :yo) AS propia,
            e.nombre AS especie, ra.nombre AS raza,
            ${FOTO_PRINCIPAL_SQL} AS foto_url,
            EXISTS (SELECT 1 FROM historial_clinico h WHERE h.id_mascota = m.id_mascota AND h.tipo_registro = 'vacuna') AS vacunada,
            EXISTS (SELECT 1 FROM historial_clinico h WHERE h.id_mascota = m.id_mascota AND h.tipo_registro = 'desparasitacion') AS desparasitada,
            (SELECT COUNT(*)::int FROM solicitudes_adopcion s WHERE s.id_publicacion = p.id_publicacion AND s.estado = 'pendiente') AS pendientes,
            (SELECT COUNT(*)::int FROM solicitudes_adopcion s WHERE s.id_publicacion = p.id_publicacion) AS solicitudes,
            EXISTS (SELECT 1 FROM solicitudes_adopcion s WHERE s.id_publicacion = p.id_publicacion AND s.estado = 'aprobada') AS adoptada
     FROM publicaciones_adopcion p
     JOIN mascotas m ON m.id_mascota = p.id_mascota
     LEFT JOIN organizaciones o ON o.id_organizacion = p.id_organizacion
     LEFT JOIN especies e ON e.id_especie = m.id_especie
     LEFT JOIN razas ra ON ra.id_raza = m.id_raza
     ${filtro}
     ORDER BY (p.estado = 'disponible') DESC, p.fecha_publicacion DESC
     LIMIT 200`,
    { ids, yo: usuario.id_usuario }
  );

  const solicitudes = await consultar(
    `SELECT s.id_solicitud, s.id_publicacion, s.mensaje, s.fecha_solicitud, s.estado,
            m.nombre AS mascota,
            u.id_usuario, u.nombre, u.apellido, u.correo, u.telefono, u.fecha_registro,
            (SELECT COUNT(*)::int FROM mascotas mm WHERE mm.id_dueno = u.id_usuario) AS mascotas_registradas,
            (SELECT COUNT(*)::int FROM solicitudes_adopcion ss
              WHERE ss.id_usuario = u.id_usuario AND ss.estado = 'aprobada') AS adopciones_previas
     FROM solicitudes_adopcion s
     JOIN publicaciones_adopcion p ON p.id_publicacion = s.id_publicacion
     JOIN mascotas m ON m.id_mascota = p.id_mascota
     JOIN usuarios u ON u.id_usuario = s.id_usuario
     WHERE s.estado = 'pendiente' AND p.estado = 'disponible' ${esAdmin ? '' : 'AND p.id_organizacion IN (:ids)'}
     ORDER BY s.fecha_solicitud ASC
     LIMIT 200`,
    { ids }
  );

  return { organizaciones, publicaciones, solicitudes };
}

// ==========================================
// REPORTES DE EXTRAVÍO Y AVISTAMIENTOS
// ==========================================

export const PERIODOS_REPORTES = Object.freeze(['7', '30', '90', '365', 'todo']);

function patronBusqueda(texto) {
  return `%${texto.replace(/[\%_]/g, (c) => `\${c}`)}%`;
}

// Coordenadas redondeadas a 3 decimales (~100 m), como en los listados públicos.
const COORDENADAS = (alias) => `
  ROUND(ST_Y(${alias}.ubicacion::geometry)::numeric, 3)::float AS latitud,
  ROUND(ST_X(${alias}.ubicacion::geometry)::numeric, 3)::float AS longitud`;

export async function reportesPanel({ tipo, estado, q, periodo }) {
  const texto = (q ?? '').trim().slice(0, 100);
  const desde = periodo === 'todo' ? null : new Date(Date.now() - Number(periodo) * 86400000);
  const reemplazos = { estado: estado ?? null, texto, patron: patronBusqueda(texto), desde };

  const [resumen] = await consultar(
    `SELECT
       (SELECT COUNT(*)::int FROM reportes_extravio WHERE estado = 'activo' AND (:desde::timestamptz IS NULL OR fecha_reporte >= :desde)) AS extravios_activos,
       (SELECT COUNT(*)::int FROM reportes_extravio WHERE estado = 'resuelto' AND (:desde::timestamptz IS NULL OR fecha_reporte >= :desde)) AS extravios_resueltos,
       (SELECT COUNT(*)::int FROM reportes_extravio WHERE estado = 'cancelado' AND (:desde::timestamptz IS NULL OR fecha_reporte >= :desde)) AS extravios_cancelados,
       (SELECT COUNT(*)::int FROM avistamientos WHERE estado = 'registrado' AND (:desde::timestamptz IS NULL OR fecha_registro >= :desde)) AS avistamientos_nuevos,
       (SELECT COUNT(*)::int FROM avistamientos WHERE estado = 'revisado' AND (:desde::timestamptz IS NULL OR fecha_registro >= :desde)) AS avistamientos_revisados,
       (SELECT COUNT(*)::int FROM avistamientos WHERE estado = 'descartado' AND (:desde::timestamptz IS NULL OR fecha_registro >= :desde)) AS avistamientos_descartados`,
    reemplazos
  );

  const items = tipo === 'avistamientos'
    ? await consultar(
      `SELECT 'avistamiento' AS tipo, a.id_avistamiento AS id, a.estado, a.fecha_avistamiento, a.fecha_registro,
              a.referencia_lugar, ${ZONA_SQL.replace('referencia_lugar', 'a.referencia_lugar')} AS zona,
              ${COORDENADAS('a')},
              e.nombre AS especie, a.color_principal, a.tamano, a.senas_particulares, a.descripcion,
              (a.id_usuario IS NULL) AS anonimo,
              (SELECT COALESCE(f.url_recorte, f.url_original) FROM fotos_avistamientos f
                WHERE f.id_avistamiento = a.id_avistamiento ORDER BY f.id_foto LIMIT 1) AS foto_url,
              (SELECT COUNT(*)::int FROM coincidencias c WHERE c.id_avistamiento = a.id_avistamiento) AS coincidencias,
              (SELECT COUNT(*)::int FROM coincidencias c WHERE c.id_avistamiento = a.id_avistamiento AND c.estado_revision = 'confirmada') AS confirmadas
       FROM avistamientos a
       LEFT JOIN especies e ON e.id_especie = a.id_especie
       WHERE (:estado::text IS NULL OR a.estado = :estado)
         AND (:desde::timestamptz IS NULL OR a.fecha_registro >= :desde)
         AND (:texto = '' OR a.referencia_lugar ILIKE :patron OR a.color_principal ILIKE :patron
              OR a.descripcion ILIKE :patron OR e.nombre ILIKE :patron)
       ORDER BY a.fecha_registro DESC
       LIMIT 200`,
      reemplazos
    )
    : await consultar(
      `SELECT 'extravio' AS tipo, r.id_reporte AS id, r.estado, r.fecha_perdida, r.fecha_reporte, r.fecha_resolucion,
              r.referencia_lugar, ${ZONA_SQL.replace('referencia_lugar', 'r.referencia_lugar')} AS zona, r.radio_km::float AS radio_km,
              ${COORDENADAS('r')},
              m.id_mascota, m.nombre AS mascota, m.sexo, m.color_principal, m.tamano, m.senas_particulares,
              e.nombre AS especie, ra.nombre AS raza, ${FOTO_PRINCIPAL_SQL} AS foto_url,
              u.nombre AS dueno_nombre, u.apellido AS dueno_apellido, u.telefono AS dueno_telefono, u.correo AS dueno_correo,
              (SELECT COUNT(*)::int FROM coincidencias c WHERE c.id_reporte = r.id_reporte) AS coincidencias,
              (SELECT COUNT(*)::int FROM coincidencias c WHERE c.id_reporte = r.id_reporte AND c.estado_revision = 'confirmada') AS confirmadas
       FROM reportes_extravio r
       JOIN mascotas m ON m.id_mascota = r.id_mascota
       JOIN usuarios u ON u.id_usuario = m.id_dueno
       LEFT JOIN especies e ON e.id_especie = m.id_especie
       LEFT JOIN razas ra ON ra.id_raza = m.id_raza
       WHERE (:estado::text IS NULL OR r.estado = :estado)
         AND (:desde::timestamptz IS NULL OR r.fecha_reporte >= :desde)
         AND (:texto = '' OR m.nombre ILIKE :patron OR r.referencia_lugar ILIKE :patron
              OR (u.nombre || ' ' || u.apellido) ILIKE :patron OR e.nombre ILIKE :patron OR ra.nombre ILIKE :patron)
       ORDER BY (r.estado = 'activo') DESC, r.fecha_reporte DESC
       LIMIT 200`,
      reemplazos
    );

  return { resumen, items };
}
