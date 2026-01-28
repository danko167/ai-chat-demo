import { Modal, Stack, Text, Group, Button } from "@mantine/core";
import type { User } from "../../lib/demoUsers";

export function DeleteUserModal(props: {
    opened: boolean;
    user: User | null;
    busy: boolean;
    onClose: () => void;
    onConfirm: () => void;
}) {
    const { opened, user, busy, onClose, onConfirm } = props;

    return (
        <Modal opened={opened} onClose={onClose} title="Delete user" centered radius="md">
            <Stack gap="md">
                <Text size="sm">
                    This will permanently delete{" "}
                    <Text span fw={700}>
                        {user?.label ?? "this user"}
                    </Text>{" "}
                    and all of their chats.
                </Text>

                <Group justify="flex-end">
                    <Button variant="default" onClick={onClose} disabled={busy} radius="md">
                        Cancel
                    </Button>
                    <Button color="red" onClick={onConfirm} loading={busy} radius="md">
                        Delete
                    </Button>
                </Group>
            </Stack>
        </Modal>
    );
}
