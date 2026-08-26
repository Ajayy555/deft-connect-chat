const { z } = require('zod');

const sendMessageSchema = z.object({
  type: z.enum(['text', 'image', 'file', 'voice']).optional().default('text'),
  text: z.string().max(4000, 'Message too long').optional(),
}).refine((data) => data.text || data.type !== 'text', {
  message: 'text field is required for text messages',
  path: ['text'],
});

const createGroupSchema = z.object({
  name: z.string().min(2).max(80).trim(),
  members: z.array(z.string().min(1)).min(1, 'At least one member required'),
});

module.exports = { sendMessageSchema, createGroupSchema };
