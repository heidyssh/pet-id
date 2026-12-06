import { z } from 'zod';

export const solicitarVinculoSchema = z.strictObject({
  codigo: z.string().trim().regex(/^(?:CLIN-?)?[A-F0-9]{16}$/i, 'Código privado inválido'),
});

export const responderVinculoSchema = z.strictObject({
  decision: z.enum(['aprobar', 'rechazar']),
});
