import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';

import { sequelize } from '../config/sequelize.js';
import { ROLES } from '../constants/roles.js';
import {
  Especie,
  Mascota,
  Organizacion,
  PublicacionAdopcion,
  Rol,
  Usuario,
  UsuarioOrganizacion,
  UsuarioRol,
} from '../models/index.js';
import { seedRoles } from './seeds/001-roles.seed.js';
import { seedEspecies } from './seeds/002-especies.seed.js';
import { seedRazas } from './seeds/003-razas.seed.js';

const PASSWORD_ENV = 'DEMO_SEED_PASSWORD';
const CITIZEN_PET_CODE = 'C0C0A11DA2026001';
const SHELTER_PET_CODE = 'AD0B7AB1E2026001';

const accounts = [
  {
    key: 'citizen',
    nombre: 'Ciudadano',
    apellido: 'Demo',
    correo: 'ciudadano.demo@petid.test',
    telefono: '+50499991001',
    roles: [ROLES.CIUDADANO],
  },
  {
    key: 'veterinary',
    nombre: 'Veterinaria',
    apellido: 'Demo',
    correo: 'veterinaria.demo@petid.test',
    telefono: '+50499991002',
    roles: [ROLES.CIUDADANO, ROLES.PERSONAL_VETERINARIO],
  },
  {
    key: 'shelter',
    nombre: 'Refugio',
    apellido: 'Demo',
    correo: 'refugio.demo@petid.test',
    telefono: '+50499991003',
    roles: [ROLES.CIUDADANO, ROLES.PERSONAL_REFUGIO],
  },
  {
    key: 'admin',
    nombre: 'Admin',
    apellido: 'PetID',
    correo: 'admin.demo@petid.test',
    telefono: '+50499991004',
    roles: [ROLES.CIUDADANO, ROLES.ADMINISTRADOR],
  },
];

const organizations = [
  {
    account: 'veterinary',
    nombre: 'ClÃ­nica PetID Demo',
    tipo: 'veterinaria',
    telefono: '+50424401001',
    direccion: 'Avenida San Isidro, La Ceiba, AtlÃ¡ntida',
    referencia: 'OrganizaciÃ³n de prueba para el flujo clÃ­nico',
    ubicacion: { type: 'Point', coordinates: [-86.7919, 15.7835] },
  },
  {
    account: 'shelter',
    nombre: 'Refugio PetID Demo',
    tipo: 'refugio',
    telefono: '+50424401002',
    direccion: 'Barrio El Centro, La Ceiba, AtlÃ¡ntida',
    referencia: 'OrganizaciÃ³n de prueba para adopciones',
    ubicacion: { type: 'Point', coordinates: [-86.7932, 15.7819] },
  },
];

function validatePassword() {
  const password = process.env[PASSWORD_ENV];
  const valid = typeof password === 'string'
    && password.length >= 12
    && Buffer.byteLength(password, 'utf8') <= 72
    && /[A-Z]/.test(password)
    && /[a-z]/.test(password)
    && /[0-9]/.test(password)
    && /[^\p{L}\p{N}\s]/u.test(password);
  if (!valid) {
    throw new Error(
      `${PASSWORD_ENV} debe tener entre 12 y 72 bytes e incluir mayÃºscula, minÃºscula, nÃºmero y sÃ­mbolo.`,
    );
  }
  return password;
}

async function upsertUser(data, password, transaction) {
  const passwordHash = await bcrypt.hash(password, 12);
  const [user, created] = await Usuario.unscoped().findOrCreate({
    where: { correo: data.correo },
    defaults: {
      nombre: data.nombre,
      apellido: data.apellido,
      telefono: data.telefono,
      correo: data.correo,
      password_hash: passwordHash,
      activo: true,
      correo_verificado: true,
    },
    transaction,
  });

  const passwordChanged = !created
    && !(await bcrypt.compare(password, user.password_hash));
  await user.update({
    nombre: data.nombre,
    apellido: data.apellido,
    telefono: data.telefono,
    activo: true,
    correo_verificado: true,
    ...(passwordChanged
      ? {
          password_hash: passwordHash,
          token_version: Number(user.token_version ?? 0) + 1,
        }
      : {}),
  }, { transaction });

  const roles = await Rol.findAll({
    where: { nombre: data.roles },
    transaction,
  });
  if (roles.length !== data.roles.length) {
    throw new Error(`No se encontraron todos los roles de ${data.correo}`);
  }
  await UsuarioRol.destroy({
    where: { id_usuario: user.id_usuario },
    transaction,
  });
  await UsuarioRol.bulkCreate(
    roles.map((role) => ({
      id_usuario: user.id_usuario,
      id_rol: role.id_rol,
    })),
    { transaction },
  );
  return user;
}

async function upsertOrganization(data, user, transaction) {
  const [organization] = await Organizacion.findOrCreate({
    where: { nombre: data.nombre, tipo: data.tipo },
    defaults: {
      nombre: data.nombre,
      tipo: data.tipo,
      telefono: data.telefono,
      direccion: data.direccion,
      referencia: data.referencia,
      ubicacion: data.ubicacion,
      verificada: true,
    },
    transaction,
  });
  await organization.update({
    telefono: data.telefono,
    direccion: data.direccion,
    referencia: data.referencia,
    ubicacion: data.ubicacion,
    verificada: true,
  }, { transaction });
  await UsuarioOrganizacion.upsert({
    id_usuario: user.id_usuario,
    id_organizacion: organization.id_organizacion,
    cargo: 'administrador',
    activo: true,
  }, { transaction });
  return organization;
}

async function upsertPet(data, transaction) {
  const [pet] = await Mascota.findOrCreate({
    where: { codigo_vinculacion: data.codigo_vinculacion },
    defaults: data,
    transaction,
  });
  await pet.update(data, { transaction });
  return pet;
}

export async function seedDemo(password, transaction) {
  await seedRoles(sequelize, transaction);
  await seedEspecies(sequelize, transaction);
  await seedRazas(sequelize, transaction);

  const users = {};
  for (const account of accounts) {
    users[account.key] = await upsertUser(account, password, transaction);
  }

  const seededOrganizations = {};
  for (const organization of organizations) {
    seededOrganizations[organization.tipo] = await upsertOrganization(
      organization,
      users[organization.account],
      transaction,
    );
  }

  const dog = await Especie.findOne({
    where: { nombre: 'Perro' },
    transaction,
  });
  if (!dog) throw new Error('No se pudo cargar la especie Perro');

  const citizenPet = await upsertPet({
    id_dueno: users.citizen.id_usuario,
    id_especie: dog.id_especie,
    id_raza: null,
    nombre: 'Coco',
    sexo: 'macho',
    color_principal: 'cafÃ©',
    tamano: 'mediano',
    senas_particulares: 'Mascota demo para probar el acceso veterinario',
    fecha_nacimiento: '2022-04-10',
    estado: 'a_salvo',
    codigo_vinculacion: CITIZEN_PET_CODE,
  }, transaction);

  const shelterPet = await upsertPet({
    id_dueno: users.shelter.id_usuario,
    id_especie: dog.id_especie,
    id_raza: null,
    nombre: 'Luna',
    sexo: 'hembra',
    color_principal: 'blanco y canela',
    tamano: 'mediano',
    senas_particulares: 'Mascota demo del refugio',
    fecha_nacimiento: '2023-08-15',
    estado: 'en_adopcion',
    codigo_vinculacion: SHELTER_PET_CODE,
  }, transaction);

  const [publication] = await PublicacionAdopcion.findOrCreate({
    where: {
      id_mascota: shelterPet.id_mascota,
      id_organizacion: seededOrganizations.refugio.id_organizacion,
    },
    defaults: {
      descripcion: 'Luna busca un hogar responsable. PublicaciÃ³n de prueba de PetID.',
      estado: 'disponible',
    },
    transaction,
  });
  await publication.update({
    descripcion: 'Luna busca un hogar responsable. PublicaciÃ³n de prueba de PetID.',
    estado: 'disponible',
  }, { transaction });

  return {
    users,
    organizations: seededOrganizations,
    citizenPet,
    shelterPet,
    publication,
  };
}

async function runDemoSeed() {
  try {
    const password = validatePassword();
    await sequelize.authenticate();
    const result = await sequelize.transaction(
      (transaction) => seedDemo(password, transaction),
    );

    console.log('Datos demo creados o actualizados correctamente.');
    console.log('Cuentas:', accounts.map(({ correo }) => correo).join(', '));
    console.log(`CÃ³digo clÃ­nico de Coco: CLIN-${result.citizenPet.codigo_vinculacion}`);
    console.log('La contraseÃ±a se tomÃ³ de DEMO_SEED_PASSWORD y no se mostrarÃ¡ en los logs.');
  } catch (error) {
    console.error('No se pudieron cargar los datos demo:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

const entryPoint = process.argv[1] ? pathToFileURL(process.argv[1]).href : null;
if (import.meta.url === entryPoint) runDemoSeed();
