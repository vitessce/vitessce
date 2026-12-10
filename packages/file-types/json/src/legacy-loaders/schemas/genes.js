import { z } from 'zod';

export const genesSchema = z.record(z.string(), z.object({
  max: z.number(),
  cells: z.record(z.string(), z.number()),
}));
