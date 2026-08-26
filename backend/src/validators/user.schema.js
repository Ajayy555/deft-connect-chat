const { z } = require('zod');

const createUserSchema = z.object({
  name: z.string().min(2, 'Name must be ≥2 chars').max(100, 'Name must be ≤100 chars').trim(),
  email: z.string().email('Invalid email').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be ≥8 chars')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  role: z.enum(['Admin', 'Employee']).optional().default('Employee'),
});

const updateMembersSchema = z.object({
  add: z.array(z.string()).optional().default([]),
  remove: z.array(z.string()).optional().default([]),
});

module.exports = { createUserSchema, updateMembersSchema };
