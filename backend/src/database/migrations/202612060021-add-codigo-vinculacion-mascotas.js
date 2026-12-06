import { randomBytes } from 'node:crypto';
import { DataTypes, QueryTypes } from 'sequelize';

export async function up({ context: qi }) {
  await qi.sequelize.transaction(async (transaction) => {
    await qi.addColumn('mascotas', 'codigo_vinculacion', {
      type: DataTypes.STRING(32),
      allowNull: true,
    }, { transaction });
    const mascotas = await qi.sequelize.query(
      'SELECT id_mascota FROM mascotas ORDER BY id_mascota',
      { transaction, type: QueryTypes.SELECT }
    );
    for (const mascota of mascotas) {
      await qi.sequelize.query(
        'UPDATE mascotas SET codigo_vinculacion = :codigo WHERE id_mascota = :id',
        {
          replacements: {
            id: mascota.id_mascota,
            codigo: randomBytes(8).toString('hex').toUpperCase(),
          },
          transaction,
        }
      );
    }
    await qi.changeColumn('mascotas', 'codigo_vinculacion', {
      type: DataTypes.STRING(32),
      allowNull: false,
    }, { transaction });
    await qi.addIndex('mascotas', ['codigo_vinculacion'], {
      unique: true,
      name: 'uq_mascotas_codigo_vinculacion',
      transaction,
    });
  });
}

export async function down({ context: qi }) {
  await qi.removeColumn('mascotas', 'codigo_vinculacion');
}
