export type TaxIdType = 1 | 2; // 1 = VKN, 2 = TCKN

export interface AuthUserDto {
  id: string;
  companyId: string;
  companyTitle: string;
  companyTaxNumber: string;
  companyTaxIdType: TaxIdType;
  fullName: string;
  email: string;
  role: 'Admin' | 'Accountant' | 'Viewer' | string;
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
  user: AuthUserDto;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterCompanyRequest {
  taxNumber: string;
  companyTitle: string;
  taxOffice: string;
  address: string;
  district: string;
  city: string;
  firstName?: string | null;
  lastName?: string | null;
  companyEmail?: string | null;
  phone?: string | null;
  adminFullName: string;
  adminEmail: string;
  password: string;
}

export interface CompanyProfileResponse {
  id: string;
  taxNumber: string;
  taxIdType: TaxIdType;
  title: string;
  firstName?: string | null;
  lastName?: string | null;
  taxOffice: string;
  mersisNo?: string | null;
  tradeRegistryNo?: string | null;
  address: string;
  district: string;
  city: string;
  country: string;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  iban?: string | null;
  gibAlias?: string | null;
  createdAtUtc: string;
  updatedAtUtc?: string | null;
}

export interface UpdateCompanyProfileRequest {
  title: string;
  taxOffice: string;
  address: string;
  district: string;
  city: string;
  firstName?: string | null;
  lastName?: string | null;
  mersisNo?: string | null;
  tradeRegistryNo?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  iban?: string | null;
  gibAlias?: string | null;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestampUtc: string;
  checks: Record<string, { status: string; durationMs: number }>;
}

export interface ProblemDetails {
  title?: string;
  status?: number;
  detail?: string;
  errorCode?: string;
  traceId?: string;
}
