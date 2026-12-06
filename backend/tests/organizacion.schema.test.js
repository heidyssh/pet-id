import assert from 'node:assert/strict';
import { crearOrganizacionSchema } from '../src/schemas/organizacion.schema.js';

const base = {
  nombre: 'Clínica Asmedic',
  tipo: 'veterinaria',
  telefono: '24400000',
  direccion: 'La Ceiba, Atlántida, Honduras',
  referencia: 'Frente al parque',
  ubicacion: { latitud: 15.7835, longitud: -86.7918 },
};

assert.equal(crearOrganizacionSchema.safeParse(base).success, true, 'debe aceptar teléfono fijo');
assert.equal(
  crearOrganizacionSchema.safeParse({ ...base, telefono: '98765432' }).success,
  true,
  'debe aceptar teléfono celular'
);

const sinTelefono = { ...base };
delete sinTelefono.telefono;
assert.equal(crearOrganizacionSchema.safeParse(sinTelefono).success, false, 'el teléfono debe ser obligatorio');

const sinUbicacion = { ...base };
delete sinUbicacion.ubicacion;
assert.equal(crearOrganizacionSchema.safeParse(sinUbicacion).success, false, 'la ubicación debe ser obligatoria');

assert.equal(
  crearOrganizacionSchema.safeParse({ ...base, telefono: '55555555' }).success,
  false,
  'debe rechazar prefijos hondureños inválidos'
);

console.log('Validación de organizaciones: OK');
