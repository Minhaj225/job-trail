import { z } from 'zod';
import { STATUSES, JOB_TYPES, SORT_MAP } from '../utils/constants.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const status = z.enum(STATUSES, { error: `Status must be one of: ${STATUSES.join(', ')}` });
const jobType = z.enum(JOB_TYPES, { error: `Job type must be one of: ${JOB_TYPES.join(', ')}` });

/** True only for http(s) URLs. Security: rejects javascript:, data: and similar link schemes. */
function isHttpUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

const jobLink = z
  .string()
  .trim()
  .refine((v) => v === '' || isHttpUrl(v), 'Job link must be a valid http(s) URL');

// ISO date ("2025-01-31") or ISO datetime. One day of slack so a user whose local date is
// ahead of UTC can still pick "today".
const appliedDate = z
  .union([z.iso.date(), z.iso.datetime({ offset: true })], { error: 'Enter a valid date' })
  .transform((v) => new Date(v))
  .refine((d) => d.getTime() <= Date.now() + DAY_MS, 'Applied date cannot be in the future');

const fields = {
  company: z.string().trim().min(1, 'Company is required').max(100, 'Company is too long'),
  role: z.string().trim().min(1, 'Role is required').max(100, 'Role is too long'),
  jobType,
  location: z.string().trim().max(100, 'Location is too long'),
  jobLink,
  appliedDate,
  notes: z.string().max(1000, 'Notes must be at most 1000 characters'),
};

export const createSchema = z.strictObject({
  company: fields.company,
  role: fields.role,
  status: status.optional(),
  jobType: fields.jobType.optional(),
  location: fields.location.optional(),
  jobLink: fields.jobLink.optional(),
  appliedDate: fields.appliedDate.optional(),
  notes: fields.notes.optional(),
});

// `status` is accepted by the shape only so we can reject it with a helpful message.
export const updateSchema = z
  .strictObject({
    company: fields.company.optional(),
    role: fields.role.optional(),
    jobType: fields.jobType.optional(),
    location: fields.location.optional(),
    jobLink: fields.jobLink.optional(),
    appliedDate: fields.appliedDate.optional(),
    notes: fields.notes.optional(),
    status: z.unknown().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status !== undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['status'],
        message: 'Use PATCH /applications/:id/status to change status',
      });
    } else if (Object.keys(data).length === 0) {
      ctx.addIssue({ code: 'custom', message: 'At least one field is required' });
    }
  });

export const statusSchema = z.strictObject({ status });

export const idParamSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id'),
});

export const listQuerySchema = z.object({
  search: z.string().max(100, 'Search is too long').optional(),
  status: status.optional(),
  jobType: jobType.optional(),
  sort: z.enum(Object.keys(SORT_MAP)).default('updated_desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
