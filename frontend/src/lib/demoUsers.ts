import * as api from "./api";

export type User = {
  id: string;
  label: string;
  createdAt: number;
  updatedAt: number;
};
const ACTIVE_KEY = "demo_active_user_id";
// Event name so pages can react to user changes
export const DEMO_USER_CHANGED_EVENT = "demo-user-changed";



function toTime(value: string): number {
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : Date.now();
}

function map(dto: api.UserDTO): User {
  return {
    id: dto.client_id,
    label: dto.label,
    createdAt: toTime(dto.created_at),
    updatedAt: toTime(dto.updated_at),
  };
}

export function getActiveUserId(): string | null {
  return localStorage.getItem(ACTIVE_KEY);
}

export function setActiveUserId(id: string) {
  localStorage.setItem(ACTIVE_KEY, id);
  window.dispatchEvent(new CustomEvent(DEMO_USER_CHANGED_EVENT));
}

export async function listDemoUsers(): Promise<User[]> {
  const users = await api.listDemoUsers();
  return users.map(map);
}

export async function createDemoUser(label?: string, idempotencyKey?: string): Promise<User> {
  const created = await api.createDemoUser(label, idempotencyKey);
  const u = map(created);

  // If this is the first user, make it active
  if (!getActiveUserId()) setActiveUserId(u.id);

  window.dispatchEvent(new CustomEvent(DEMO_USER_CHANGED_EVENT));
  return u;
}

export async function renameDemoUser(clientId: string, label: string): Promise<User> {
  const updated = await api.renameDemoUser(clientId, label);
  window.dispatchEvent(new CustomEvent(DEMO_USER_CHANGED_EVENT));
  return map(updated);
}

export async function deleteDemoUser(clientId: string): Promise<void> {
  await api.deleteDemoUser(clientId);

  // If deleting the active user, pick another (or clear)
  const active = getActiveUserId();
  if (active === clientId) {
    localStorage.removeItem(ACTIVE_KEY);
  }

  window.dispatchEvent(new CustomEvent(DEMO_USER_CHANGED_EVENT));
}

/**
 * Ensures there is an active user:
 * - if active id exists and still present on server -> return it
 * - else if any users exist -> pick the newest and set active
 * - else create a new user and set active
 */
let bootstrapUserKey: string | null = null;
function getBootstrapUserKey() {
  if (bootstrapUserKey) return bootstrapUserKey;
  bootstrapUserKey =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? `bootstrap-${crypto.randomUUID()}`
      : `bootstrap-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return bootstrapUserKey;
}

export async function ensureDemoUser(): Promise<User> {
  const users = await listDemoUsers();
  const activeId = getActiveUserId();

  if (activeId) {
    const found = users.find((u) => u.id === activeId);
    if (found) return found;
  }

  if (users.length > 0) {
    setActiveUserId(users[0].id);
    return users[0];
  }

  const created = await createDemoUser("New user", getBootstrapUserKey());
  setActiveUserId(created.id);
  return created;
}
