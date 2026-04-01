import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { WapiClient } from "../../client.js";
import { Config } from "../../config.js";

export function registerSystemTools(
  server: McpServer,
  client: WapiClient,
  config: Config
): void {
  // get_grid_info
  server.registerTool(
    "get_grid_info",
    {
      description: "Get grid configuration and status information",
      inputSchema: {},
    },
    async () => {
      const results = await client.get<unknown[]>("grid", {
        _return_fields:
          "name,ntp_setting,dns_resolver_setting,security_setting,upgrade_group",
      });
      const grid = Array.isArray(results) ? results[0] : results;
      return {
        content: [{ type: "text", text: JSON.stringify(grid, null, 2) }],
      };
    }
  );

  // list_members
  server.registerTool(
    "list_members",
    {
      description: "List grid members and their status",
      inputSchema: {
        host_name: z
          .string()
          .optional()
          .describe("Filter by member hostname (regex supported)"),
      },
    },
    async (args) => {
      const params: Record<string, string> = {
        _return_fields:
          "host_name,vip_setting,ipv6_setting,platform,service_status,extattrs",
      };
      if (args.host_name) params["host_name~"] = args.host_name;

      const results = await client.getAll("member", params);
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
      };
    }
  );
}
