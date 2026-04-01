import { WapiClient, WapiError } from "../client.js";
import { Config } from "../config.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export interface ExecuteWapiCallInput {
  method: HttpMethod;
  path: string;
  body?: unknown;
}

export interface ExecuteWapiCallResult {
  success: boolean;
  data?: unknown;
  error?: string;
  status?: number;
}

const WRITE_METHODS: HttpMethod[] = ["POST", "PUT", "DELETE"];
const MAX_REQUESTS_PER_SECOND = 10;

export class WapiExecutor {
  private requestTimestamps: number[] = [];

  constructor(
    private readonly client: WapiClient,
    private readonly config: Config
  ) {}

  private async enforceRateLimit(): Promise<void> {
    const now = Date.now();
    // Remove timestamps older than 1 second
    this.requestTimestamps = this.requestTimestamps.filter(
      (t) => now - t < 1000
    );

    if (this.requestTimestamps.length >= MAX_REQUESTS_PER_SECOND) {
      const oldest = this.requestTimestamps[0]!;
      const waitMs = 1000 - (now - oldest);
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
    }

    this.requestTimestamps.push(Date.now());
  }

  private auditLog(input: ExecuteWapiCallInput): void {
    const ts = new Date().toISOString();
    process.stderr.write(
      `[infoblox-mcp:audit] ${ts} ${input.method} ${input.path}\n`
    );
  }

  async execute(input: ExecuteWapiCallInput): Promise<ExecuteWapiCallResult> {
    const { method, path, body } = input;

    // Gate write operations
    if (WRITE_METHODS.includes(method) && !this.config.enableWrite) {
      return {
        success: false,
        error: `Write operations are disabled. Pass --enable-write to enable ${method} requests.`,
      };
    }

    await this.enforceRateLimit();
    this.auditLog(input);

    try {
      const data = await this.client.request(path, { method, body });
      return { success: true, data };
    } catch (err) {
      if (err instanceof WapiError) {
        return { success: false, error: err.message, status: err.status };
      }
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}
