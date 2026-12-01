import { DataTypes } from 'sequelize';

// Marca los registros clínicos que la administración de PetID certificó desde el panel web
// (no pertenecen a una organización ni los registró el dueño).
export async function up({ context: queryInterface }) {
  await queryInterface.addColumn('historial_clinico', 'certificado_por_admin', {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
  });
}

export async function down({ context: queryInterface }) {
  await queryInterface.removeColumn('historial_clinico', 'certificado_por_admin');
}
