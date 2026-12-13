import { z } from 'zod';
import { catalogEntityIdSchema } from './catalog.js';
import { teachingPermissionItemSchema } from './teacher-application.js';

export const TEACHING_PERMISSION_ERROR_CODES = {
  TEACHER_NOT_FOUND: 'TEACHER_NOT_FOUND',
  TEACHER_NOT_APPROVED: 'TEACHER_NOT_APPROVED',
  TEACHING_PERMISSION_ALREADY_EXISTS: 'TEACHING_PERMISSION_ALREADY_EXISTS',
  TEACHING_PERMISSION_NOT_FOUND: 'TEACHING_PERMISSION_NOT_FOUND',
  INVALID_CATALOG_SELECTION: 'INVALID_CATALOG_SELECTION',
} as const;

export type TeachingPermissionErrorCode =
  (typeof TEACHING_PERMISSION_ERROR_CODES)[keyof typeof TEACHING_PERMISSION_ERROR_CODES];

export const grantTeachingPermissionInputSchema = z.object({
  subjectId: catalogEntityIdSchema,
  gradeId: catalogEntityIdSchema,
});
export type GrantTeachingPermissionInput = z.infer<
  typeof grantTeachingPermissionInputSchema
>;

export const adminApprovedTeacherSummarySchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  phone: z.string().nullable(),
  approvedAt: z.string().nullable(),
  permissionsCount: z.number().int().nonnegative(),
});
export type AdminApprovedTeacherSummary = z.infer<
  typeof adminApprovedTeacherSummarySchema
>;

export const adminApprovedTeacherListResponseSchema = z.object({
  teachers: z.array(adminApprovedTeacherSummarySchema),
});
export type AdminApprovedTeacherListResponse = z.infer<
  typeof adminApprovedTeacherListResponseSchema
>;

export const adminTeacherPermissionsResponseSchema = z.object({
  teacher: adminApprovedTeacherSummarySchema,
  permissions: z.array(teachingPermissionItemSchema),
});
export type AdminTeacherPermissionsResponse = z.infer<
  typeof adminTeacherPermissionsResponseSchema
>;

export const grantTeachingPermissionResponseSchema = z.object({
  permission: teachingPermissionItemSchema,
  permissions: z.array(teachingPermissionItemSchema),
});
export type GrantTeachingPermissionResponse = z.infer<
  typeof grantTeachingPermissionResponseSchema
>;

export const revokeTeachingPermissionResponseSchema = z.object({
  revokedPermissionId: z.uuid(),
  permissions: z.array(teachingPermissionItemSchema),
});
export type RevokeTeachingPermissionResponse = z.infer<
  typeof revokeTeachingPermissionResponseSchema
>;
