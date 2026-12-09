import { z } from 'zod';

/**
 * What a customer submits. Phone is optional: email is enough for sales to
 * reply, and fewer required fields means fewer abandoned forms.
 */
export const enquiryInputSchema = z.object({
  productId: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1, 'Please enter your name').max(100),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address').max(254),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[+()\d\s-]*$/, 'Please enter a valid phone number')
    .optional()
    .transform((v) => (v ? v : undefined)),
  message: z.string().trim().max(2000).optional().transform((v) => (v ? v : undefined)),
});

export type EnquiryInput = z.infer<typeof enquiryInputSchema>;
