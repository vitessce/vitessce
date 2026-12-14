import { z } from 'zod';

const coordSchema = z.array(z.number()).length(2);

export const cellsSchema = z.record(z.string(),
  z.object({
    xy: coordSchema,
    genes: z.record(z.string(), z.number()),
    factors: z.record(z.string(), z.string()),
    poly: z.array(coordSchema),
    mappings: z.record(z.string(), coordSchema),
  }).strict().partial());
