import { useEffect, useMemo, useRef, useState } from "react";
import {
  Paper,
  Stack,
  Group,
  Text,
  Textarea,
  ActionIcon,
  Divider,
  ScrollArea,
  Box,
  Button,
  ThemeIcon,
  Loader,
  Menu,
  Select,
  Grid,
  Center,
} from "@mantine/core";
import {
  IconSend2,
  IconMessagePlus,
  IconMessages,
  IconDots,
  IconTrash,
  IconUser,
  IconUserPlus,
  IconChevronDown,
  IconCheck,
  IconEdit,
} from "@tabler/icons-react";
import { MarkdownRenderer } from "../components/MarkdownRenderer";
import { RenameConversationModal } from "../components/modals/RenameConversationModal";

import {
  DEMO_USER_CHANGED_EVENT,
  createDemoUser,
  ensureDemoUser,
  listDemoUsers,
  setActiveUserId,
  type User,
} from "../lib/demoUsers";

import type { Conversation, Msg } from "../lib/demoChatStore";
import {
  listConversations,
  createConversation,
  listMessages,
  deleteConversation,
  sendMessage,
  renameConversation,
} from "../lib/demoChatStore";

import { closeAllWs, closeWs, type WsServerMessage } from "../lib/api";

// Generate a title from the first user message in a conversation
function autoTitleFromPrompt(prompt: string) {
  return prompt
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 8)
    .join(" ")
    .replace(/[.,!?]$/, "");
}

function Bubble({
  role,
  content,
  isStreaming,
}: {
  role: Msg["role"];
  content: string;
  isStreaming?: boolean;
}) {
  const isUser = role === "user";
  return (
    <Group justify={isUser ? "flex-end" : "flex-start"} align="flex-start">
      <Paper
        radius="lg"
        p="xs"
        shadow="sm"
        maw="82%"
        withBorder
        style={{
          background: isUser
            ? "linear-gradient(180deg, var(--mantine-color-teal-4), var(--mantine-color-green-7))"
            : "var(--mantine-color-gray-0)",
          color: isUser ? "white" : "var(--mantine-color-text)",
          borderColor: isUser ? "transparent" : "var(--mantine-color-gray-3)",
        }}
      >
        {isUser ? (
          <Text size="sm" style={{ whiteSpace: "pre-wrap", lineHeight: 1.45 }}>
            {content}
          </Text>
        ) : isStreaming ? (
          // stream-safe: show as plain text while tokens come in
          <Text size="sm" style={{ whiteSpace: "pre-wrap", lineHeight: 1.45 }}>
            {content}
          </Text>
        ) : (
          // final render: Markdown + code highlighting + copy button
          <MarkdownRenderer content={content} />
        )}
      </Paper>
    </Group>
  );
}

function ConversationRow({
  conv,
  active,
  onClick,
  onRename,
  onDelete,
}: {
  conv: Conversation;
  active: boolean;
  onClick: () => void;
  onRename: () => void;
  onDelete: () => void;
}) {
  return (
    <Box
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      style={{
        width: "100%",
        padding: "10px 10px",
        borderRadius: 12,
        cursor: "pointer",
        background: active ? "var(--mantine-color-teal-0)" : "transparent",
        border: active
          ? "1px solid var(--mantine-color-teal-2)"
          : "1px solid transparent",
      }}
    >
      <Group gap="sm" wrap="nowrap" align="center" justify="space-between">
        <Group gap="sm" wrap="nowrap" align="center" style={{ minWidth: 0 }}>
          <ThemeIcon variant={active ? "filled" : "light"} radius="md" color="teal">
            <IconMessages size={16} />
          </ThemeIcon>

          <Box style={{ minWidth: 0 }}>
            <Text fw={700} size="sm" truncate>
              {conv.title}
            </Text>
            <Text size="xs" c="dimmed">
              {new Date(conv.updatedAt).toLocaleString()}
            </Text>
          </Box>
        </Group>

        <Menu withinPortal position="bottom-end" radius="md" withArrow>
          <Menu.Target>
            <ActionIcon
              component="button"
              type="button"
              variant="subtle"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation(); // don’t trigger row click
              }}
              aria-label="Conversation actions"
              color="teal"
            >
              <IconDots size={16} />
            </ActionIcon>
          </Menu.Target>

          <Menu.Dropdown>
            <Menu.Item
              color="orange"
              leftSection={<IconEdit size={14} />}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onRename();
              }}
            >
              Rename
            </Menu.Item>

            <Menu.Divider />

            <Menu.Item
              color="red"
              leftSection={<IconTrash size={14} />}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDelete();
              }}
            >
              Delete
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Group>
    </Box>
  );
}

export default function Home() {
  const [users, setUsers] = useState<User[]>([]);
  const [activeUser, setActiveUser] = useState<User | null>(null);
  const userId = activeUser?.id ?? null;

  const [loadingConvs, setLoadingConvs] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  // Rename modal
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameConversationId, setRenameConversationId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");

  const [thinking, setThinking] = useState(false);
  const [sending, setSending] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);

  // streaming placeholder assistant message id
  const streamingIdRef = useRef<string | null>(null);

  // track previous conversation for socket cleanup
  const prevConvRef = useRef<string | null>(null);

  // Stable idempotency key for the "bootstrap conversation on empty list" case
  const bootstrapConvKeyRef = useRef<string>("");
  if (!bootstrapConvKeyRef.current) {
    bootstrapConvKeyRef.current =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `bootstrap-${crypto.randomUUID()}`
        : `bootstrap-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  // --------- Bootstrap users on first mount ----------
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const u = await ensureDemoUser();
      const all = await listDemoUsers();
      if (cancelled) return;

      setActiveUser(u);
      setUsers(all);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // React to demo user switching (from Admin or Home)
  useEffect(() => {
    let cancelled = false;

    const onUserChange = () => {
      (async () => {
        const u = await ensureDemoUser();
        const all = await listDemoUsers();
        if (cancelled) return;

        setActiveUser(u);
        setUsers(all);
      })();
    };

    window.addEventListener(DEMO_USER_CHANGED_EVENT, onUserChange);
    return () => {
      cancelled = true;
      window.removeEventListener(DEMO_USER_CHANGED_EVENT, onUserChange);
    };
  }, []);

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) || null,
    [conversations, activeConversationId]
  );

  const renameConversationObj = useMemo(() => {
    if (!renameConversationId) return null;
    return conversations.find((c) => c.id === renameConversationId) ?? null;
  }, [renameConversationId, conversations]);

  function openRename(conv: Conversation) {
    setRenameConversationId(conv.id);
    setRenameValue(conv.title);
    setRenameOpen(true);
  }

  function closeRename() {
    setRenameOpen(false);
    setRenameConversationId(null);
    setRenameValue("");
  }

  async function confirmRename() {
    if (!userId) return;
    if (!renameConversationId) return;

    const next = renameValue.trim();
    if (!next) return;

    await renameConversation(userId, renameConversationId, next);
    await refreshConversations(renameConversationId);
    closeRename();
  }

  async function refreshConversations(selectId?: string | null) {
    if (!userId) return;

    setLoadingConvs(true);

    const convs = await listConversations(userId);

    if (convs.length === 0) {
      // create exactly one bootstrap conversation even in StrictMode
      const created = await createConversation(userId, "New chat", bootstrapConvKeyRef.current);
      const next = await listConversations(userId);
      setConversations(next);
      setActiveConversationId(created.id);
      setLoadingConvs(false);
      return;
    }

    setConversations(convs);

    const preferred = selectId ?? activeConversationId ?? convs[0].id;
    const exists = convs.some((c) => c.id === preferred);
    setActiveConversationId(exists ? preferred : convs[0].id);

    setLoadingConvs(false);
  }

  // switching users: clear UI and close all sockets
  useEffect(() => {
    if (!userId) return;

    closeAllWs();

    setThinking(false);
    setSending(false);
    streamingIdRef.current = null;

    setMessages([]);
    setActiveConversationId(null);

    void refreshConversations(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  // Close previous conversation socket when switching conv
  useEffect(() => {
    const prev = prevConvRef.current;
    if (prev && prev !== activeConversationId) {
      closeWs(prev);
    }
    prevConvRef.current = activeConversationId;
  }, [activeConversationId]);

  // Load messages when conversation changes
  useEffect(() => {
    if (!userId) return;
    if (!activeConversationId) return;

    let cancelled = false;

    (async () => {
      setLoadingMsgs(true);

      try {
        const msgs = await listMessages(userId, activeConversationId);
        if (cancelled) return;

        setMessages(msgs);
      } finally {
        if (!cancelled) setLoadingMsgs(false);
      }

      // reset streaming UI when you switch conversations
      setThinking(false);
      setSending(false);
      streamingIdRef.current = null;

      setTimeout(() => {
        const vp = viewportRef.current;
        if (vp) vp.scrollTo({ top: vp.scrollHeight, behavior: "instant" as ScrollBehavior });
      }, 0);
    })();

    return () => {
      cancelled = true;
    };
  }, [userId, activeConversationId]);

  // auto-scroll on new messages OR streamed deltas
  const lastMessageContent = messages[messages.length - 1]?.content;

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;

    // rAF helps because React/Mantine may not have painted yet on streaming updates
    requestAnimationFrame(() => {
      vp.scrollTo({ top: vp.scrollHeight, behavior: "smooth" });
    });
  }, [messages.length, lastMessageContent]);

  async function newChat() {
    if (!userId) return;
    const conv = await createConversation(userId, "New chat");
    await refreshConversations(conv.id);
  }

  async function removeConversation(conversationId: string) {
    if (!userId) return;
    closeWs(conversationId);
    await deleteConversation(conversationId);
    await refreshConversations(null);
  }

  function onWsEvent(evt: WsServerMessage) {
    if (evt.type === "status") {
      setThinking(evt.state === "thinking");
      return;
    }

    if (evt.type === "assistant_delta") {
      setThinking(false); // hide the thinking indicator once tokens start
      const sid = streamingIdRef.current;
      if (!sid) return;

      setMessages((prev) =>
        prev.map((m) => (m.id === sid ? { ...m, content: m.content + evt.delta } : m))
      );

      requestAnimationFrame(() => {
        const vp = viewportRef.current;
        if (vp) vp.scrollTo({ top: vp.scrollHeight, behavior: "auto" });
      });

      return;
    }

    if (evt.type === "error") {
      // We'll also handle errors in catch; this is just a UI signal.
      setThinking(false);
      return;
    }
  }

  async function send() {
    if (!userId) return;

    const text = input.trim();
    if (!text || !activeConversationId || sending) return;

    const convId = activeConversationId;

    // Compute BEFORE optimistic setMessages
    const isFirstUserMessage = messages.length === 0;
    const convTitleAtSend = activeConv?.title ?? "";

    setSending(true);
    setInput("");
    setThinking(true);

    const tempUserId = "temp-user-" + Date.now();
    const tempAsstId = "temp-asst-" + Date.now();
    streamingIdRef.current = tempAsstId;

    // optimistic: add user + placeholder assistant
    setMessages((m) => [
      ...m,
      {
        id: tempUserId,
        userId,
        conversationId: convId,
        role: "user",
        content: text,
        ts: Date.now(),
      },
      {
        id: tempAsstId,
        userId,
        conversationId: convId,
        role: "assistant",
        content: "",
        ts: Date.now(),
      },
    ]);

    try {
      const { userMsg, assistantMsg } = await sendMessage(userId, convId, text, onWsEvent);

      streamingIdRef.current = null;
      setThinking(false);
      setSending(false);

      // Replace temps with DB messages (final authoritative)
      setMessages((prev) => {
        const withoutTemps = prev.filter((x) => x.id !== tempUserId && x.id !== tempAsstId);
        return [...withoutTemps, userMsg, assistantMsg];
      });

      await refreshConversations(convId);

      // Auto-rename after first message (only if still default title)
      if (isFirstUserMessage && convTitleAtSend === "New chat") {
        const nextTitle = autoTitleFromPrompt(text);
        if (nextTitle) {
          try {
            await renameConversation(userId, convId, nextTitle);
            await refreshConversations(convId);
          } catch {
            // non-fatal
          }
        }
      }
    } catch (e) {
      streamingIdRef.current = null;
      setThinking(false);
      setSending(false);

      setMessages((prev) => prev.filter((x) => x.id !== tempUserId && x.id !== tempAsstId));
      setMessages((prev) => [
        ...prev,
        {
          id: "err-" + Date.now(),
          userId,
          conversationId: convId,
          role: "assistant",
          content: `Request failed.\n\n${e instanceof Error ? e.message : String(e)}`,
          ts: Date.now(),
        },
      ]);
    }
  }

  return (
    <Stack gap="sm">
      {/* Rename conversation modal */}
      <RenameConversationModal
        opened={renameOpen}
        conversation={renameConversationObj}
        value={renameValue}
        onChangeValue={setRenameValue}
        onClose={closeRename}
        onConfirm={() => void confirmRename()}
      />

      <Group justify="right" align="center">
        <Select
          size="xs"
          value={userId ?? undefined}
          onChange={(value) => {
            if (value) setActiveUserId(value);
          }}
          data={users.map((u) => ({
            value: u.id,
            label: u.label,
          }))}
          radius="lg"
          w={180}
          nothingFoundMessage="No users"
          aria-label="Select active user"
          leftSection={
            <ThemeIcon radius="xl" color="teal" variant="light" size="sm">
              <IconUser size={14} />
            </ThemeIcon>
          }
          rightSection={<IconChevronDown size={18} color="var(--mantine-color-teal-7)" />}
          renderOption={({ option, checked }) => (
            <Group justify="space-between" w="100%">
              <Text fw={400} size="sm">
                {option.label}
              </Text>
              {checked && <IconCheck size={18} style={{ color: "var(--mantine-color-teal-7)" }} />}
            </Group>
          )}
          checkIconPosition="right"
          comboboxProps={{ shadow: "md" }}
          disabled={!activeUser}
        />

        <Button
          variant="light"
          color="violet"
          size="xs"
          onClick={async () => {
            await createDemoUser();
            const u = await ensureDemoUser();
            const all = await listDemoUsers();
            setActiveUser(u);
            setUsers(all);
          }}
          radius="md"
          leftSection={<IconUserPlus size={18} />}
        >
          New user
        </Button>
      </Group>

      <Paper withBorder radius="md" p="sm">
        <Grid gutter="md" align="stretch">
          {/* Sidebar */}
          <Grid.Col span={{ base: 12, md: 4, lg: 3 }}>
            <Stack
              gap="sm"
              h="100%"
              style={{
                borderRight: "1px solid var(--mantine-color-gray-3)",
              }}
            >
              <Group justify="space-between" mr="sm">
                <Text fw={600}>History</Text>
                <Button
                  size="xs"
                  leftSection={<IconMessagePlus size={16} />}
                  onClick={() => void newChat()}
                  color="teal"
                  radius="md"
                  disabled={!userId}
                >
                  New chat
                </Button>
              </Group>

              <Divider mr="sm" />

              {loadingConvs ? (
                <Group justify="center" py="xl">
                  <Loader size="sm" color="teal" />
                </Group>
              ) : (
                <ScrollArea h={450} offsetScrollbars scrollbarSize={6}>
                  <Stack gap={6} pr="sm">
                    {conversations.map((c) => (
                      <ConversationRow
                        key={c.id}
                        conv={c}
                        active={c.id === activeConversationId}
                        onClick={() => setActiveConversationId(c.id)}
                        onRename={() => openRename(c)}
                        onDelete={() => void removeConversation(c.id)}
                      />
                    ))}
                  </Stack>
                </ScrollArea>
              )}
            </Stack>
          </Grid.Col>

          {/* Main chat */}
          <Grid.Col span={{ base: 12, md: 8, lg: 9 }}>
            <Stack gap="xs" h="100%">
              <Group justify="space-between" wrap="wrap">
                <Box style={{ minWidth: 0 }}>
                  <Text fw={600} truncate>
                    {activeConv?.title ?? "—"}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {activeConv ? `Updated ${new Date(activeConv.updatedAt).toLocaleString()}` : ""}
                  </Text>
                </Box>
              </Group>

              <Divider />

              <ScrollArea h={360} viewportRef={viewportRef} offsetScrollbars scrollbarSize={6}>
                {loadingMsgs ? (
                  <Group justify="center" py="xl">
                    <Loader size="sm" color="teal" />
                  </Group>
                ) : messages.length === 0 ? (
                  <Center>
                    <Text c="dimmed" size="sm">
                      No messages yet. Say hello 👋
                    </Text>
                  </Center>
                ) : (
                  <Stack gap="sm" pr="sm">
                    {messages.map((m) =>
                      m.content ? (
                        <Bubble
                          key={m.id}
                          role={m.role}
                          content={m.content}
                          isStreaming={m.id === streamingIdRef.current}
                        />
                      ) : null
                    )}

                    {thinking && (
                      <Text size="xs" c="dimmed">
                        Assistant is thinking...
                      </Text>
                    )}
                  </Stack>
                )}
              </ScrollArea>

              <Group gap="sm" mt="md">
                <Textarea
                  placeholder="Type a message…"
                  value={input}
                  onChange={(e) => setInput(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void send();
                    }
                  }}
                  style={{ flex: 1 }}
                  radius="lg"
                  disabled={!activeConversationId || sending || !userId}
                  minRows={2}
                  maxRows={4}
                  autosize
                />

                <ActionIcon
                  size="lg"
                  radius="xl"
                  color="teal"
                  variant="filled"
                  onClick={() => void send()}
                  aria-label="Send"
                  disabled={!activeConversationId || sending || !userId}
                >
                  {sending ? <Loader size="xs" color="white" /> : <IconSend2 size={18} />}
                </ActionIcon>
              </Group>
            </Stack>
          </Grid.Col>
        </Grid>
      </Paper>
    </Stack>
  );
}
