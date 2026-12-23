export type UserRole = "admin" | "educatore" | "viewer";

export interface AuthSession {
  token: string;
  username: string;
  role: UserRole;
  ai_enabled: boolean;
  must_change_password: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
  device_id?: string;
}

export interface LoginResponse {
  token: string;
  role: UserRole;
  ai_enabled: boolean;
  username: string;
  must_change_password?: boolean;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export interface OperatorSummary {
  username: string;
  role: UserRole;
}

export interface UserResponse {
  username: string;
  role: UserRole;
  ai_enabled: boolean;
  is_default: boolean;
  token_version: number;
  created_at: string;
  updated_at: string;
}

export interface UserCreateRequest {
  username: string;
  password: string;
  confirm_password: string;
  role: UserRole;
  ai_enabled: boolean;
  must_change_password?: boolean;
}

export interface ResetUserPasswordResponse {
  username: string;
  temporary_password: string;
  must_change_password: boolean;
}

export interface UserUpdateRequest {
  password?: string;
  confirm_password?: string;
  role?: UserRole;
  ai_enabled?: boolean;
}

export interface LicenseStatus {
  valid: boolean;
  status?: string;
  mode?: string;
  trial?: boolean;
  expires_at?: string | null;
  days_remaining?: number | null;
  offline_grace?: boolean;
  offline_grace_until?: string | null;
  instance_id?: string;
  customer_name?: string | null;
  message?: string | null;
  reason?: string | null;
}

export interface LicenseServerInfo {
  server_url?: string | null;
  configured?: boolean;
  reachable?: boolean;
  instance_id?: string | null;
  detail?: string | null;
}
