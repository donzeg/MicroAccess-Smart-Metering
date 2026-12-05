export type AuthRole = 'management' | 'customer' | 'portal_staff';

export interface AuthUser {
  sub: string;
  role: AuthRole;
  customerId?: string;
  sessionVersion?: string;
}
