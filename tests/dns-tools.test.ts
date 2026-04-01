import { describe, it, expect, beforeEach } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WapiClient } from "../src/client.js";
import { Config } from "../src/config.js";
import { registerDnsTools } from "../src/traditional/tools/dns.js";

const mockConfig: Config = {
  host: "https://infoblox.example.com",
  wapiVersion: "2.13",
  username: "admin",
  password: "infoblox",
  verifySsl: true,
  maxResults: 1000,
  enableWrite: false,
};

describe("DNS Tools", () => {
  let server: McpServer;
  let client: WapiClient;

  beforeEach(() => {
    server = new McpServer({
      name: "test-server",
      version: "1.0.0",
    });
    client = new WapiClient(mockConfig);
  });

  describe("Read-only mode", () => {
    it("should register without errors in read-only mode", () => {
      expect(() => {
        registerDnsTools(server, client, mockConfig);
      }).not.toThrow();
    });
  });

  describe("Write mode", () => {
    it("should register without errors in write mode", () => {
      const writeConfig = { ...mockConfig, enableWrite: true };
      expect(() => {
        registerDnsTools(server, client, writeConfig);
      }).not.toThrow();
    });
  });
});
