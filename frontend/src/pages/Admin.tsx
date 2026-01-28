import { useEffect, useMemo, useState } from "react";
import {
  Paper,
  Stack,
  Group,
  Text,
  TextInput,
  Textarea,
  Button,
  Divider,
  Notification,
  Grid,
  ScrollArea,
  ActionIcon,
  Badge,
  Loader,
} from "@mantine/core";
import {
  IconCheck,
  IconUserPlus,
  IconTrash,
  IconEdit,
  IconSquareCheck,
  IconX,
  IconDeviceFloppy
} from "@tabler/icons-react";

import {
  DEMO_USER_CHANGED_EVENT,
  createDemoUser,
  deleteDemoUser,
  ensureDemoUser,
  listDemoUsers,
  renameDemoUser,
  setActiveUserId,
  type User,
} from "../lib/demoUsers";

import { RenameUserModal } from "../components/modals/RenameUserModal";
import { DeleteUserModal } from "../components/modals/DeleteUserModal";

import * as api from "../lib/api";

type UiSettings = {
  model: string;
  systemPrompt: string;
};

function errMsg(e: unknown) {
  if (e instanceof Error) return e.message;
  try {
    return JSON.stringify(e);
  } catch {
    return String(e);
  }
}

export default function Admin() {
  // Settings (from BE)
  const [settings, setSettings] = useState<UiSettings | null>(null);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSaveError, setSettingsSaveError] = useState<string | null>(null);

  // Demo users async
  const [users, setUsers] = useState<User[]>([]);
  const [activeUser, setActiveUser] = useState<User | null>(null);
  const [usersLoading, setUsersLoading] = useState(true);

  async function refreshUsers() {
    setUsersLoading(true);
    try {
      const au = await ensureDemoUser();
      const all = await listDemoUsers();
      setActiveUser(au);
      setUsers(all);
    } finally {
      setUsersLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setUsersLoading(true);
      try {
        const au = await ensureDemoUser();
        const all = await listDemoUsers();
        if (cancelled) return;
        setActiveUser(au);
        setUsers(all);
      } finally {
        if (!cancelled) setUsersLoading(false);
      }
    }

    void load();

    const onChanged = () => void load();
    window.addEventListener(DEMO_USER_CHANGED_EVENT, onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(DEMO_USER_CHANGED_EVENT, onChanged);
    };
  }, []);

  // Load settings once on mount
  useEffect(() => {
    let cancelled = false;

    (async () => {
      setSettingsLoading(true);
      setSettingsError(null);

      try {
        const s = await api.getSettings();
        if (cancelled) return;

        setSettings({
          model: s.model,
          systemPrompt: s.system_prompt,
        });
      } catch (e) {
        if (!cancelled) setSettingsError(errMsg(e));
      } finally {
        if (!cancelled) setSettingsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(false), 1600);
    return () => clearTimeout(t);
  }, [saved]);

  async function onSaveSettings() {
    if (!settings) return;

    setSettingsSaving(true);
    setSettingsSaveError(null);

    try {
      const updated = await api.updateSettings({
        model: settings.model,
        system_prompt: settings.systemPrompt,
      });

      setSettings({
        model: updated.model,
        systemPrompt: updated.system_prompt,
      });

      setSaved(true);
    } catch (e) {
      setSettingsSaveError(errMsg(e));
    } finally {
      setSettingsSaving(false);
    }
  }

  // ---------- Modals state ----------
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const selectedUser: User | null = useMemo(() => {
    if (!selectedUserId) return null;
    return users.find((u) => u.id === selectedUserId) ?? null;
  }, [selectedUserId, users]);

  // Rename modal fields
  const [renameValue, setRenameValue] = useState("");

  // Delete modal state
  const [deleteBusy, setDeleteBusy] = useState(false);

  function openRename(u: User) {
    setSelectedUserId(u.id);
    setRenameValue(u.label);
    setRenameOpen(true);
  }

  function closeRename() {
    setRenameOpen(false);
    setSelectedUserId(null);
    setRenameValue("");
  }

  function openDelete(u: User) {
    setSelectedUserId(u.id);
    setDeleteOpen(true);
  }

  function closeDelete() {
    setDeleteOpen(false);
    setSelectedUserId(null);
    setDeleteBusy(false);
  }

  async function confirmDelete() {
    if (!selectedUser) return;
    setDeleteBusy(true);

    try {
      await deleteDemoUser(selectedUser.id);
      await refreshUsers();
      closeDelete();
    } catch (err) {
      console.error(err);
      setDeleteBusy(false);
    }
  }

  async function confirmRename() {
    if (!selectedUser) return;
    const next = renameValue.trim();
    if (!next) return;

    await renameDemoUser(selectedUser.id, next);
    await refreshUsers();
    closeRename();
  }

  return (
    <>
      <RenameUserModal
        opened={renameOpen}
        user={selectedUser}
        value={renameValue}
        onChangeValue={setRenameValue}
        onClose={closeRename}
        onConfirm={() => void confirmRename()}
      />

      <DeleteUserModal
        opened={deleteOpen}
        user={selectedUser}
        busy={deleteBusy}
        onClose={closeDelete}
        onConfirm={() => void confirmDelete()}
      />

      <Stack gap="sm">
        <Group justify="space-between" align="center" wrap="wrap">
          <Stack gap={2}>
            <Text fw={600} size="lg" lh={1.1}>
              Admin
            </Text>
            <Text size="sm" c="dimmed">
              Settings &amp; user management
            </Text>
          </Stack>
        </Group>

        {saved && (
          <Notification icon={<IconCheck size={18} />} title="Saved" withCloseButton={false}>
            Settings updated.
          </Notification>
        )}

        {settingsError && (
          <Notification
            color="red"
            icon={<IconX size={18} />}
            title="Failed to load settings"
            withCloseButton={false}
          >
            {settingsError}
          </Notification>
        )}

        {settingsSaveError && (
          <Notification
            color="red"
            icon={<IconX size={18} />}
            title="Failed to save settings"
            withCloseButton={false}
          >
            {settingsSaveError}
          </Notification>
        )}

        <Grid gutter="md" align="stretch">
          {/* SETTINGS */}
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Paper withBorder radius="lg" p="md" h="100%">
              <Stack gap="md">
                <Group justify="space-between" align="center">
                  <Stack gap={2}>
                    <Text fw={600}>Settings</Text>
                    <Text size="sm" c="dimmed">
                      These values are stored on the backend and apply globally.
                    </Text>
                  </Stack>
                  {settingsLoading && <Loader size="xs" />}
                </Group>

                <TextInput
                  label="Model"
                  description="OpenAI model list: https://platform.openai.com/docs/models"
                  value={settings?.model ?? ""}
                  onChange={(e) => {
                    const v = e.currentTarget.value;
                    setSettings((s) => (s ? { ...s, model: v } : { model: v, systemPrompt: "" }));
                  }}
                  placeholder="gpt-5-nano"
                  radius="md"
                  disabled={settingsLoading || !settings}
                />

                <Textarea
                  label="System Prompt"
                  description="Tell the model about it's behavior."
                  minRows={4}
                  value={settings?.systemPrompt ?? ""}
                  onChange={(e) => {
                    const v = e.currentTarget.value;
                    setSettings((s) =>
                      s ? { ...s, systemPrompt: v } : { model: "", systemPrompt: v }
                    );
                  }}
                  placeholder="You are a helpful assistant."
                  radius="md"
                  disabled={settingsLoading || !settings}
                />

                <Group justify="flex-end">
                  <Button
                    onClick={onSaveSettings}
                    radius="md"
                    color="teal"
                    loading={settingsSaving}
                    disabled={settingsLoading || !settings}
                    leftSection={<IconDeviceFloppy size={20} />}
                  >
                    Save settings
                  </Button>
                </Group>
              </Stack>
            </Paper>
          </Grid.Col>

          {/* USERS */}
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Paper withBorder radius="lg" p="sm" h="100%">
              <Stack gap="sm">
                <Group justify="space-between" align="center">
                  <Stack gap={2}>
                    <Text fw={600} lh={1.1}>
                      Users
                    </Text>
                    <Text size="sm" c="dimmed">
                      Demo profiles (stored in DB).
                      <br />
                      Switching users changes the clientId used to scope chats.
                    </Text>
                  </Stack>

                  <Button
                    size="xs"
                    variant="light"
                    color="violet"
                    onClick={() => void createDemoUser()}
                    radius="md"
                    leftSection={<IconUserPlus size={16} />}
                  >
                    Add user
                  </Button>
                </Group>

                <Divider />

                <ScrollArea h={360} offsetScrollbars scrollbarSize={6}>
                  <Stack gap="xs" pr="xs">
                    {usersLoading ? (
                      <Group justify="center" py="xl">
                        <Loader size="sm" />
                      </Group>
                    ) : (
                      users.map((u) => {
                        const isActive = activeUser ? u.id === activeUser.id : false;
                        const short = `${u.id.slice(0, 6)}...${u.id.slice(-4)}`;

                        return (
                          <Paper
                            key={u.id}
                            withBorder
                            radius="md"
                            p="xs"
                            style={{
                              background: isActive ? "var(--mantine-color-teal-0)" : undefined,
                              border: isActive ? "1px solid var(--mantine-color-teal-2)" : undefined,
                              boxShadow: "0 4px 10px rgba(0,0,0,0.05)",
                            }}
                          >
                            <Group justify="space-between" align="center" wrap="wrap">
                              <Stack gap={2} style={{ minWidth: 240 }}>
                                <Group>
                                  <Text size="sm" fw={500}>
                                    {u.label}
                                  </Text>
                                  {isActive ? (
                                    <Badge size="sm" color="teal" variant="light">
                                      active
                                    </Badge>
                                  ) : null}
                                </Group>
                                <Text size="xs" c="dimmed">
                                  {short} • {new Date(u.createdAt).toLocaleString()}
                                </Text>
                              </Stack>

                              <Group gap="xs" wrap="wrap">
                                <ActionIcon
                                  variant={isActive ? "filled" : "light"}
                                  onClick={() => setActiveUserId(u.id)}
                                  radius="md"
                                  color="teal"
                                >
                                  <IconSquareCheck size={16} />
                                </ActionIcon>

                                <ActionIcon
                                  color="orange"
                                  variant="light"
                                  onClick={() => openRename(u)}
                                  radius="md"
                                >
                                  <IconEdit size={18} />
                                </ActionIcon>

                                <ActionIcon
                                  color="red"
                                  variant="light"
                                  onClick={() => openDelete(u)}
                                  radius="md"
                                >
                                  <IconTrash size={18} />
                                </ActionIcon>
                              </Group>
                            </Group>
                          </Paper>
                        );
                      })
                    )}
                  </Stack>
                </ScrollArea>
              </Stack>
            </Paper>
          </Grid.Col>
        </Grid>
      </Stack>
    </>
  );
}
