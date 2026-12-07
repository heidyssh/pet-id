import { z } from 'zod';

const id = z.union([z.number().int().positive().safe(), z.string().regex(/^[1-9]\d{0,18}$/)]).transform(String);

export const crearPublicacionSchema = z.strictObject({
  id_mascota: id,
  id_organizacion: id,
  descripcion: z.string().trim().min(10).max(5000),
});

// Correcciones a una publicación activa: el texto y los datos de la ficha.
export const editarPublicacionSchema = z.strictObject({
  descripcion: z.string().trim().min(10).max(5000).optional(),
  nombre: z.string().trim().min(1).max(100).optional(),
  id_especie: z.number().int().positive().max(32767).optional(),
  id_raza: id.nullable().optional(),
  sexo: z.enum(['hembra', 'macho']).nullable().optional(),
  tamano: z.enum(['pequeno', 'mediano', 'grande']).nullable().optional(),
  color_principal: z.string().trim().min(1).max(50).optional(),
  senas_particulares: z.string().trim().max(2000).nullable().optional(),
  fecha_nacimiento: z.iso.date().nullable().optional(),
})
  .refine((datos) => Object.keys(datos).length > 0, 'Debe proporcionar al menos un campo')
  .refine(
    (datos) => !datos.fecha_nacimiento || new Date(datos.fecha_nacimiento) <= new Date(),
    'La fecha de nacimiento no puede estar en el futuro'
  );

export const crearSolicitudSchema = z.strictObject({
  mensaje: z.string().trim().max(3000).nullable().optional(),
});

export const revisarSolicitudSchema = z.strictObject({
  estado: z.enum(['aprobada', 'rechazada']),
});

export const cerrarPublicacionSchema = z.strictObject({
  estado: z.enum(['cerrada', 'cancelada']),
});
