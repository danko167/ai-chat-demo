import axios from "axios";
import { getActiveUserId } from "./demoUsers";

export type ConversationDTO = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

export type ConversationUpdateDTO = { title: string };

export type MessageDTO = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
};

export type SendResponseDTO = {
  user_message: MessageDTO;
  assistant_message: MessageDTO;
};

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost:8000";

const http = axios.create({ baseURL: API_BASE_URL });

function requiresClientId(url?: string) {
  if (!url) return true;
  if (url.startsWith("/health")) return false;
  if (url.startsWith("/settings")) return false;
  if (url.startsWith("/users")) return false;
  return true;
}

http.interceptors.request.use((config) => {
  const url = config.url ?? "";
  if (!requiresClientId(url)) return config;

  const clientId = getActiveUserId();
  if (!clientId) {
    return Promise.reject(new Error("No active demo user. Create/select a user first."));
  }

  config.headers = config.headers ?? {};
  config.headers["X-Client-Id"] = clientId;
  return config;
});

// ---- REST ----

export async function health() {
  const res = await http.get("/health");
  return res.data as { ok: boolean };
}

export async function listConversations() {
  const res = await http.get("/conversations");
  return res.data as ConversationDTO[];
}

export async function createConversation(title?: string, idempotencyKey?: string) {
  const res = await http.post(
    "/conversations",
    { title },
    idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : undefined
  );
  return res.data as ConversationDTO;
}

export async function deleteConversation(conversationId: string) {
  const res = await http.delete(`/conversations/${conversationId}`);
  return res.data as { ok: boolean };
}

export async function listMessages(conversationId: string) {
  const res = await http.get(`/conversations/${conversationId}/messages`);
  return res.data as MessageDTO[];
}

export async function updateConversationTitle(conversationId: string, title: string) {
  const res = await http.put(
    `/conversations/${conversationId}`,
    { title } as ConversationUpdateDTO
  );
  return res.data as ConversationDTO;
}

// ---- Settings ----

export type SettingsDTO = {
  model: string;
  system_prompt: string;
};

export async function getSettings() {
  const res = await http.get("/settings");
  return res.data as SettingsDTO;
}

export async function updateSettings(payload: SettingsDTO) {
  const res = await http.put("/settings", payload);
  return res.data as SettingsDTO;
}

// ---- User management ----

export type UserDTO = {
  client_id: string;
  label: string;
  created_at: string;
  updated_at: string;
};

export async function listDemoUsers() {
  const res = await http.get("/users");
  return res.data as UserDTO[];
}

export async function createDemoUser(label?: string, idempotencyKey?: string) {
  const res = await http.post(
    "/users",
    { label },
    idempotencyKey ? { headers: { "Idempotency-Key": idempotencyKey } } : undefined
  );
  return res.data as UserDTO;
}

export async function renameDemoUser(clientId: string, label: string) {
  const res = await http.put(`/users/${clientId}`, { label });
  return res.data as UserDTO;
}

export async function deleteDemoUser(clientId: string) {
  const res = await http.delete(`/users/${clientId}`);
  return res.data as { ok: boolean };
}

// ---- WebSocket ----

function toWsBaseUrl(httpBaseUrl: string) {
  return httpBaseUrl.replace(/^http/i, "ws");
}

export type WsStatusMsg = { type: "status"; state: "thinking" | "idle" };
export type WsDeltaMsg = { type: "assistant_delta"; delta: string };
export type WsDoneMsg = {
  type: "assistant_done";
  user_message: MessageDTO;
  assistant_message: MessageDTO;
};
export type WsErrorMsg = { type: "error"; message: string };

export type WsServerMessage = WsStatusMsg | WsDeltaMsg | WsDoneMsg | WsErrorMsg;

const wsCache = new Map<string, WebSocket>();

function getWs(clientId: string, conversationId: string): WebSocket {
  const key = `${clientId}:${conversationId}`;
  const existing = wsCache.get(key);
  if (existing && (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)) {
    return existing;
  }

  const wsBase = toWsBaseUrl(API_BASE_URL);
  const url =
    `${wsBase}/ws/chat` +
    `?client_id=${encodeURIComponent(clientId)}` +
    `&conversation_id=${encodeURIComponent(conversationId)}`;

  const ws = new WebSocket(url);

  ws.addEventListener("close", () => {
    wsCache.delete(key);
  });

  wsCache.set(key, ws);
  return ws;
}

function waitForOpen(ws: WebSocket): Promise<void> {
  if (ws.readyState === WebSocket.OPEN) return Promise.resolve();

  if (ws.readyState === WebSocket.CLOSING || ws.readyState === WebSocket.CLOSED) {
    return Promise.reject(new Error("WebSocket is closed."));
  }

  return new Promise((resolve, reject) => {
    const onOpen = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error("WebSocket connection error."));
    };
    const cleanup = () => {
      ws.removeEventListener("open", onOpen);
      ws.removeEventListener("error", onErr);
    };

    ws.addEventListener("open", onOpen);
    ws.addEventListener("error", onErr);
  });
}

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null;
}

function parseWsMessage(data: string): WsServerMessage | null {
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    return null;
  }
  if (!isObj(raw)) return null;

  const t = raw["type"];

  if (t === "status") {
    const state = raw["state"];
    if (state === "thinking" || state === "idle") return { type: "status", state };
    return null;
  }

  if (t === "assistant_delta") {
    const delta = raw["delta"];
    if (typeof delta === "string") return { type: "assistant_delta", delta };
    return null;
  }

  if (t === "assistant_done") {
    const um = raw["user_message"];
    const am = raw["assistant_message"];
    if (!isObj(um) || !isObj(am)) return null;

    const ok = (m: Record<string, unknown>): m is MessageDTO => {
      const role = m["role"];
      return (
        typeof m["id"] === "string" &&
        (role === "user" || role === "assistant" || role === "system") &&
        typeof m["content"] === "string" &&
        typeof m["created_at"] === "string"
      );
    };

    if (!ok(um) || !ok(am)) return null;
    
    return { type: "assistant_done", user_message: um, assistant_message: am };
  }

  if (t === "error") {
    const message = raw["message"];
    if (typeof message === "string") return { type: "error", message };
    return null;
  }

  return null;
}

/**
 * Send over WS and resolve when assistant_done arrives.
 * onEvent is called for status/delta/error/done.
 */
export async function sendWs(
  conversationId: string,
  content: string,
  onEvent?: (evt: WsServerMessage) => void
): Promise<SendResponseDTO> {
  const clientId = getActiveUserId();
  if (!clientId) throw new Error("No active demo user. Create/select a user first.");

  const ws = getWs(clientId, conversationId);
  await waitForOpen(ws);

  return new Promise<SendResponseDTO>((resolve, reject) => {
    const onMessage = (evt: MessageEvent) => {
      const msg = parseWsMessage(String(evt.data));
      if (!msg) {
        cleanup();
        reject(new Error("Invalid WS response JSON"));
        return;
      }

      onEvent?.(msg);

      if (msg.type === "status" || msg.type === "assistant_delta") return;

      if (msg.type === "error") {
        cleanup();
        reject(new Error(msg.message));
        return;
      }

      // msg.type === "assistant_done"
      cleanup();
      resolve({
        user_message: msg.user_message,
        assistant_message: msg.assistant_message,
      });
    };

    const onError = () => {
      cleanup();
      reject(new Error("WebSocket error"));
    };

    const cleanup = () => {
      ws.removeEventListener("message", onMessage);
      ws.removeEventListener("error", onError);
    };

    ws.addEventListener("message", onMessage);
    ws.addEventListener("error", onError);

    ws.send(JSON.stringify({ type: "user_message", content }));
  });
}

// Close one socket
export function closeWs(conversationId: string) {
  const clientId = getActiveUserId();
  if (!clientId) return;

  const key = `${clientId}:${conversationId}`;
  const ws = wsCache.get(key);
  if (ws) {
    try {
      ws.close(1000, "Client switching conversation");
    } finally {
      wsCache.delete(key);
    }
  }
}

// Close all sockets
export function closeAllWs() {
  for (const [key, ws] of wsCache.entries()) {
    try {
      ws.close(1000, "Client closing all sockets");
    } catch {
      // ignore
    } finally {
      wsCache.delete(key);
    }
  }
}
