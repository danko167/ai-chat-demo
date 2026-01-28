import { Routes, Route } from "react-router";
import { Container, Paper, Text, Box, Divider } from "@mantine/core";

import Home from "./pages/Home";
import Admin from "./pages/Admin";
import TopBar from "./components/TopBar";

export default function App() {
  return (
    <Box py="sm">
      <Container size="xl">
        <Paper
          withBorder
          radius="lg"
          p="sm"
          shadow="md"
          style={{
            backgroundColor: "var(--mantine-color-body)",
          }}
        >
          <TopBar />
          <Divider my="sm" />

          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/admin" element={<Admin />} />
          </Routes>
        </Paper>

        <Text ta="center" size="xs" c="dimmed" mt="sm">
          This app is only for demo purposes.
        </Text>
      </Container>
    </Box>
  );
}
