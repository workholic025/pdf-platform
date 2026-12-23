const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

/** Extract a human-readable message from a FastAPI / slowapi error body. */
function extractDetail(body: Record<string, unknown>): string {
  const d = body.detail;
  if (typeof d === "string") return d;
  // FastAPI validation error: detail is [{loc, msg, type}, ...]
  if (Array.isArray(d) && d.length > 0) {
    const first = d[0] as { msg?: string };
    return first.msg ?? "Validation error";
  }
  // slowapi rate-limit handler returns {"error": "Rate limit exceeded: X/minute"}
  if (typeof body.error === "string") return body.error;
  // Other non-standard shapes
  if (typeof body.message === "string") return body.message;
  return "Request failed";
}

// ── In-memory access token ────────────────────────────────────────────────────
// Never written to localStorage or cookies — lives only in this module.
let _accessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  _accessToken = token;
}

export function getAccessToken(): string | null {
  return _accessToken;
}

function getToken(): string | null {
  return _accessToken;
}

// ── Core request helper ───────────────────────────────────────────────────────

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const tok = token !== undefined ? token : getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };
  // Only set Content-Type for JSON bodies (not FormData)
  if (!(options.body instanceof FormData) && options.method && options.method !== "GET") {
    headers["Content-Type"] = "application/json";
  }
  if (tok) headers["Authorization"] = `Bearer ${tok}`;

  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",  // always send cookies (HttpOnly refresh token)
  });

  if (res.status === 401) {
    // Try silent token refresh once
    try {
      const { access_token } = await _silentRefresh();
      headers["Authorization"] = `Bearer ${access_token}`;
      const retry = await fetch(`${BASE}${path}`, {
        ...options,
        headers,
        credentials: "include",
      });
      if (!retry.ok) {
        const body = await retry.json().catch(() => null);
        throw new Error(body ? extractDetail(body) : (retry.statusText || "Request failed"));
      }
      if (retry.status === 204) return undefined as T;
      return retry.json();
    } catch (retryErr) {
      // If the retry threw a real error (not just a failed refresh), re-throw it.
      // Otherwise fall through to the original response's error below.
      if (retryErr instanceof Error && retryErr.message !== "Refresh failed") {
        throw retryErr;
      }
    }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body ? extractDetail(body) : (res.statusText || "Request failed"));
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

/** Silent token refresh using HttpOnly cookie — does NOT retry on failure. */
async function _silentRefresh(): Promise<{ access_token: string }> {
  const res = await fetch(`${BASE}/auth/refresh`, {
    method: "POST",
    credentials: "include",
  });
  if (!res.ok) throw new Error("Refresh failed");
  const data = await res.json();
  setAccessToken(data.access_token);
  return data;
}

// ── Auth API ──────────────────────────────────────────────────────────────────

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

  // No body needed — refresh token is in the HttpOnly cookie
  refresh: () =>
    fetch(`${BASE}/auth/refresh`, { method: "POST", credentials: "include" })
      .then(r => {
        if (!r.ok) throw new Error("Refresh failed");
        return r.json() as Promise<{ access_token: string }>;
      }),

  logout: () =>
    fetch(`${BASE}/auth/logout`, {
      method: "POST",
      credentials: "include",
      headers: _accessToken ? { Authorization: `Bearer ${_accessToken}` } : {},
    }).catch(() => {}),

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

  verifyEmail: (token: string) =>
    request<{ message: string }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),

  resendVerification: () =>
    request<{ message: string }>("/auth/resend-verification", {
      method: "POST",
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

  setup2FA: () =>
    request<{ secret: string; uri: string; backup_codes: string[] }>("/auth/2fa/setup", {
      method: "POST",
    }),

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

  validate2FA: (pending_token: string, code: string, backup_code?: string) =>
    request<TokenResponse>("/auth/2fa/validate", {
      method: "POST",
      body: JSON.stringify({ pending_token, code, backup_code }),
    }),

  getUsage: () => request<UsageStats>("/auth/me/usage"),

  getTasks: (limit = 20, offset = 0) =>
    request<TaskRecord[]>(`/auth/me/tasks?limit=${limit}&offset=${offset}`),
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

  /** Report a completed browser-only tool run (slug only — no file data). */
  logToolUse: (tool_type: string, file_size_bytes = 0) =>
    request<void>("/dashboard/log-usage", {
      method: "POST",
      body: JSON.stringify({ tool_type, file_size_bytes }),
    }),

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

export interface TaskRecord {
  task_id: string;
  tool_type: string;
  status: "completed" | "failed" | "processing" | "pending";
  created_at: string;
  expires_at: string;
  download_url: string | null;
  file_size_bytes: number | null;
  metadata: Record<string, unknown> | null;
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
