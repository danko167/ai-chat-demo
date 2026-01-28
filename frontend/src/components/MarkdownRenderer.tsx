import { useEffect, useMemo, useState } from "react";
import { ActionIcon, Box, Code, Divider, Group, ScrollArea, Text, Tooltip } from "@mantine/core";
import ReactMarkdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { IconCopy, IconCheck } from "@tabler/icons-react";

/**
 * To safely render Markdown while streaming,
 * this makes fenced blocks "safe" by closing an unclosed fence.
 * E.g., "```code" becomes "```code\n```"
*/
function makeStreamSafeMarkdown(input: string) {
    const fences = (input.match(/```/g) || []).length;
    if (fences % 2 === 1) return input + "\n```";
    return input;
}

function CodeBlock({ code, language }: { code: string; language?: string }) {
    const [copied, setCopied] = useState(false);

    async function copy() {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
        } catch {
            // ignore (e.g. insecure context)
        }
    }

    useEffect(() => {
        if (!copied) return;
        const t = window.setTimeout(() => setCopied(false), 1200);
        return () => window.clearTimeout(t);
    }, [copied]);

    return (
        <Box mb="sm">
            {/* Small header bar with language + copy */}
            <Group justify="space-between" align="center" mb={6}>
                <Text size="xs" c="dimmed">
                    {language ?? "code"}
                </Text>

                <Tooltip label={copied ? "Copied" : "Copy"} withArrow position="left">
                    <ActionIcon
                        size="sm"
                        variant="subtle"
                        color="teal"
                        onClick={copy}
                        aria-label="Copy code"
                    >
                        {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                    </ActionIcon>
                </Tooltip>
            </Group>

            <SyntaxHighlighter
                language={language}
                style={oneDark}
                PreTag="div"
                customStyle={{
                    margin: 0,
                    borderRadius: 8,
                    padding: "8px",
                    fontSize: "0.8rem",
                }}
            >
                {code}
            </SyntaxHighlighter>
        </Box>
    );
}

const markdownComponents: Components = {
    p: ({ children }) => (
        <Text size="sm" mb={4} style={{ lineHeight: 1.45 }}>
            {children}
        </Text>
    ),

    h1: ({ children }) => (
        <Text fw={800} size="lg" mt="sm" mb="xs">
            {children}
        </Text>
    ),
    h2: ({ children }) => (
        <Text fw={800} size="md" mt="sm" mb="xs">
            {children}
        </Text>
    ),
    h3: ({ children }) => (
        <Text fw={700} size="sm" mt="sm" mb="xs">
            {children}
        </Text>
    ),

    ul: ({ children }) => (
        <Box component="ul" pl="lg" mb="sm" style={{ marginTop: 0 }}>
            {children}
        </Box>
    ),
    ol: ({ children }) => (
        <Box component="ol" pl="lg" mb="sm" style={{ marginTop: 0 }}>
            {children}
        </Box>
    ),
    li: ({ children }) => (
        <Box component="li" style={{ marginBottom: 6 }}>
            <Text size="sm" style={{ lineHeight: 1.45 }}>
                {children}
            </Text>
        </Box>
    ),

    blockquote: ({ children }) => (
        <Box
            component="blockquote"
            pl="md"
            py={4}
            mb="sm"
            style={{
                borderLeft: "3px solid var(--mantine-color-teal-6)",
                background: "var(--mantine-color-gray-1)",
                borderRadius: 10,
                margin: 0,
            }}
        >
            <Text size="sm" c="dimmed">
                {children}
            </Text>
        </Box>
    ),

    hr: () => <Divider my="sm" />,

    a: ({ href, children }) => (
        <Text
            component="a"
            href={href}
            target="_blank"
            rel="noreferrer"
            size="sm"
            style={{
                color: "var(--mantine-color-teal-7)",
                textDecoration: "underline",
            }}
        >
            {children}
        </Text>
    ),

    table: ({ children }) => (
        <ScrollArea type="auto" offsetScrollbars scrollbarSize={6}>
            <Box component="table" style={{ width: "100%", borderCollapse: "separate" }}>
                {children}
            </Box>
        </ScrollArea>
    ),
    thead: ({ children }) => <Box component="thead">{children}</Box>,
    tbody: ({ children }) => <Box component="tbody">{children}</Box>,
    tr: ({ children }) => <Box component="tr">{children}</Box>,
    th: ({ children }) => (
        <Box
            component="th"
            style={{
                padding: "8px 10px",
                background: "var(--mantine-color-gray-2)",
                borderBottom: "1px solid var(--mantine-color-gray-3)",
                fontWeight: 700,
                textAlign: "left",
            }}
        >
            {children}
        </Box>
    ),
    td: ({ children }) => (
        <Box
            component="td"
            style={{
                padding: "8px 10px",
                borderBottom: "1px solid var(--mantine-color-gray-3)",
                verticalAlign: "top",
            }}
        >
            {children}
        </Box>
    ),

    // TS-safe (no `inline` prop)
    code: ({ className, children }) => {
        const match = /language-(\w+)/.exec(className || "");
        const lang = match?.[1];

        const codeString = String(children).replace(/\n$/, "");
        const isBlock = Boolean(lang) || codeString.includes("\n");

        if (!isBlock) {
            return <Code>{codeString}</Code>;
        }

        return <CodeBlock code={codeString} language={lang} />;
    },
};

export function MarkdownRenderer({ content }: { content: string }) {
    const safe = useMemo(() => makeStreamSafeMarkdown(content), [content]);

    return (
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
            {safe}
        </ReactMarkdown>
    );
}
