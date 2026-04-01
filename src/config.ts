export interface Config {
  host: string;
  wapiVersion: string;
  username: string;
  password: string;
  verifySsl: boolean;
  maxResults: number;
  enableWrite: boolean;
}

function requireEnv(name: string): string {
  const val = process.env[name];
  if (!val) throw new Error(`Required environment variable ${name} is not set`);
  return val;
}

export function loadConfig(): Config {
  const verifySsl = process.env["INFOBLOX_VERIFY_SSL"] !== "false";

  // Allow self-signed certs when SSL verification is disabled
  if (!verifySsl) {
    process.env["NODE_TLS_REJECT_UNAUTHORIZED"] = "0";
  }

  return {
    host: requireEnv("INFOBLOX_HOST").replace(/\/$/, ""),
    wapiVersion: process.env["INFOBLOX_WAPI_VERSION"] ?? "2.13",
    username: requireEnv("INFOBLOX_USERNAME"),
    password: requireEnv("INFOBLOX_PASSWORD"),
    verifySsl,
    maxResults: parseInt(process.env["INFOBLOX_MAX_RESULTS"] ?? "1000", 10),
    enableWrite: process.argv.includes("--enable-write"),
  };
}
