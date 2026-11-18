/**
 * GamePad WebMCP & Remote MCP Contracts
 * Standard JSON-RPC / MCP tool schemas for Agent-Native Gaming Platform
 */

export interface McpToolSchema {
  type: 'object';
  properties: Record<string, {
    type: string;
    description?: string;
    enum?: string[];
    items?: Record<string, unknown>;
  }>;
  required?: string[];
}

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: McpToolSchema;
  /** Layer in the GamePad hierarchy */
  tier: 'platform' | 'category' | 'game';
  category?: 'card' | 'puzzle' | 'kids' | 'core';
  gameSlug?: string;
}

export interface McpCallerContext {
  playerId?: string;
  seatId?: string;
  isSpectator?: boolean;
  authToken?: string;
}

export interface McpToolCallRequest {
  name: string;
  arguments: Record<string, unknown>;
  context?: McpCallerContext;
}

export interface McpToolCallResponse {
  content: Array<{
    type: 'text' | 'json';
    text?: string;
    data?: unknown;
  }>;
  isError?: boolean;
}

export interface IWebMcpProvider {
  /** Return all registered tool definitions matching caller tier/permissions */
  listTools(context?: McpCallerContext): McpToolDefinition[];
  /** Execute an MCP tool call with strict boundary validation */
  callTool(request: McpToolCallRequest): Promise<McpToolCallResponse>;
}
