// Concede el rol de administrador a una cuenta PetID ya registrada.
// Uso: pnpm admin:asignar correo@dominio.com
// Es la única forma de crear el primer administrador del panel web,
// porque ninguna ruta pública permite asignarse roles.

import { sequelize } from '../config/sequelize.js';
import { Usuario, Rol, UsuarioRol } from '../models/index.js';
import { ROLES } from '../constants/roles.js';

const correo = process.argv[2]?.trim().toLowerCase();

async function asignarAdministrador() {
  if (!correo) {
    console.error('Uso: pnpm admin:asignar correo@dominio.com');
    process.exitCode = 1;
    return;
  }

  try {
    await sequelize.authenticate();
    await sequelize.transaction(async (transaction) => {
      const usuario = await Usuario.findOne({ where: { correo }, transaction });
      if (!usuario) throw new Error(`No existe una cuenta con el correo ${correo}. Regístrala primero desde la app.`);

      const rol = await Rol.findOne({ where: { nombre: ROLES.ADMINISTRADOR }, transaction });
      if (!rol) throw new Error('El rol administrador no existe. Ejecuta antes: pnpm db:seed');

      const [, creado] = await UsuarioRol.findOrCreate({
        where: { id_usuario: usuario.id_usuario, id_rol: rol.id_rol },
        transaction,
      });
      // Invalida los tokens anteriores para que los roles nuevos se apliquen al iniciar sesión.
      if (creado) await usuario.increment('token_version', { transaction });

      console.log(
        creado
          ? `Listo: ${usuario.nombre} ${usuario.apellido} (${correo}) ahora es administrador.`
          : `${correo} ya era administrador.`
      );
    });
  } catch (error) {
    console.error(error.message ?? error);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
}

asignarAdministrador();
