import { describe, it, expect, beforeEach, vi } from "vitest";
import { WapiClient, WapiError } from "../src/client.js";
import { Config } from "../src/config.js";

// Mock fetch globally
global.fetch = vi.fn();

const mockConfig: Config = {
  host: "https://infoblox.example.com",
  wapiVersion: "2.13",
  username: "admin",
  password: "infoblox",
  verifySsl: true,
  maxResults: 1000,
  enableWrite: false,
};

describe("WapiClient", () => {
  let client: WapiClient;

  beforeEach(() => {
    client = new WapiClient(mockConfig);
    vi.clearAllMocks();
  });

  describe("request", () => {
    it("should make a GET request successfully", async () => {
      const mockResponse = { result: "success" };
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockResponse,
      });

      const result = await client.get("network");

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/wapi/v2.13/network"),
        expect.objectContaining({
          method: "GET",
          headers: expect.objectContaining({
            Authorization: expect.stringContaining("Basic"),
          }),
        })
      );
      expect(result).toEqual(mockResponse);
    });

    it("should handle POST requests with body", async () => {
      const mockResponse = { ref: "network/ZG5z..." };
      const postBody = { network: "10.0.0.0/8" };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        status: 201,
        json: async () => mockResponse,
      });

      const result = await client.post("network", postBody);

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/wapi/v2.13/network"),
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify(postBody),
        })
      );
      expect(result).toEqual(mockResponse);
    });

    it("should handle PUT requests", async () => {
      const mockResponse = { ref: "network/ZG5z..." };
      const putBody = { comment: "Updated network" };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => mockResponse,
      });

      const result = await client.put("network/ZG5z...", putBody);

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/wapi/v2.13/network/ZG5z..."),
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify(putBody),
        })
      );
      expect(result).toEqual(mockResponse);
    });

    it("should handle DELETE requests", async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ref: "network/ZG5z..." }),
      });

      const result = await client.delete("network/ZG5z...");

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/wapi/v2.13/network/ZG5z..."),
        expect.objectContaining({
          method: "DELETE",
        })
      );
      expect(result).toBeDefined();
    });

    it("should handle 204 No Content responses", async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        status: 204,
      });

      const result = await client.delete("network/ZG5z...");

      expect(result).toBeUndefined();
    });

    it("should throw WapiError on failed requests", async () => {
      const errorText = JSON.stringify({
        text: "Network not found",
      });

      (global.fetch as any).mockResolvedValue({
        ok: false,
        status: 404,
        text: async () => errorText,
      });

      await expect(client.get("network/invalid")).rejects.toThrow(WapiError);
      await expect(client.get("network/invalid")).rejects.toThrow(
        "Network not found"
      );
    });

    it("should handle error responses without JSON", async () => {
      (global.fetch as any).mockResolvedValueOnce({
        ok: false,
        status: 500,
        text: async () => "Internal Server Error",
      });

      await expect(client.get("network")).rejects.toThrow(WapiError);
    });
  });

  describe("getAll", () => {
    it("should fetch all pages of results", async () => {
      const page1 = {
        result: [{ network: "10.0.0.0/8" }],
        next_page_id: "page2",
      };
      const page2 = {
        result: [{ network: "192.168.0.0/16" }],
      };

      (global.fetch as any)
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => page1,
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: async () => page2,
        });

      const results = await client.getAll("network");

      expect(results).toHaveLength(2);
      expect(results[0]).toEqual({ network: "10.0.0.0/8" });
      expect(results[1]).toEqual({ network: "192.168.0.0/16" });
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it("should handle single page results", async () => {
      const response = {
        result: [{ network: "10.0.0.0/8" }],
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => response,
      });

      const results = await client.getAll("network");

      expect(results).toHaveLength(1);
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it("should pass params correctly with pagination", async () => {
      const response = {
        result: [{ network: "10.0.0.0/8" }],
      };

      (global.fetch as any).mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => response,
      });

      await client.getAll("network", { network_view: "default" });

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("network_view=default"),
        expect.any(Object)
      );
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining("_paging=1"),
        expect.any(Object)
      );
    });
  });
});
