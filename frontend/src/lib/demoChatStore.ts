import * as api from "./api";

export type Conversation = {
  id: string;
  userId: string;
  title: string;
  updatedAt: number;
};

export type Msg = {
  id: string;
  userId: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  content: string;
  ts: number;
};

function toTime(value: string): number {
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : Date.now();
}

function mapConversation(dto: api.ConversationDTO, userId: string): Conversation {
  return {
    id: dto.id,
    userId,
    title: dto.title,
    updatedAt: toTime(dto.updated_at),
  };
}

function mapMessage(dto: api.MessageDTO, userId: string, conversationId: string): Msg {
  return {
    id: dto.id,
    userId,
    conversationId,
    role: dto.role,
    content: dto.content,
    ts: toTime(dto.created_at),
  };
}

export async function listConversations(userId: string): Promise<Conversation[]> {
  const convs = await api.listConversations();
  return convs.map((c) => mapConversation(c, userId));
}

export async function createConversation(
  userId: string,
  title?: string,
  idempotencyKey?: string
): Promise<Conversation> {
  const created = await api.createConversation(title, idempotencyKey);
  return mapConversation(created, userId);
}

export async function listMessages(userId: string, conversationId: string): Promise<Msg[]> {
  const msgs = await api.listMessages(conversationId);
  return msgs.map((m) => mapMessage(m, userId, conversationId));
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await api.deleteConversation(conversationId);
}

export async function sendMessage(
  userId: string,
  conversationId: string,
  content: string,
  onEvent?: (evt: api.WsServerMessage) => void
): Promise<{ userMsg: Msg; assistantMsg: Msg }> {
  const res = await api.sendWs(conversationId, content, onEvent);

  return {
    userMsg: mapMessage(res.user_message, userId, conversationId),
    assistantMsg: mapMessage(res.assistant_message, userId, conversationId),
  };
}

export async function renameConversation(
  userId: string,
  conversationId: string,
  title: string
): Promise<Conversation> {
  const updated = await api.updateConversationTitle(conversationId, title);
  return mapConversation(updated, userId);
}
