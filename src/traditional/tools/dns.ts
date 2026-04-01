import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { WapiClient } from "../../client.js";
import { Config } from "../../config.js";

const DNS_RECORD_TYPES = [
  "record:a",
  "record:aaaa",
  "record:cname",
  "record:mx",
  "record:txt",
  "record:ptr",
  "record:srv",
] as const;

export function registerDnsTools(server: McpServer, client: WapiClient, config: Config): void {
  // list_dns_zones
  server.registerTool(
    "list_dns_zones",
    {
      description: "List all authoritative DNS zones",
      inputSchema: {
        fqdn: z
          .string()
          .optional()
          .describe("Filter by zone FQDN (regex supported)"),
        view: z.string().optional().describe("Filter by DNS view name"),
      },
    },
    async (args) => {
      const params: Record<string, string> = {
        _return_fields: "fqdn,view,comment,zone_format,primary_type,extattrs",
      };
      if (args.fqdn) params["fqdn~"] = args.fqdn;
      if (args.view) params["view"] = args.view;

      const results = await client.getAll("zone_auth", params);
      return {
        content: [{ type: "text", text: JSON.stringify(results, null, 2) }],
      };
    }
  );

  // list_dns_records
  server.registerTool(
    "list_dns_records",
    {
      description: "List DNS records by type and/or zone",
      inputSchema: {
        type: z
          .enum(DNS_RECORD_TYPES)
          .optional()
          .describe(
            "Record type (record:a, record:cname, etc.). Searches all types if omitted."
          ),
        zone: z.string().optional().describe("Filter by zone FQDN"),
        name: z
          .string()
          .optional()
          .describe("Filter by record name (regex supported)"),
        view: z.string().optional().describe("Filter by DNS view"),
        ipv4addr: z
          .string()
          .optional()
          .describe("Filter A records by IP address"),
      },
    },
    async (args) => {
      const typesToSearch = args.type ? [args.type] : DNS_RECORD_TYPES;
      const allResults: unknown[] = [];

      for (const recordType of typesToSearch) {
        const params: Record<string, string> = {
          _return_fields: "name,view,zone,comment,ttl,extattrs",
        };

        // Add type-specific return fields
        switch (recordType) {
          case "record:a":
            params["_return_fields"] += ",ipv4addr";
            if (args.ipv4addr) params["ipv4addr"] = args.ipv4addr;
            break;
          case "record:aaaa":
            params["_return_fields"] += ",ipv6addr";
            break;
          case "record:cname":
            params["_return_fields"] += ",canonical";
            break;
          case "record:mx":
            params["_return_fields"] += ",mail_exchanger,preference";
            break;
          case "record:txt":
            params["_return_fields"] += ",text";
            break;
          case "record:ptr":
            params["_return_fields"] += ",ptrdname,ipv4addr";
            break;
          case "record:srv":
            params["_return_fields"] += ",target,port,priority,weight";
            break;
        }

        if (args.zone) params["zone"] = args.zone;
        if (args.name) params["name~"] = args.name;
        if (args.view) params["view"] = args.view;

        try {
          const results = await client.getAll(recordType, params);
          allResults.push(...results);
        } catch {
          // Skip types that return errors (e.g., no records of that type)
        }
      }

      return {
        content: [{ type: "text", text: JSON.stringify(allResults, null, 2) }],
      };
    }
  );

  // get_dns_record
  server.registerTool(
    "get_dns_record",
    {
      description: "Get a specific DNS record by its WAPI object reference",
      inputSchema: {
        ref: z
          .string()
          .describe(
            "WAPI object reference (e.g. record:a/ZG5z...)"
          ),
      },
    },
    async (args) => {
      const result = await client.get(args.ref, {
        _return_fields: "name,view,zone,comment,ttl,extattrs,ipv4addr,ipv6addr,canonical,mail_exchanger,preference,text,ptrdname,target,port,priority,weight",
      });
      return {
        content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  // Write operations (gated by --enable-write)
  if (config.enableWrite) {
    // create_dns_record
    server.registerTool(
      "create_dns_record",
      {
        description: "Create a new DNS record (A, AAAA, CNAME, TXT, etc.)",
        inputSchema: {
          type: z
            .enum(DNS_RECORD_TYPES)
            .describe("Record type (record:a, record:cname, etc.)"),
          name: z.string().describe("Record name (FQDN)"),
          view: z.string().optional().describe("DNS view (default view if omitted)"),
          ttl: z.number().optional().describe("Time to live in seconds"),
          comment: z.string().optional().describe("Comment for the record"),
          // Type-specific fields
          ipv4addr: z.string().optional().describe("IPv4 address (for A records)"),
          ipv6addr: z.string().optional().describe("IPv6 address (for AAAA records)"),
          canonical: z.string().optional().describe("Canonical name (for CNAME records)"),
          text: z.string().optional().describe("Text data (for TXT records)"),
          mail_exchanger: z.string().optional().describe("Mail exchanger (for MX records)"),
          preference: z.number().optional().describe("Preference/priority (for MX records)"),
          ptrdname: z.string().optional().describe("PTR domain name (for PTR records)"),
          target: z.string().optional().describe("Target server (for SRV records)"),
          port: z.number().optional().describe("Port (for SRV records)"),
          priority: z.number().optional().describe("Priority (for SRV records)"),
          weight: z.number().optional().describe("Weight (for SRV records)"),
        },
      },
      async (args) => {
        const body: Record<string, unknown> = {
          name: args.name,
        };

        if (args.view) body.view = args.view;
        if (args.ttl) body.ttl = args.ttl;
        if (args.comment) body.comment = args.comment;

        // Add type-specific fields
        switch (args.type) {
          case "record:a":
            if (!args.ipv4addr) throw new Error("ipv4addr is required for A records");
            body.ipv4addr = args.ipv4addr;
            break;
          case "record:aaaa":
            if (!args.ipv6addr) throw new Error("ipv6addr is required for AAAA records");
            body.ipv6addr = args.ipv6addr;
            break;
          case "record:cname":
            if (!args.canonical) throw new Error("canonical is required for CNAME records");
            body.canonical = args.canonical;
            break;
          case "record:txt":
            if (!args.text) throw new Error("text is required for TXT records");
            body.text = args.text;
            break;
          case "record:mx":
            if (!args.mail_exchanger) throw new Error("mail_exchanger is required for MX records");
            body.mail_exchanger = args.mail_exchanger;
            body.preference = args.preference ?? 10;
            break;
          case "record:ptr":
            if (!args.ptrdname) throw new Error("ptrdname is required for PTR records");
            body.ptrdname = args.ptrdname;
            if (args.ipv4addr) body.ipv4addr = args.ipv4addr;
            break;
          case "record:srv":
            if (!args.target) throw new Error("target is required for SRV records");
            if (!args.port) throw new Error("port is required for SRV records");
            body.target = args.target;
            body.port = args.port;
            body.priority = args.priority ?? 0;
            body.weight = args.weight ?? 0;
            break;
        }

        const result = await client.post(args.type, body);
        return {
          content: [
            {
              type: "text",
              text: `Created ${args.type}: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }
    );

    // update_dns_record
    server.registerTool(
      "update_dns_record",
      {
        description: "Update an existing DNS record",
        inputSchema: {
          ref: z.string().describe("WAPI object reference (e.g. record:a/ZG5z...)"),
          ttl: z.number().optional().describe("New TTL in seconds"),
          comment: z.string().optional().describe("New comment"),
          // Type-specific update fields
          ipv4addr: z.string().optional().describe("New IPv4 address (for A records)"),
          ipv6addr: z.string().optional().describe("New IPv6 address (for AAAA records)"),
          canonical: z.string().optional().describe("New canonical name (for CNAME records)"),
          text: z.string().optional().describe("New text data (for TXT records)"),
        },
      },
      async (args) => {
        const body: Record<string, unknown> = {};
        if (args.ttl !== undefined) body.ttl = args.ttl;
        if (args.comment !== undefined) body.comment = args.comment;
        if (args.ipv4addr !== undefined) body.ipv4addr = args.ipv4addr;
        if (args.ipv6addr !== undefined) body.ipv6addr = args.ipv6addr;
        if (args.canonical !== undefined) body.canonical = args.canonical;
        if (args.text !== undefined) body.text = args.text;

        if (Object.keys(body).length === 0) {
          throw new Error("At least one field must be provided for update");
        }

        const result = await client.put(args.ref, body);
        return {
          content: [
            {
              type: "text",
              text: `Updated record: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }
    );

    // delete_dns_record
    server.registerTool(
      "delete_dns_record",
      {
        description: "Delete a DNS record",
        inputSchema: {
          ref: z.string().describe("WAPI object reference (e.g. record:a/ZG5z...)"),
        },
      },
      async (args) => {
        const result = await client.delete(args.ref);
        return {
          content: [
            {
              type: "text",
              text: `Deleted record ${args.ref}: ${JSON.stringify(result, null, 2)}`,
            },
          ],
        };
      }
    );
  }
}
