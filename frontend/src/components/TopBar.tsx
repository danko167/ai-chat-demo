import { Link, NavLink, useLocation } from "react-router";
import { Group, Box, Text, Button, rem, Menu, Tooltip, ActionIcon } from "@mantine/core";
import {
  IconBubbleText,
  IconMail,
  IconBrandLinkedin,
  IconBrandGithub,
  IconUser
} from "@tabler/icons-react";


export default function TopBar() {
  const { pathname } = useLocation();

  return (
    <Group justify="space-between" align="center" wrap="wrap">
      {/* Logo */}
      <Group gap="sm" wrap="nowrap">
        <Box
          component={Link}
          to="/"
          style={{
            textDecoration: "none",
            color: "inherit",
          }}
          aria-label={"Home"}
        >
          <Group
            gap="sm"
            wrap="nowrap"
            style={{
              cursor: "pointer",
              transition: "transform 140ms ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = "scale(1.02)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = "scale(1)";
            }}
          >
            <Box
              style={{
                width: 36,
                height: 36,
                borderRadius: rem(12),
                display: "grid",
                placeItems: "center",
                background:
                  "linear-gradient(135deg, var(--mantine-color-green-7), var(--mantine-color-teal-4))",
                boxShadow: "0 8px 22px rgba(0,0,0,0.10)",
              }}
              aria-hidden
            >
              <IconBubbleText size={24} color="white" />
            </Box>

            <Box>
              <Text fw={600} size="md" lh={1.1}>
                AI Chat demo
              </Text>
              <Text size="xs" c="dimmed">
                Multi-user simulation + chat history
              </Text>
            </Box>
          </Group>
        </Box>
      </Group>

      <Group gap="xs">
        {/* Contact menu */}
        <Menu
          position="bottom-end"
          withinPortal
          shadow="md"
          radius="md"
          width={160}
          withArrow
          offset={0}
        >
          <Menu.Target>
            <Tooltip label="Contact" withArrow>
              <ActionIcon
                variant="subtle"
                radius="xl"
                size="xl"
                aria-label="Contact"
                color="teal"
              >
                <IconMail size={24} />
              </ActionIcon>
            </Tooltip>
          </Menu.Target>

          <Menu.Dropdown>
            <Menu.Label>Contact</Menu.Label>

            <Menu.Item
              component="a"
              href="mailto:danko@avera-platform.com"
              leftSection={<IconMail size={20} />}
              color="teal"
              fw={700}
            >
              Email
            </Menu.Item>

            <Menu.Item
              component="a"
              href="https://www.linkedin.com/in/danko-mihalic/"
              target="_blank"
              rel="noreferrer"
              leftSection={<IconBrandLinkedin size={20} />}
              color="teal"
              fw={700}
            >
              LinkedIn
            </Menu.Item>

            <Menu.Item
              component="a"
              href="https://github.com/danko167"
              target="_blank"
              rel="noreferrer"
              leftSection={<IconBrandGithub size={20} />}
              color="teal"
              fw={700}
            >
              GitHub
            </Menu.Item>

            <Menu.Item
              component="a"
              href="https://bydanko.com"
              target="_blank"
              rel="noreferrer"
              leftSection={<IconUser size={20} />}
              color="teal"
              fw={700}
            >
              Portfolio
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
        <Button
          component={NavLink}
          to="/"
          variant={pathname === "/" ? "filled" : "subtle"}
          radius="lg"
          color="teal"
        >
          Home
        </Button>

        <Button
          component={NavLink}
          to="/admin"
          variant={pathname === "/admin" ? "filled" : "subtle"}
          radius="lg"
          color="teal"
        >
          Admin
        </Button>
      </Group>
    </Group>
  );
}
