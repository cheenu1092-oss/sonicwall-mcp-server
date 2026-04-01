import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { WapiClient } from "../../client.js";
import { Config } from "../../config.js";

export function registerIpamTools(server: McpServer, client: WapiClient, config: Config): void {
  // list_networks
  server.registerTool(
    "list_networks",
    {
      description: "List all IPv4 networks/subnets with optional filters",
      inputSchema: {
        network: z
          .string()
          .optional()
          .describe("Filter by network CIDR (e.g. 10.0.0.0/8)"),
        network_view: z
          .string()
          .optional()
          .describe("Filter by network view name"),
        comment: z
          .string()
          .optional()
          .describe("Filter by comment (regex supported)"),
      },
    },
    async (args) => {
      const params: Record<string, string> = {
        _return_fields: "network,network_view,comment,utilization,extattrs",
      };
      if (args.network) params["network"] = args.network;
      if (args.network_view) params["network_view"] = args.network_view;
      if (args.comment) params["comment~"] = args.comment;

      const results = await client.getAll("network", params);
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
      };
    }
  );

  // get_network
  server.registerTool(
    "get_network",
    {
      description:
        "Get details of a specific network by CIDR or object reference",
      inputSchema: {
        ref: z
          .string()
          .optional()
          .describe("WAPI object reference (e.g. network/ZG5z...)"),
        network: z
          .string()
          .optional()
          .describe("Network CIDR (e.g. 192.168.1.0/24)"),
        network_view: z
          .string()
          .optional()
          .describe("Network view (required if searching by CIDR)"),
      },
    },
    async (args) => {
      if (!args.ref && !args.network) {
        return {
          isError: true,
          content: [
            { type: "text", text: "Either ref or network must be provided" },
          ],
        };
      }

      let result: unknown;
      if (args.ref) {
        result = await client.get(args.ref, {
          _return_fields:
            "network,network_view,comment,utilization,extattrs,options,members",
        });
      } else {
        const params: Record<string, string> = {
          network: args.network!,
          _return_fields:
            "network,network_view,comment,utilization,extattrs,options,members",
        };
        if (args.network_view) params["network_view"] = args.network_view;
        const results = await client.get<unknown[]>("network", params);
        result = Array.isArray(results) ? results[0] : results;
        if (!result) {
          return {
            isError: true,
            content: [{ type: "text", text: `Network ${args.network} not found` }],
          };
        }
      }

      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  // list_network_views
  server.registerTool(
    "list_network_views",
    {
      description: "List all network views",
      inputSchema: {
        name: z.string().optional().describe("Filter by name"),
      },
    },
    async (args) => {
      const params: Record<string, string> = {
        _return_fields: "name,comment,extattrs",
      };
      if (args.name) params["name"] = args.name;

      const results = await client.getAll("networkview", params);
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
      };
    }
  );

  // search_ip
  server.registerTool(
    "search_ip",
    {
      description:
        "Search for an IP address across all networks to see its status, DNS name, and MAC",
      inputSchema: {
        ip_address: z
          .string()
          .describe("IP address to search (e.g. 10.1.2.3)"),
        network_view: z
          .string()
          .optional()
          .describe("Limit search to this network view"),
      },
    },
    async (args) => {
      const params: Record<string, string> = {
        ip_address: args.ip_address,
        _return_fields:
          "ip_address,status,names,mac_address,network,network_view,types,objects",
      };
      if (args.network_view) params["network_view"] = args.network_view;

      const results = await client.getAll("ipv4address", params);
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
      };
    }
  );

  // Write operations (gated by --enable-write)
  if (config.enableWrite) {
    // get_next_available_ip
    server.registerTool(
      "get_next_available_ip",
      {
        description: "Get the next available IP address from a network",
        inputSchema: {
          ref: z
            .string()
            .optional()
            .describe("WAPI network object reference (e.g. network/ZG5z...)"),
          network: z
            .string()
            .optional()
            .describe("Network CIDR (e.g. 192.168.1.0/24)"),
          network_view: z
            .string()
            .optional()
            .describe("Network view (required if searching by CIDR)"),
          num: z
            .number()
            .optional()
            .describe("Number of IPs to return (default: 1)"),
          exclude: z
            .array(z.string())
            .optional()
            .describe("IPs to exclude from selection"),
        },
      },
      async (args) => {
        if (!args.ref && !args.network) {
          return {
            isError: true,
            content: [
              { type: "text", text: "Either ref or network must be provided" },
            ],
          };
        }

        let networkRef = args.ref;
        
        // If network CIDR provided, look up the ref first
        if (!networkRef && args.network) {
          const params: Record<string, string> = {
            network: args.network,
            _return_fields: "_ref",
          };
          if (args.network_view) params["network_view"] = args.network_view;
          const results = await client.get<unknown[]>("network", params);
          const network = Array.isArray(results) ? results[0] : results;
          if (!network || typeof network !== 'object' || !('_ref' in network)) {
            return {
              isError: true,
              content: [{ type: "text", text: `Network ${args.network} not found` }],
            };
          }
          networkRef = (network as { _ref: string })._ref;
        }

        // Call next_available_ip function
        const body: Record<string, unknown> = {
          num: args.num ?? 1,
        };
        if (args.exclude) body.exclude = args.exclude;

        const result = await client.post(
          networkRef!,
          body,
          { _function: "next_available_ip" }
        );

        return {
          content: [
            {
              type: "text",
              text: `Next available IP(s): ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }
    );
  }
}
