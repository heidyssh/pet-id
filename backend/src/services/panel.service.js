import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/sequelize.js';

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
