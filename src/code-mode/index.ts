#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { loadConfig } from "../config.js";
import { WapiClient } from "../client.js";
import { WapiExecutor } from "./executor.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function main(): Promise<void> {
  const config = loadConfig();
  const client = new WapiClient(config);
  const executor = new WapiExecutor(client, config);

  const server = new McpServer({
    name: "infoblox-mcp-server-code-mode",
    version: "1.0.0",
  });

  // Register the wapi_schema resource
  const schemaPath = join(__dirname, "schemas", "wapi-schema.json");
  let wapiSchema: string;
  try {
    wapiSchema = readFileSync(schemaPath, "utf-8");
  } catch {
    wapiSchema = JSON.stringify({ error: "Schema file not found" });
  }

  server.resource(
    "wapi_schema",
    "wapi://schema",
    {
      description:
        "Full Infoblox WAPI object definitions, field lists, API patterns, and example paths. Read this before constructing WAPI calls.",
      mimeType: "application/json",
    },
    async () => ({
      contents: [
        {
          uri: "wapi://schema",
          mimeType: "application/json",
          text: wapiSchema,
        },
      ],
    })
  );

  // Register the execute_wapi_call tool
  server.registerTool(
    "execute_wapi_call",
    {
      description: [
        "Execute an arbitrary Infoblox WAPI API call.",
        "GET requests are always allowed. POST/PUT/DELETE require --enable-write flag.",
        "Rate limited to 10 req/sec. All calls are audit-logged.",
        "Read the wapi_schema resource first to understand available objects and fields.",
        "",
        "Examples:",
        "  GET /network?network_view=default&_return_fields=network,comment",
        "  GET /record:a?zone=example.com&_return_fields=name,ipv4addr",
        "  GET /network/ZG5z...?_function=next_available_ip (POST, body={num:1})",
      ].join("\n"),
      inputSchema: {
        method: z
          .enum(["GET", "POST", "PUT", "DELETE"])
          .describe("HTTP method"),
        path: z
          .string()
          .describe(
            'WAPI path relative to base URL, e.g. "/network" or "/record:a?zone=example.com"'
          ),
        body: z
          .record(z.string(), z.unknown())
          .optional()
          .describe("Request body for POST/PUT requests"),
      },
    },
    async (args) => {
      const result = await executor.execute({
        method: args.method,
        path: args.path,
        body: args.body,
      });

      if (!result.success) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: result.status
                ? `WAPI error ${result.status}: ${result.error}`
                : `Error: ${result.error}`,
            },
          ],
        };
      }

      return {
        content: [
          { type: "text", text: JSON.stringify(result.data, null, 2) },
        ],
      };
    }
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);

  if (config.enableWrite) {
    process.stderr.write("[infoblox-mcp:code-mode] Write mode ENABLED\n");
  } else {
    process.stderr.write(
      "[infoblox-mcp:code-mode] Read-only mode (pass --enable-write to enable mutations)\n"
    );
  }
}

main().catch((err) => {
  process.stderr.write(`[infoblox-mcp:code-mode] Fatal error: ${String(err)}\n`);
  process.exit(1);
});
