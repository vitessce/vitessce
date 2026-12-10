import { z } from 'zod';

export const moleculesSchema = z.record(z.string(),
  z.array(
    // XY coordinate
    z.array(z.number()).length(2),
  ));
