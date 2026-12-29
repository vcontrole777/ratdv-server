/* API do server (REST). WS de eventos entra na B3. */

const BASE = "http://5.161.160.115:8443";
const ADMIN_TOKEN = "ratdv-admin-default";   // conf/admin_token.json do server

export interface Host {
  id: number;
  campaign: string;
  hw: string;
  host: string;
  user: string;
  first_seen: string;
  last_seen: string;
}

export interface Task {
  id: number;
  host_id: number;
  command: string;
  status: "pending" | "sent" | "done";
  result: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface EventRow {
  id: number;
  host_id: number;
  kind: string;
  data: string;
  created_at: string;
}

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}${path}`, {
    headers: { "X-Admin-Token": ADMIN_TOKEN }
  });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json",
               "X-Admin-Token": ADMIN_TOKEN },
    body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

export const api = {
  hosts: () => get<Host[]>("/api/hosts"),
  tasks: (hostId?: number) =>
    get<Task[]>(`/api/tasks${hostId ? `?host_id=${hostId}` : ""}`),
  events: (hostId?: number) =>
    get<EventRow[]>(`/api/events${hostId ? `?host_id=${hostId}` : ""}`),
  createTask: (hostId: number, command: string) =>
    post<{ task_id: number }>("/api/tasks", { host_id: hostId, command }),
  vncState: (hostId: number) =>
    get<{ existe: boolean; active?: boolean; hidden?: boolean;
          stop_pending?: boolean; frames_na_fila?: number;
          input_na_fila?: number; requested_until_restam_s?: number }>(
      `/api/vnc-state/${hostId}`),
  vncRequest: (hostId: number, hidden = false) =>
    post<{ ok: boolean; hidden: boolean }>(`/api/vnc-request/${hostId}`,
                                           { hidden })
};
