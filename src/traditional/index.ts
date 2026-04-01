#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "../config.js";
import { WapiClient } from "../client.js";
import { registerIpamTools } from "./tools/ipam.js";
import { registerDnsTools } from "./tools/dns.js";
import { registerHostTools } from "./tools/host.js";
import { registerDhcpTools } from "./tools/dhcp.js";
import { registerSystemTools } from "./tools/system.js";

async function main(): Promise<void> {
  const config = loadConfig();
  const client = new WapiClient(config);

  const server = new McpServer({
    name: "infoblox-mcp-server",
    version: "1.0.0",
  });

  registerIpamTools(server, client, config);
  registerDnsTools(server, client, config);
  registerHostTools(server, client, config);
  registerDhcpTools(server, client, config);
  registerSystemTools(server, client, config);

  const transport = new StdioServerTransport();
  await server.connect(transport);

  if (config.enableWrite) {
    process.stderr.write("[infoblox-mcp] Write mode ENABLED\n");
  } else {
    process.stderr.write(
      "[infoblox-mcp] Read-only mode (pass --enable-write to enable mutations)\n"
    );
  }
}

main().catch((err) => {
  process.stderr.write(`[infoblox-mcp] Fatal error: ${String(err)}\n`);
  process.exit(1);
});
