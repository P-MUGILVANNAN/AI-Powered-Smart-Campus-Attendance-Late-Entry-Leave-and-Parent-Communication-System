export type RoleName =
  | 'SUPER_ADMIN'
  | 'COLLEGE_ADMIN'
  | 'HOD'
  | 'FACULTY'
  | 'CLASS_ADVISOR'
  | 'SECURITY'
  | 'STUDENT'
  | 'PARENT';

export interface AuthUser {
  id: string;
  email: string;
  institutionalId?: string;
  fullName: string;
  role: RoleName;
  additionalRoles: RoleName[];
  institutionId?: string;
  mustChangePassword?: boolean;
  avatarUrl?: string;
  permissions: string[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  pagination?: PaginationMeta;
}

export function getDashboardPathForRole(role?: RoleName): string {
  switch (role) {
    case 'STUDENT':
      return '/student/dashboard';
    case 'FACULTY':
    case 'CLASS_ADVISOR':
      return '/faculty/dashboard';
    case 'SECURITY':
      return '/security/dashboard';
    case 'PARENT':
      return '/parent/dashboard';
    case 'SUPER_ADMIN':
    case 'COLLEGE_ADMIN':
    case 'HOD':
    default:
      return '/admin/dashboard';
  }
}
