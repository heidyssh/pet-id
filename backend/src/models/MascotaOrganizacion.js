import { DataTypes } from 'sequelize';
import { sequelize } from '../config/sequelize.js';

export const MascotaOrganizacion = sequelize.define('MascotaOrganizacion', {
  id_vinculo: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
  id_mascota: { type: DataTypes.BIGINT, allowNull: false },
  id_organizacion: { type: DataTypes.BIGINT, allowNull: false },
  id_solicitante: { type: DataTypes.BIGINT, allowNull: true },
  estado: {
    type: DataTypes.STRING(15),
    allowNull: false,
    defaultValue: 'pendiente',
    validate: { isIn: [['pendiente', 'activa', 'rechazada', 'revocada']] },
  },
  fecha_solicitud: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  fecha_respuesta: { type: DataTypes.DATE, allowNull: true },
  fecha_revocacion: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'mascota_organizaciones',
  timestamps: false,
  indexes: [{ unique: true, fields: ['id_mascota', 'id_organizacion'] }],
});
