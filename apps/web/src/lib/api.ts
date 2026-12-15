import type {
  CreateEventInput,
  CreateEventResponse,
  PublicEvent,
} from "@mosaik/shared";

export interface ApiIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly issues: ApiIssue[];

  constructor(status: number, code: string, issues: ApiIssue[] = []) {
    super(code);
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

// Appelé uniquement dans le navigateur (effets, gestionnaires d'événements).
export function apiBase(): string {
  const fromEnv = process.env.NEXT_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return `${window.location.protocol}//${window.location.hostname}:4000`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}${path}`, init);
  } catch {
    throw new ApiError(0, "NETWORK_ERROR");
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error ?? "UNKNOWN_ERROR",
      data?.issues ?? [],
    );
  }
  return data as T;
}

export function createEvent(input: CreateEventInput) {
  return request<CreateEventResponse>("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function fetchEvent(slug: string) {
  return request<PublicEvent>(`/api/events/${encodeURIComponent(slug)}`);
}

export function checkAdminAccess(slug: string, token: string) {
  return request<{ ok: true }>(
    `/api/events/${encodeURIComponent(slug)}/access`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
}
