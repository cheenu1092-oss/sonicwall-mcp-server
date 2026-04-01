import { Config } from "./config.js";

export interface WapiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  params?: Record<string, string | number | boolean>;
  body?: unknown;
}

export class WapiError extends Error {
  constructor(
    public readonly status: number,
    public readonly text: string,
    message: string
  ) {
    super(message);
    this.name = "WapiError";
  }
}

export class WapiClient {
  private readonly baseUrl: string;
  private readonly authHeader: string;

  constructor(private readonly config: Config) {
    this.baseUrl = `${config.host}/wapi/v${config.wapiVersion}`;
    this.authHeader =
      "Basic " +
      Buffer.from(`${config.username}:${config.password}`).toString("base64");
  }

  async request<T = unknown>(
    path: string,
    options: WapiRequestOptions = {}
  ): Promise<T> {
    const { method = "GET", params, body } = options;

    const url = new URL(`${this.baseUrl}/${path.replace(/^\//, "")}`);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        url.searchParams.set(k, String(v));
      }
    }

    const fetchOptions: RequestInit = {
      method,
      headers: {
        Authorization: this.authHeader,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    };

    if (body !== undefined) {
      fetchOptions.body = JSON.stringify(body);
    }

    // Node.js TLS verification bypass: set env var before fetch if needed.
    // The caller is responsible for setting NODE_TLS_REJECT_UNAUTHORIZED=0
    // when INFOBLOX_VERIFY_SSL=false (handled in config.ts startup).
    const res = await fetch(url.toString(), fetchOptions);

    if (!res.ok) {
      const text = await res.text();
      let message = `WAPI error ${res.status}`;
      try {
        const parsed = JSON.parse(text) as { text?: string };
        if (parsed.text) message = parsed.text;
      } catch {
        // use raw text
        if (text) message = text;
      }
      throw new WapiError(res.status, text, message);
    }

    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  }

  async get<T = unknown>(
    path: string,
    params?: Record<string, string | number | boolean>
  ): Promise<T> {
    return this.request<T>(path, { method: "GET", params });
  }

  async post<T = unknown>(
    path: string,
    body?: unknown,
    params?: Record<string, string | number | boolean>
  ): Promise<T> {
    return this.request<T>(path, { method: "POST", body, params });
  }

  async put<T = unknown>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, { method: "PUT", body });
  }

  async delete<T = unknown>(path: string): Promise<T> {
    return this.request<T>(path, { method: "DELETE" });
  }

  /**
   * Fetch all pages of results automatically.
   */
  async getAll<T = Record<string, unknown>>(
    path: string,
    params: Record<string, string | number | boolean> = {}
  ): Promise<T[]> {
    const pageParams: Record<string, string | number | boolean> = {
      ...params,
      _paging: 1,
      _return_as_object: 1,
      _max_results: this.config.maxResults,
    };

    const results: T[] = [];
    let pageId: string | undefined;

    do {
      if (pageId) pageParams["_page_id"] = pageId;
      const page = await this.get<{ result: T[]; next_page_id?: string }>(
        path,
        pageParams
      );
      results.push(...(page.result ?? []));
      pageId = page.next_page_id;
    } while (pageId);

    return results;
  }
}
