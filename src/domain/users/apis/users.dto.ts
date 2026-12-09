import { UserRole } from '@/shared/providers/auth/AuthProvider';

interface UserRoleDetail {
  id: string;
  type: UserRole;
  description?: string;
}

interface UserDetail {
  id: string;
  userId: string;
  username: string;
  role: UserRoleDetail;
  email?: string;
}

interface UserSummary {
  id: string;
  userId: string;
  username: string;
  email?: string;
  position?: { name: string };
  groups: { group: { name: string } }[];
}

export type { UserDetail, UserRoleDetail, UserSummary };

export interface Role {
  id: number;
  type: string;
  description?: string;
}
