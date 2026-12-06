import { DataTypes } from 'sequelize';

export async function up({ context: qi }) {
  await qi.sequelize.transaction(async (transaction) => {
    await qi.addColumn('organizaciones', 'ubicacion', {
      type: DataTypes.GEOGRAPHY('POINT', 4326),
      allowNull: true,
    }, { transaction });

    await qi.addColumn('organizaciones', 'referencia', {
      type: DataTypes.TEXT,
      allowNull: true,
    }, { transaction });

    await qi.sequelize.query(
      'CREATE INDEX organizaciones_ubicacion_gist ON organizaciones USING GIST (ubicacion)',
      { transaction }
    );
  });
}

export async function down({ context: qi }) {
  await qi.sequelize.transaction(async (transaction) => {
    await qi.sequelize.query('DROP INDEX IF EXISTS organizaciones_ubicacion_gist', { transaction });
    await qi.removeColumn('organizaciones', 'referencia', { transaction });
    await qi.removeColumn('organizaciones', 'ubicacion', { transaction });
  });
}
