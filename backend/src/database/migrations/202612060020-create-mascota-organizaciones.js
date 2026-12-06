import { DataTypes } from 'sequelize';

export async function up({ context: qi }) {
  await qi.sequelize.transaction(async (transaction) => {
    await qi.createTable('mascota_organizaciones', {
      id_vinculo: {
        type: DataTypes.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },
      id_mascota: {
        type: DataTypes.BIGINT,
        allowNull: false,
        references: { model: 'mascotas', key: 'id_mascota' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      id_organizacion: {
        type: DataTypes.BIGINT,
        allowNull: false,
        references: { model: 'organizaciones', key: 'id_organizacion' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      id_solicitante: {
        type: DataTypes.BIGINT,
        allowNull: true,
        references: { model: 'usuarios', key: 'id_usuario' },
        onDelete: 'SET NULL',
        onUpdate: 'CASCADE',
      },
      estado: {
        type: DataTypes.STRING(15),
        allowNull: false,
        defaultValue: 'pendiente',
      },
      fecha_solicitud: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      fecha_respuesta: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      fecha_revocacion: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    }, { transaction });

    await qi.addConstraint('mascota_organizaciones', {
      fields: ['id_mascota', 'id_organizacion'],
      type: 'unique',
      name: 'uq_mascota_organizaciones_mascota_org',
      transaction,
    });
    await qi.sequelize.query(`
      ALTER TABLE mascota_organizaciones
      ADD CONSTRAINT mascota_organizaciones_estado_check
      CHECK (estado IN ('pendiente', 'activa', 'rechazada', 'revocada'))
    `, { transaction });
    await qi.addIndex('mascota_organizaciones', ['id_organizacion', 'estado'], {
      name: 'idx_mascota_organizaciones_org_estado',
      transaction,
    });
    await qi.addIndex('mascota_organizaciones', ['id_mascota', 'estado'], {
      name: 'idx_mascota_organizaciones_mascota_estado',
      transaction,
    });
  });
}

export async function down({ context: qi }) {
  await qi.dropTable('mascota_organizaciones');
}
