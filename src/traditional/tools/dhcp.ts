import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { WapiClient } from "../../client.js";
import { Config } from "../../config.js";

export function registerDhcpTools(server: McpServer, client: WapiClient, config: Config): void {
  // list_dhcp_leases
  server.registerTool(
    "list_dhcp_leases",
    {
      description: "List active DHCP leases with optional filters",
      inputSchema: {
        address: z
          .string()
          .optional()
          .describe("Filter by IP address"),
        client_hostname: z
          .string()
          .optional()
          .describe("Filter by client hostname (regex supported)"),
        mac_address: z
          .string()
          .optional()
          .describe("Filter by MAC address (e.g. aa:bb:cc:dd:ee:ff)"),
        network: z
          .string()
          .optional()
          .describe("Filter by network CIDR"),
        network_view: z
          .string()
          .optional()
          .describe("Filter by network view"),
        binding_state: z
          .enum(["ACTIVE", "EXPIRED", "RELEASED", "ABANDONED", "BACKUP", "FREE"])
          .optional()
          .describe("Filter by lease state"),
      },
    },
    async (args) => {
      const params: Record<string, string> = {
        _return_fields:
          "address,client_hostname,mac,binding_state,network,network_view,ends,starts,hardware,fingerprint,extattrs",
      };

      if (args.address) params["address"] = args.address;
      if (args.client_hostname)
        params["client_hostname~"] = args.client_hostname;
      if (args.mac_address) params["mac"] = args.mac_address;
      if (args.network) params["network"] = args.network;
      if (args.network_view) params["network_view"] = args.network_view;
      if (args.binding_state) params["binding_state"] = args.binding_state;

      const results = await client.getAll("lease", params);
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
      };
    }
  );

  // Write operations (gated by --enable-write)
  if (config.enableWrite) {
    // create_fixed_address
    server.registerTool(
      "create_fixed_address",
      {
        description: "Create a DHCP fixed address reservation (static IP)",
        inputSchema: {
          ipv4addr: z.string().describe("IPv4 address to reserve"),
          mac: z.string().describe("MAC address (e.g. aa:bb:cc:dd:ee:ff)"),
          name: z.string().optional().describe("Name/hostname for the reservation"),
          comment: z.string().optional().describe("Comment for the reservation"),
          network_view: z.string().optional().describe("Network view"),
          match_client: z
            .enum(["MAC_ADDRESS", "RESERVED", "CLIENT_ID"])
            .optional()
            .describe("Match client method (default: MAC_ADDRESS)"),
        },
      },
      async (args) => {
        const body: Record<string, unknown> = {
          ipv4addr: args.ipv4addr,
          mac: args.mac,
        };

        if (args.name) body.name = args.name;
        if (args.comment) body.comment = args.comment;
        if (args.network_view) body.network_view = args.network_view;
        if (args.match_client) body.match_client = args.match_client;

        const result = await client.post("fixedaddress", body);
        return {
          content: [
            {
              type: "text",
              text: `Created fixed address: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }
    );

    // delete_fixed_address
    server.registerTool(
      "delete_fixed_address",
      {
        description: "Delete a DHCP fixed address reservation",
        inputSchema: {
          ref: z.string().describe("WAPI object reference (e.g. fixedaddress/ZG5z...)"),
        },
      },
      async (args) => {
        const result = await client.delete(args.ref);
        return {
          content: [
            {
              type: "text",
              text: `Deleted fixed address ${args.ref}: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }
    );
  }
}
