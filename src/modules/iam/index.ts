// API Pública del Módulo IAM (Nivel 0) — Gobernado por nexus-architecture-guard
export type { AppRole, UserProfile, RolePermissionSummary } from './domain/entities';
export {
  ROLE_LABELS,
  hasRequiredRole,
  canAssignTargetRole,
  getRolePermissionSummary,
  getInitials,
} from './domain/rules';
export {
  loginSchema,
  registerSchema,
  updateProfileSchema,
  assignUserRoleSchema,
  type LoginInput,
  type RegisterInput,
  type UpdateProfileInput,
  type AssignUserRoleInput,
} from './application/schemas';
export {
  getCurrentUserProfile,
  listDirectoryUsers,
  listUserCertificates,
  type UserCertificateSummary,
} from './infrastructure/queries';
export {
  updateProfileAction,
  switchActiveRoleAction,
  assignUserRoleAction,
  signInWithPasswordAction,
  registerStudentAccountAction,
  signOutAction,
} from './presentation/actions';
export { ProfileViewClient } from './presentation/components/ProfileViewClient';
export { AdminUsersConsoleClient } from './presentation/components/AdminUsersConsoleClient';
