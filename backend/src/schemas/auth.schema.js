
import { z } from 'zod';
import { actualizarAlertaUbicacionSchema } from './alertaUbicacion.schema.js';
import { crearOrganizacionSchema } from './organizacion.schema.js';

const correoSchema = z.email()
  .trim()
  .toLowerCase()
  .max(150);

const passwordSchema = z.string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .refine((valor) => valor.trim().length > 0, 'La contraseña es obligatoria')
  .regex(/[A-Z]/, 'La contraseña debe incluir una letra mayúscula')
  .regex(/[a-z]/, 'La contraseña debe incluir una letra minúscula')
  .regex(/[0-9]/, 'La contraseña debe incluir un número')
  .regex(/[^\p{L}\p{N}\s]/u, 'La contraseña debe incluir un símbolo')
  .refine(
    (valor) => Buffer.byteLength(valor, 'utf8') <= 72,
    'La contraseña es demasiado larga'
  );

const nombrePersonaSchema = z.string()
  .trim()
  .normalize()
  .regex(/^(?:\p{L}\p{M}*)+(?: (?:\p{L}\p{M}*)+)?$/u,
    'Usa solo letras y, si hace falta, un espacio entre palabras')
  .refine((valor) => (valor.match(/\p{L}/gu)?.length ?? 0) >= 2,
    'Escribe al menos dos letras')
  .refine((valor) => (valor.match(/\p{L}/gu)?.length ?? 0) <= 30,
    'Escribe un máximo de 30 letras')
  .refine((valor) => Array.from(valor).length <= 100,
    'El texto contiene demasiados signos combinados');

const telefonoSchema = z.string({ error: 'Escribe tu teléfono' })
  .trim()
  .regex(/^(?:\+504)?[2389][0-9]{7}$/, 'Escribe 8 dígitos que empiecen con 2, 3, 8 o 9')
  .transform((valor) => valor.startsWith('+504') ? valor : `+504${valor}`);

export const registroSchema = z.strictObject({
  nombre: nombrePersonaSchema,
  apellido: nombrePersonaSchema,
  correo: correoSchema,
  password: passwordSchema,
  telefono: telefonoSchema,
  dni: z.string().trim().min(1).max(20).optional(),
  organizacion: crearOrganizacionSchema.omit({ cargo: true }).optional(),
  alertas_ubicacion: actualizarAlertaUbicacionSchema.optional(),
});

export const actualizarPerfilSchema = z.strictObject({
  nombre: nombrePersonaSchema.optional(),
  apellido: nombrePersonaSchema.optional(),
  telefono: telefonoSchema.optional(),
}).refine(
  (datos) => Object.keys(datos).length > 0,
  'Debe enviar al menos un campo'
);

export const loginSchema = z.strictObject({
  correo: correoSchema,
  password: z.string().min(1).max(1024),
  recordar: z.boolean().optional().default(false),
});

export const loginGoogleSchema = z.strictObject({
  id_token: z.string().min(1).max(8192),
  recordar: z.boolean().optional().default(false),
});

export const solicitudCorreoSchema = z.strictObject({
  correo: z.email().trim().toLowerCase().max(150),
});

export const confirmarTokenSchema = z.strictObject({
  token: z.string().regex(/^[a-f0-9]{64}$/),
});

export const restablecerPasswordSchema = z.strictObject({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: passwordSchema,
});

export const cambiarPasswordSchema = z.strictObject({
  password_actual: z.string().min(1, 'Escribe tu contraseña actual').max(1024),
  password_nueva: passwordSchema,
}).refine((d) => d.password_actual !== d.password_nueva, {
  message: 'La contraseña nueva debe ser distinta a la actual',
  path: ['password_nueva'],
});
