# SonicWall MCP Server - Status

**Created:** 2026-04-01 08:49 AM PST
**Status:** INCOMPLETE - Blocked on Claude Code API credits

## What's Done
- ✅ BUILD_TASK.md with complete specification
- ✅ Basic structure copied from infoblox-mcp-server
- ✅ package.json updated for sonicwall

## What's Needed
- ❌ SonicWall API client implementation (src/client.ts needs rewrite for SonicWall NSM REST API)
- ❌ Tool implementations (firewall, objects, VPN, NAT, system)
- ❌ Tests adaptation for SonicWall
- ❌ README.md and SPEC.md
- ❌ Git commit and push

## Blocker
Claude Code hit API credit limit during build. The copied structure from Infoblox won't work as-is because SonicWall uses a different API (REST vs WAPI), different auth (X-SNWL-Token vs cookies), and different object model.

## Next Steps
1. Top up Claude Code API credits, OR
2. Manually implement following BUILD_TASK.md specification, OR  
3. Use a different coding agent with available credits

## Reference
- BUILD_TASK.md has full specification
- ~/clawd/projects/infoblox-mcp-server is the reference pattern
- SonicWall NSM API: https://www.sonicwall.com/support/technical-documentation/
