#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { getAuthenticatedClient, getConfigDir } from "./auth.js";
import { GmailClient } from "./gmail.js";

const tools = [
  {
    name: "gmail_send",
    description: "Send an email",
    inputSchema: {
      type: "object" as const,
      properties: {
        to: {
          type: "string",
          description: "Recipient email address",
        },
        subject: {
          type: "string",
          description: "Email subject",
        },
        body: {
          type: "string",
          description: "Email body (plain text)",
        },
        cc: {
          type: "string",
          description: "CC recipients (comma-separated)",
        },
        bcc: {
          type: "string",
          description: "BCC recipients (comma-separated)",
        },
        threadId: {
          type: "string",
          description: "Thread ID to reply to (for threading)",
        },
      },
      required: ["to", "subject", "body"],
    },
  },
];

async function main() {
  const server = new Server(
    {
      name: "gmail-send-mcp",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  let gmailClient: GmailClient | null = null;

  const ensureClient = async (): Promise<GmailClient> => {
    if (gmailClient) return gmailClient;

    const auth = await getAuthenticatedClient();
    if (!auth) {
      throw new Error(
        `Not authenticated. Please run 'npm run auth' in ${process.cwd()} to authenticate, or ensure credentials.json is in ${getConfigDir()}`
      );
    }

    gmailClient = new GmailClient(auth);
    return gmailClient;
  };

  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      const client = await ensureClient();

      switch (name) {
        case "gmail_send": {
          const { to, subject, body, cc, bcc, threadId } = args as {
            to: string;
            subject: string;
            body: string;
            cc?: string;
            bcc?: string;
            threadId?: string;
          };
          const result = await client.sendEmail({ to, subject, body, cc, bcc, threadId });
          return {
            content: [
              {
                type: "text",
                text: `Email sent successfully. Message ID: ${result.id}`,
              },
            ],
          };
        }

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        content: [{ type: "text", text: `Error: ${message}` }],
        isError: true,
      };
    }
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Gmail Send MCP Server running on stdio");
}

main().catch(console.error);
