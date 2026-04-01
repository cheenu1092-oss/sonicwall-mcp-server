# SonicWall MCP Server Build Task

## Objective
Build a Model Context Protocol (MCP) server for SonicWall NSM (Network Security Manager) following the exact pattern used in infoblox-mcp-server and fortinet-mcp-server.

## Reference Implementation
Use `~/clawd/projects/infoblox-mcp-server` as the primary reference for structure and patterns.

## Requirements

### 1. Project Structure
```
sonicwall-mcp-server/
├── src/
│   ├── client.ts           # SonicWall API client (REST API)
│   ├── config.ts           # Configuration management
│   ├── traditional/
│   │   ├── index.ts        # Traditional MCP mode entrypoint
│   │   └── tools/
│   │       ├── firewall.ts    # Firewall policy tools
│   │       ├── objects.ts     # Address/service objects
│   │       ├── vpn.ts         # VPN configuration tools
│   │       ├── nat.ts         # NAT policy tools
│   │       └── system.ts      # System info & monitoring
│   └── code-mode/
│       ├── index.ts        # Code mode entrypoint
│       └── executor.ts     # Code execution wrapper
├── tests/
│   ├── client.test.ts
│   └── *-tools.test.ts     # Test each tool category
├── docs/
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── .gitignore
├── README.md
└── SPEC.md
```

### 2. SonicWall API Details
- **API:** SonicWall NSM REST API (v7.x)
- **Authentication:** API token-based (X-SNWL-Token header)
- **Base URL:** `https://{host}/api/sonicos/`
- **API Docs:** https://www.sonicwall.com/support/technical-documentation/

### 3. Tool Categories (Phase 1 - Read Only)

#### Firewall Tools (`firewall.ts`)
- `list_firewall_policies` - List access rules
- `get_firewall_policy` - Get specific rule details
- `list_zones` - List security zones

#### Objects Tools (`objects.ts`)
- `list_address_objects` - List address objects
- `list_address_groups` - List address groups
- `list_service_objects` - List service objects
- `list_service_groups` - List service groups

#### VPN Tools (`vpn.ts`)
- `list_vpn_tunnels` - List VPN tunnels
- `get_vpn_status` - Get VPN tunnel status
- `list_vpn_policies` - List VPN policies

#### NAT Tools (`nat.ts`)
- `list_nat_policies` - List NAT policies
- `get_nat_policy` - Get specific NAT policy

#### System Tools (`system.ts`)
- `get_system_info` - Get system information
- `get_firmware_version` - Get firmware version
- `list_interfaces` - List network interfaces
- `get_interface_status` - Get interface status

### 4. Phase 2 - Write Operations (--enable-write flag)
Add after Phase 1:
- `create_firewall_policy`
- `update_firewall_policy`
- `delete_firewall_policy`
- `create_address_object`
- `delete_address_object`
- `create_service_object`
- `delete_service_object`

### 5. Implementation Details

#### Client (`client.ts`)
- Use `fetch` for HTTP requests
- Handle SonicWall API authentication (X-SNWL-Token)
- Error handling for API responses
- Pagination support
- HTTPS certificate validation options

#### Config (`config.ts`)
```typescript
interface Config {
  host: string;          // SonicWall host/IP
  apiToken: string;      // API token
  port?: number;         // Default 443
  enableWrite: boolean;  // Enable write operations
  verifySSL?: boolean;   // SSL verification (default true)
}
```

#### Tool Pattern
Follow infoblox pattern:
1. Use Zod for input validation
2. Return JSON as text content
3. Gate write operations behind `config.enableWrite`
4. Proper error handling
5. Add comments and descriptions

### 6. Tests (vitest)
- Client API tests (mocked responses)
- Each tool category test file
- Test read operations
- Test write operations (when enabled)
- Test error cases

### 7. Package.json Scripts
```json
{
  "scripts": {
    "build": "tsup src/traditional/index.ts src/code-mode/index.ts --format esm --dts --clean",
    "test": "vitest run",
    "start:traditional": "node dist/traditional/index.js",
    "start:code-mode": "node dist/code-mode/index.js"
  }
}
```

### 8. Documentation

#### README.md
- Overview of SonicWall MCP server
- Installation instructions
- Configuration (env vars or config file)
- Usage examples for both modes
- Tool reference (brief)

#### SPEC.md
- Full API specification
- Tool schemas
- Examples
- Known limitations

## Deliverables
1. ✅ Full project scaffolded with all files
2. ✅ SonicWall API client implementation
3. ✅ All Phase 1 tools (read-only)
4. ✅ Phase 2 tools (write operations, gated)
5. ✅ Comprehensive tests (vitest)
6. ✅ Documentation (README.md, SPEC.md)
7. ✅ All dependencies in package.json
8. ✅ Build and test scripts working
9. ✅ Git committed and pushed to GitHub

## Notes
- Follow TypeScript best practices
- Use ESM modules (`"type": "module"`)
- Keep it similar to infoblox-mcp-server for consistency
- Test locally before committing
- SonicWall API documentation: https://www.sonicwall.com/support/technical-documentation/
