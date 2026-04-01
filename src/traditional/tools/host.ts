import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { WapiClient } from "../../client.js";
import { Config } from "../../config.js";

export function registerHostTools(server: McpServer, client: WapiClient, config: Config): void {
  // list_host_records
  server.registerTool(
    "list_host_records",
    {
      description: "List host records (combined DNS + IPAM)",
      inputSchema: {
        name: z
          .string()
          .optional()
          .describe("Filter by hostname or FQDN (regex supported)"),
        zone: z.string().optional().describe("Filter by zone FQDN"),
        view: z.string().optional().describe("Filter by DNS view"),
        ipv4addr: z
          .string()
          .optional()
          .describe("Filter by IPv4 address"),
        network_view: z
          .string()
          .optional()
          .describe("Filter by network view"),
      },
    },
    async (args) => {
      const params: Record<string, string> = {
        _return_fields:
          "name,view,zone,comment,ipv4addrs,ipv6addrs,extattrs,aliases",
      };

      if (args.name) params["name~"] = args.name;
      if (args.zone) params["zone"] = args.zone;
      if (args.view) params["view"] = args.view;
      if (args.ipv4addr) params["ipv4addr"] = args.ipv4addr;
      if (args.network_view) params["network_view"] = args.network_view;

      const results = await client.getAll("record:host", params);
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
      };
    }
  );

  // Write operations (gated by --enable-write)
  if (config.enableWrite) {
    // create_host_record
    server.registerTool(
      "create_host_record",
      {
        description: "Create a new host record (combined DNS A record + optional DHCP reservation)",
        inputSchema: {
          name: z.string().describe("Hostname (FQDN)"),
          ipv4addrs: z
            .array(
              z.object({
                ipv4addr: z.string().describe("IPv4 address"),
                mac: z.string().optional().describe("MAC address for DHCP reservation"),
                configure_for_dhcp: z
                  .boolean()
                  .optional()
                  .describe("Enable DHCP for this IP"),
              })
            )
            .describe("Array of IPv4 addresses"),
          view: z.string().optional().describe("DNS view (default view if omitted)"),
          comment: z.string().optional().describe("Comment for the record"),
          ttl: z.number().optional().describe("TTL in seconds"),
        },
      },
      async (args) => {
        const body: Record<string, unknown> = {
          name: args.name,
          ipv4addrs: args.ipv4addrs,
        };

        if (args.view) body.view = args.view;
        if (args.comment) body.comment = args.comment;
        if (args.ttl) body.ttl = args.ttl;

        const result = await client.post("record:host", body);
        return {
          content: [
            {
              type: "text",
              text: `Created host record: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }
    );

    // update_host_record
    server.registerTool(
      "update_host_record",
      {
        description: "Update an existing host record",
        inputSchema: {
          ref: z.string().describe("WAPI object reference (e.g. record:host/ZG5z...)"),
          ipv4addrs: z
            .array(
              z.object({
                ipv4addr: z.string().describe("IPv4 address"),
                mac: z.string().optional().describe("MAC address for DHCP reservation"),
                configure_for_dhcp: z
                  .boolean()
                  .optional()
                  .describe("Enable DHCP for this IP"),
              })
            )
            .optional()
            .describe("New array of IPv4 addresses"),
          comment: z.string().optional().describe("New comment"),
          ttl: z.number().optional().describe("New TTL in seconds"),
        },
      },
      async (args) => {
        const body: Record<string, unknown> = {};
        
        if (args.ipv4addrs !== undefined) body.ipv4addrs = args.ipv4addrs;
        if (args.comment !== undefined) body.comment = args.comment;
        if (args.ttl !== undefined) body.ttl = args.ttl;

        if (Object.keys(body).length === 0) {
          throw new Error("At least one field must be provided for update");
        }

        const result = await client.put(args.ref, body);
        return {
          content: [
            {
              type: "text",
              text: `Updated host record: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }
    );

    // delete_host_record
    server.registerTool(
      "delete_host_record",
      {
        description: "Delete a host record",
        inputSchema: {
          ref: z.string().describe("WAPI object reference (e.g. record:host/ZG5z...)"),
        },
      },
      async (args) => {
        const result = await client.delete(args.ref);
        return {
          content: [
            {
              type: "text",
              text: `Deleted host record ${args.ref}: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }
    );
  }
}
