import { z } from 'zod';

export const MAX_INT = 2147483647;

/** Integer >= 1 that fits a PostgreSQL INTEGER column. */
export const positiveInt = () =>
  z
    .number()
    .min(1, 'Must be at least 1')
    .max(MAX_INT, `Must be at most ${MAX_INT}`)
    .refine((v) => Number.isInteger(v), 'Must be an integer');

/** Validates a numeric `:id` path parameter (arrives as a string). */
export const idParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d{0,9}$/, 'Must be a positive integer')
    .refine((v) => Number(v) <= MAX_INT, 'Must be a positive integer'),
});
