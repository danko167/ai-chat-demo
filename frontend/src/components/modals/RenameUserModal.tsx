import { Modal, Stack, Text, TextInput, Group, Button } from "@mantine/core";
import type { User } from "../../lib/demoUsers";

export function RenameUserModal(props: {
    opened: boolean;
    user: User | null;
    value: string;
    onChangeValue: (next: string) => void;
    onClose: () => void;
    onConfirm: () => void;
}) {
    const { opened, user, value, onChangeValue, onClose, onConfirm } = props;

    return (
        <Modal opened={opened} onClose={onClose} title="Rename user" centered radius="md">
            <Stack gap="md">
                <Text size="sm" c="dimmed">
                    Update the label for{" "}
                    <Text span fw={600}>
                        {user?.label ?? "user"}
                    </Text>
                    .
                </Text>

                <TextInput
                    label="Label"
                    value={value}
                    onChange={(e) => onChangeValue(e.currentTarget.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") onConfirm();
                    }}
                    autoFocus
                    radius="md"
                />

                <Group justify="flex-end">
                    <Button variant="default" onClick={onClose} radius="md">
                        Cancel
                    </Button>
                    <Button color="teal" onClick={onConfirm} disabled={!value.trim()} radius="md">
                        Save
                    </Button>
                </Group>
            </Stack>
        </Modal>
    );
}
