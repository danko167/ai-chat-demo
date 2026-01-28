import { Modal, Stack, Text, TextInput, Group, Button } from "@mantine/core";
import type { Conversation } from "../../lib/demoChatStore";

export function RenameConversationModal(props: {
    opened: boolean;
    conversation: Conversation | null;
    value: string;
    onChangeValue: (next: string) => void;
    onClose: () => void;
    onConfirm: () => void;
}) {
    const { opened, conversation, value, onChangeValue, onClose, onConfirm } = props;

    return (
        <Modal opened={opened} onClose={onClose} title="Rename chat" centered radius="md">
            <Stack gap="md">
                <Text size="sm" c="dimmed">
                    Update the title for{" "}
                    <Text span fw={600}>
                        {conversation?.title ?? "this chat"}
                    </Text>
                    .
                </Text>

                <TextInput
                    label="Title"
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
