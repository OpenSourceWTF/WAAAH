#!/usr/bin/env node
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import axios from 'axios';

import { MCP_TOOL_DEFINITIONS } from '@opensourcewtf/waaah-types';

// Parse CLI args for --url
const urlArgIndex = process.argv.indexOf('--url');
const cliUrl = urlArgIndex !== -1 && process.argv[urlArgIndex + 1]
  ? process.argv[urlArgIndex + 1]
  : undefined;

const SERVER_URL = cliUrl || process.env.WAAAH_SERVER_URL || 'http://localhost:3000';
const AGENT_ID = process.env.AGENT_ID || 'unknown-agent';
const AGENT_ROLE = process.env.AGENT_ROLE || 'developer';
const WAAAH_API_KEY = process.env.WAAAH_API_KEY;

// Track server availability
let serverAvailable = false;
let lastHealthCheck = 0;
const HEALTH_CHECK_INTERVAL_MS = 30_000; // Re-check every 30s

/**
 * Check if the WAAAH backend server is reachable.
 * Non-blocking - returns false on any error.
 */
async function checkServerHealth(): Promise<boolean> {
  try {
    const response = await axios.get(`${SERVER_URL}/health`, { timeout: 5000 });
    return response.status === 200 && response.data?.status === 'ok';
  } catch {
    return false;
  }
}

/**
 * Get server availability, with periodic re-checking.
 */
async function isServerAvailable(): Promise<boolean> {
  const now = Date.now();
  if (now - lastHealthCheck > HEALTH_CHECK_INTERVAL_MS) {
    serverAvailable = await checkServerHealth();
    lastHealthCheck = now;
  }
  return serverAvailable;
}

// Configure axios to send API key with all requests
if (WAAAH_API_KEY) {
  axios.defaults.headers.common['X-API-Key'] = WAAAH_API_KEY;
}

console.error(`[WAAAH Proxy] Starting for agent ${AGENT_ID} (${AGENT_ROLE}) -> ${SERVER_URL}`);

const server = new Server(
  {
    name: 'waaah-proxy',
    version: '0.1.0',
  },
  {
    capabilities: {
      tools: {},
      resources: {}, // Declare resources capability so handler is allowed
    },
  }
);

// List Tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: MCP_TOOL_DEFINITIONS as any,
  };
});

// List Resources (empty - WAAAH doesn't use MCP resources)
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [],
  };
});

// Call Tool
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  // Inject agent ID if missing (for convenience)
  const payload = { ...args };
  if (name === 'register_agent' && !payload.agentId) payload.agentId = AGENT_ID;
  if (name === 'wait_for_prompt' && !payload.agentId) payload.agentId = AGENT_ID;

  // Check server availability first
  const available = await isServerAvailable();
  if (!available) {
    console.error(`[Proxy] Server unavailable at ${SERVER_URL}, cannot call ${name}`);
    return {
      content: [{
        type: 'text',
        text: `WAAAH Backend Unavailable: Cannot reach ${SERVER_URL}. ` +
          `Please ensure the WAAAH server is running (pnpm dev in the WAAAH repo). ` +
          `Tool: ${name}`
      }],
      isError: true,
    };
  }

  try {
    console.error(`[Proxy] Calling remote tool: ${name}`);

    // Forward to HTTP Server
    const response = await axios.post(`${SERVER_URL}/mcp/tools/${name}`, payload);

    console.error(`[Proxy] Remote tool success: ${name}`);
    return {
      content: response.data.content,
      isError: response.data.isError
    };
  } catch (error: any) {
    console.error(`[Proxy] Error calling ${name}:`, error.message);

    // If it's a connection error, mark server as unavailable
    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      serverAvailable = false;
      return {
        content: [{
          type: 'text',
          text: `WAAAH Backend Unavailable: ${SERVER_URL} is not responding. ` +
            `Start the WAAAH server with 'pnpm dev' or check your WAAAH_SERVER_URL config.`
        }],
        isError: true,
      };
    }

    const errorMessage = error.response?.data?.error || error.message;
    return {
      content: [{ type: 'text', text: `Proxy Error: ${errorMessage}` }],
      isError: true,
    };
  }
});

async function run() {
  // Non-blocking startup health check - warn but don't crash
  const healthy = await checkServerHealth();
  if (healthy) {
    serverAvailable = true;
    lastHealthCheck = Date.now();
    console.error(`[WAAAH Proxy] Backend server is available at ${SERVER_URL}`);
  } else {
    console.error(`[WAAAH Proxy] ⚠️  WARNING: Backend server not reachable at ${SERVER_URL}`);
    console.error(`[WAAAH Proxy] Tool calls will fail until the server is started.`);
    console.error(`[WAAAH Proxy] Start the server with: cd /path/to/WAAAH && pnpm dev`);
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[WAAAH Proxy] Connected via Stdio');
}

run().catch((error) => {
  console.error('[WAAAH Proxy] Fatal error:', error);
  process.exit(1);
});
