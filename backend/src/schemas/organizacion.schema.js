import { z } from 'zod';

const telefonoHonduras = z.string().trim().regex(
  /^[2389]\d{7}$/,
  'El teléfono debe tener 8 dígitos y comenzar con 2, 3, 8 o 9'
);

const ubicacionSchema = z.strictObject({
  latitud: z.number().min(-90).max(90),
  longitud: z.number().min(-180).max(180),
});

export const crearOrganizacionSchema = z.strictObject({
  nombre: z.string().trim().min(2).max(150),
  tipo: z.enum(['veterinaria', 'refugio']),
  direccion: z.string().trim().min(5).max(1000),
  referencia: z.string().trim().max(500).nullable().optional(),
  telefono: telefonoHonduras,
  ubicacion: ubicacionSchema,
  cargo: z.string().trim().min(2).max(80).default('administrador'),
});

export const actualizarOrganizacionSchema = z.strictObject({
  nombre: z.string().trim().min(2).max(150).optional(),
  direccion: z.string().trim().min(5).max(1000).optional(),
  referencia: z.string().trim().max(500).nullable().optional(),
  telefono: telefonoHonduras.optional(),
  ubicacion: ubicacionSchema.optional(),
}).refine((datos) => Object.keys(datos).length > 0, 'Debe enviar al menos un campo');

export const membresiaSchema = z.strictObject({
  id_usuario: z.union([z.number().int().positive().safe(), z.string().regex(/^[1-9]\d{0,18}$/)]).transform(String),
  cargo: z.string().trim().min(2).max(80).nullable().optional(),
  activo: z.boolean().default(true),
});

export const verificarOrganizacionSchema = z.strictObject({
  verificada: z.boolean(),
});
