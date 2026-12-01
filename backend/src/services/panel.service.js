import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/sequelize.js';
import { HistorialClinico, Mascota } from '../models/index.js';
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

export async function buscarMascotas({ q = '', limite = 30 }) {
  const texto = q.trim().slice(0, 100);
  const codigo = texto.match(/^(?:pet-?)?0*(\d{1,12})$/i)?.[1] ?? null;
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
     WHERE :texto = ''
        OR (:codigo::bigint IS NOT NULL AND m.id_mascota = :codigo::bigint)
        OR m.nombre ILIKE :patron
        OR (u.nombre || ' ' || u.apellido) ILIKE :patron
        OR u.dni ILIKE :patron
        OR u.telefono ILIKE :patron
        OR u.correo ILIKE :patron
     ORDER BY (:codigo::bigint IS NOT NULL AND m.id_mascota = :codigo::bigint) DESC,
              m.fecha_registro DESC
     LIMIT :limite`,
    {
      texto,
      codigo,
      // Se escapan % y _ para que se busquen como texto literal.
      patron: `%${texto.replace(/[\%_]/g, (c) => `\${c}`)}%`,
      limite,
    }
  );
  return filas.map((f) => ({ ...f, codigo: codigoMascota(f.id_mascota) }));
}

export async function expedienteMascota(idMascota) {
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
     WHERE m.id_mascota = :idMascota`,
    { idMascota }
  );
  if (!mascota) return null;

  const registros = await consultar(
    `SELECT h.id_historial, h.tipo_registro, h.descripcion, h.fecha_aplicacion, h.proxima_fecha, h.certificado_por_admin,
            h.id_organizacion, o.nombre AS organizacion, o.tipo AS organizacion_tipo,
            u.nombre AS registrado_nombre, u.apellido AS registrado_apellido
     FROM historial_clinico h
     JOIN usuarios u ON u.id_usuario = h.id_usuario_registro
     LEFT JOIN organizaciones o ON o.id_organizacion = h.id_organizacion
     WHERE h.id_mascota = :idMascota
     ORDER BY h.fecha_aplicacion DESC, h.id_historial DESC`,
    { idMascota }
  );

  return { ...mascota, codigo: codigoMascota(mascota.id_mascota), registros };
}

// Organizaciones verificadas en las que el usuario puede certificar registros
// (mismas reglas que autorizarOrganizacion).
export async function misOrganizaciones(idUsuario) {
  return consultar(
    `SELECT o.id_organizacion, o.nombre, o.tipo, uo.cargo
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

// El administrador o el personal de una organización verificada puede corregir la ficha.
export async function editarFicha(idMascota, datos, usuario) {
  const esAdmin = usuario.roles?.includes('administrador');
  if (!esAdmin && (await misOrganizaciones(usuario.id_usuario)).length === 0) {
    throw new AppError('Solo el personal de una veterinaria o refugio verificado puede editar fichas', 403);
  }
  await sequelize.transaction(async (transaction) => {
    const mascota = await Mascota.findByPk(idMascota, { transaction, lock: transaction.LOCK.UPDATE });
    if (!mascota) throw new AppError('Mascota no encontrada', 404);
    if (datos.id_raza !== undefined) await validarEspecieRaza(mascota.id_especie, datos.id_raza, transaction);
    await mascota.update(datos, { transaction });
  });
  return expedienteMascota(idMascota);
}

// ==========================================
// REGISTROS CLÍNICOS CERTIFICADOS POR LA ADMINISTRACIÓN
// ==========================================

function validarFechasRegistro({ fecha_aplicacion, proxima_fecha }) {
  if (proxima_fecha && fecha_aplicacion && proxima_fecha < fecha_aplicacion) {
    throw new AppError('La próxima fecha no puede ser anterior a la aplicación', 400);
  }
}

export async function crearRegistroAdmin(idMascota, datos, idUsuario) {
  const mascota = await Mascota.findByPk(idMascota, { attributes: ['id_mascota'] });
  if (!mascota) throw new AppError('Mascota no encontrada', 404);
  validarFechasRegistro(datos);
  return HistorialClinico.create({
    ...datos,
    proxima_fecha: datos.proxima_fecha ?? null,
    id_mascota: mascota.id_mascota,
    id_organizacion: null,
    id_usuario_registro: idUsuario,
    certificado_por_admin: true,
  });
}

// Solo se editan los registros que certificó la administración; los de una
// veterinaria los edita su organización y los del dueño, el dueño.
export async function actualizarRegistroAdmin(idHistorial, datos) {
  const registro = await HistorialClinico.findOne({
    where: { id_historial: idHistorial, certificado_por_admin: true },
  });
  if (!registro) throw new AppError('Registro clínico no encontrado', 404);
  validarFechasRegistro({
    fecha_aplicacion: datos.fecha_aplicacion ?? registro.fecha_aplicacion,
    proxima_fecha: datos.proxima_fecha === undefined ? registro.proxima_fecha : datos.proxima_fecha,
  });
  await registro.update(datos);
  return registro;
}
