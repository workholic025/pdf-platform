const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export interface UserOut {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  plan_tier: string;
  is_active: boolean;
  is_verified: boolean;
  auth_provider: string;
  totp_enabled: boolean;
  preferred_language: string;
  processing_region: string;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string | null;
  token_type: string;
  totp_required: boolean;
  pending_token: string | null;
  user: UserOut | null;
}

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("doxpdf_token");
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const tok = token ?? getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (tok) headers["Authorization"] = `Bearer ${tok}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail ?? "Request failed");
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const authApi = {
  register: (email: string, password: string, full_name?: string) =>
    request<TokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password, full_name }),
    }),

  login: (email: string, password: string) =>
    request<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  googleAuth: (id_token: string) =>
    request<TokenResponse>("/auth/google", {
      method: "POST",
      body: JSON.stringify({ id_token }),
    }),

  refresh: (refresh_token: string) =>
    request<{ access_token: string }>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token }),
    }),

  logout: (refresh_token: string) =>
    request<void>("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refresh_token }),
    }),

  forgotPassword: (email: string) =>
    request<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, new_password: string) =>
    request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, new_password }),
    }),

  getMe: () => request<UserOut>("/auth/me"),

  changePassword: (current_password: string, new_password: string) =>
    request<{ message: string }>("/auth/me/password", {
      method: "PATCH",
      body: JSON.stringify({ current_password, new_password }),
    }),

  getSessions: () => request<SessionOut[]>("/auth/me/sessions"),

  deleteSession: (id: string) =>
    request<void>(`/auth/me/sessions/${id}`, { method: "DELETE" }),

  setup2FA: () => request<{ secret: string; uri: string }>("/auth/2fa/setup", { method: "POST" }),

  verify2FA: (code: string) =>
    request<{ message: string }>("/auth/2fa/verify", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),

  disable2FA: (code: string, password: string) =>
    request<{ message: string }>("/auth/2fa/disable", {
      method: "POST",
      body: JSON.stringify({ code, password }),
    }),

  validate2FA: (pending_token: string, code: string) =>
    request<TokenResponse>("/auth/2fa/validate", {
      method: "POST",
      body: JSON.stringify({ pending_token, code }),
    }),

  getUsage: () => request<UsageStats>("/auth/me/usage"),
};

export const dashApi = {
  getProfile: () => request<UserOut>("/dashboard/profile"),

  updateProfile: (data: Partial<UserOut>) =>
    request<UserOut>("/dashboard/profile", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  deleteAccount: () => request<void>("/dashboard/profile", { method: "DELETE" }),

  getPreferences: () => request<Preferences>("/dashboard/preferences"),

  updatePreferences: (data: Partial<Preferences>) =>
    request<Preferences>("/dashboard/preferences", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  getActivity: (limit = 20) => request<ActivityLog[]>(`/dashboard/activity?limit=${limit}`),

  getTeams: () => request<Team[]>("/dashboard/teams"),
  createTeam: (name: string, description?: string) =>
    request<Team>("/dashboard/teams", { method: "POST", body: JSON.stringify({ name, description }) }),
  deleteTeam: (id: string) => request<void>(`/dashboard/teams/${id}`, { method: "DELETE" }),
  getMembers: (teamId: string) => request<TeamMember[]>(`/dashboard/teams/${teamId}/members`),
  inviteMember: (teamId: string, email: string, role = "member") =>
    request<{ message: string }>(`/dashboard/teams/${teamId}/members`, {
      method: "POST",
      body: JSON.stringify({ email, role }),
    }),
  removeMember: (teamId: string, memberId: string) =>
    request<void>(`/dashboard/teams/${teamId}/members/${memberId}`, { method: "DELETE" }),

  getSignatures: () => request<SignatureItem[]>("/dashboard/signatures"),
  createSignature: (data: SignatureCreate) =>
    request<SignatureItem>("/dashboard/signatures", { method: "POST", body: JSON.stringify(data) }),
  deleteSignature: (id: string) => request<void>(`/dashboard/signatures/${id}`, { method: "DELETE" }),

  getSigRequests: (folder = "sent") =>
    request<SigRequest[]>(`/dashboard/signature-requests?folder=${folder}`),
  createSigRequest: (data: SigRequestCreate) =>
    request<SigRequest>("/dashboard/signature-requests", { method: "POST", body: JSON.stringify(data) }),
  cancelSigRequest: (id: string) =>
    request<void>(`/dashboard/signature-requests/${id}`, { method: "DELETE" }),

  getTemplates: () => request<Template[]>("/dashboard/signature-templates"),
  createTemplate: (data: { name: string; description?: string; fields?: object }) =>
    request<Template>("/dashboard/signature-templates", { method: "POST", body: JSON.stringify(data) }),
  deleteTemplate: (id: string) =>
    request<void>(`/dashboard/signature-templates/${id}`, { method: "DELETE" }),

  getContacts: () => request<Contact[]>("/dashboard/contacts"),
  createContact: (data: ContactCreate) =>
    request<Contact>("/dashboard/contacts", { method: "POST", body: JSON.stringify(data) }),
  deleteContact: (id: string) => request<void>(`/dashboard/contacts/${id}`, { method: "DELETE" }),

  getBillingProfile: () => request<BillingProfile>("/dashboard/billing/profile"),
  updateBillingProfile: (data: Partial<BillingProfile>) =>
    request<BillingProfile>("/dashboard/billing/profile", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  getInvoices: () => request<Invoice[]>("/dashboard/billing/invoices"),

  getWorkflows: () => request<Workflow[]>("/dashboard/workflows"),
  createWorkflow: (name: string, steps: object[]) =>
    request<Workflow>("/dashboard/workflows", { method: "POST", body: JSON.stringify({ name, steps }) }),
  deleteWorkflow: (id: string) => request<void>(`/dashboard/workflows/${id}`, { method: "DELETE" }),
};

// ── Type definitions ──────────────────────────────────────────────────────────

export interface SessionOut {
  id: string;
  ip_address: string;
  user_agent: string;
  created_at: string;
  last_used_at: string;
  expires_at: string;
}

export interface UsageStats {
  total_tasks: number;
  tasks_by_tool: Record<string, number>;
  plan_tier: string;
  max_file_mb: number;
  max_batch_files: number;
  daily_tasks_limit: string;
}

export interface Preferences {
  compression_quality: string;
  ocr_language: string;
  auto_purge_days: number;
  email_notifications: boolean;
  signature_reminder_days: number;
}

export interface ActivityLog {
  id: string;
  action: string;
  description: string;
  ip_address: string;
  created_at: string;
}

export interface Team {
  id: string;
  name: string;
  description: string | null;
  plan_tier: string;
  created_at: string;
}

export interface TeamMember {
  id: string;
  user_id: string | null;
  invited_email: string;
  role: string;
  status: string;
  joined_at: string;
}

export interface SignatureItem {
  id: string;
  sig_type: string;
  data: string;
  name: string | null;
  is_default: boolean;
  created_at: string;
}

export interface SignatureCreate {
  sig_type: string;
  data: string;
  name?: string;
  is_default?: boolean;
}

export interface SigRequest {
  id: string;
  title: string;
  document_name: string;
  status: string;
  recipients_json: object[];
  message: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface SigRequestCreate {
  title: string;
  document_name: string;
  recipients: object[];
  message?: string;
  due_date?: string;
}

export interface Template {
  id: string;
  name: string;
  description: string | null;
  fields_json: object;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: string;
  email: string;
  name: string;
  company: string | null;
  phone: string | null;
  created_at: string;
}

export interface ContactCreate {
  email: string;
  name: string;
  company?: string;
  phone?: string;
}

export interface BillingProfile {
  company_name: string | null;
  tax_id: string | null;
  address: string | null;
  billing_email: string | null;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  amount: number;
  currency: string;
  status: string;
  description: string;
  paid_at: string | null;
  created_at: string;
}

export interface Workflow {
  id: string;
  name: string;
  steps: object[];
  created_at: string;
  updated_at: string;
}
