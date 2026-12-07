import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';

import { sequelize } from '../src/config/sequelize.js';
import {
  PublicacionAdopcion,
  Usuario,
  UsuarioOrganizacion,
  UsuarioRol,
} from '../src/models/index.js';
import { seedDemo } from '../src/database/seed-demo.js';

const password = 'PetIdDemo2026!';
const transaction = await sequelize.transaction();

try {
  const first = await seedDemo(password, transaction);
  const second = await seedDemo(password, transaction);

  assert.equal(String(first.users.citizen.id_usuario), String(second.users.citizen.id_usuario));
  assert.equal(String(first.citizenPet.id_mascota), String(second.citizenPet.id_mascota));
  assert.equal(first.citizenPet.codigo_vinculacion, 'C0C0A11DA2026001');
  assert.equal(first.shelterPet.estado, 'en_adopcion');
  assert.equal(first.organizations.veterinaria.verificada, true);
  assert.equal(first.organizations.refugio.verificada, true);

  const admin = await Usuario.unscoped().findOne({
    where: { correo: 'admin.demo@petid.test' },
    transaction,
  });
  assert.ok(admin);
  assert.equal(await bcrypt.compare(password, admin.password_hash), true);
  assert.equal(await UsuarioRol.count({
    where: { id_usuario: admin.id_usuario },
    transaction,
  }), 2);
  assert.equal(await UsuarioOrganizacion.count({
    where: {
      id_organizacion: {
        [Op.in]: [
          first.organizations.veterinaria.id_organizacion,
          first.organizations.refugio.id_organizacion,
        ],
      },
    },
    transaction,
  }), 2);
  assert.equal(await PublicacionAdopcion.count({
    where: { id_mascota: first.shelterPet.id_mascota, estado: 'disponible' },
    transaction,
  }), 1);

  console.log('Seed demo idempotente: OK');
} finally {
  await transaction.rollback();
  await sequelize.close();
}
