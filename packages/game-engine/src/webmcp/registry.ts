import type {
  McpToolDefinition,
  McpToolCallRequest,
  McpToolCallResponse,
  McpCallerContext,
  IWebMcpProvider
} from '@crickiq/shared';

export type ToolHandler = (args: Record<string, unknown>, context?: McpCallerContext) => Promise<unknown> | unknown;

interface RegisteredTool {
  definition: McpToolDefinition;
  handler: ToolHandler;
}

export class WebMcpRegistry implements IWebMcpProvider {
  private static instance: WebMcpRegistry;
  private tools = new Map<string, RegisteredTool>();

  public static getInstance(): WebMcpRegistry {
    if (!WebMcpRegistry.instance) {
      WebMcpRegistry.instance = new WebMcpRegistry();
    }
    return WebMcpRegistry.instance;
  }

  /**
   * Register a tool definition and its handler
   */
  public registerTool(definition: McpToolDefinition, handler: ToolHandler): void {
    if (this.tools.has(definition.name)) {
      console.warn(`[WebMCP] Overwriting previously registered tool: ${definition.name}`);
    }
    this.tools.set(definition.name, { definition, handler });
  }

  /**
   * Unregister a tool by name (e.g. when exiting a game arena)
   */
  public unregisterTool(name: string): boolean {
    return this.tools.delete(name);
  }

  /**
   * Unregister all tools belonging to a specific game
   */
  public unregisterGameTools(gameSlug: string): void {
    for (const [name, tool] of this.tools.entries()) {
      if (tool.definition.gameSlug === gameSlug) {
        this.tools.delete(name);
      }
    }
  }

  /**
   * List all registered tools accessible to the caller
   */
  public listTools(_context?: McpCallerContext): McpToolDefinition[] {
    return Array.from(this.tools.values()).map(t => t.definition);
  }

  /**
   * Execute an MCP tool call with parameter and error validation
   */
  public async callTool(request: McpToolCallRequest): Promise<McpToolCallResponse> {
    const tool = this.tools.get(request.name);
    if (!tool) {
      return {
        isError: true,
        content: [{
          type: 'text',
          text: `Tool not found: "${request.name}". Call listTools() to see currently available tools.`
        }]
      };
    }

    // Validate required parameters
    const schema = tool.definition.inputSchema;
    if (schema.required) {
      for (const reqField of schema.required) {
        if (request.arguments[reqField] === undefined || request.arguments[reqField] === null) {
          return {
            isError: true,
            content: [{
              type: 'text',
              text: `Missing required parameter "${reqField}" for tool "${request.name}".`
            }]
          };
        }
      }
    }

    try {
      const result = await tool.handler(request.arguments, request.context);
      return {
        isError: false,
        content: [{
          type: 'json',
          data: result,
          text: typeof result === 'string' ? result : JSON.stringify(result, null, 2)
        }]
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        isError: true,
        content: [{
          type: 'text',
          text: `Tool execution failed: ${message}`
        }]
      };
    }
  }

  /**
   * Attach WebMCP to global browser window for in-browser agent discovery
   */
  public attachToBrowserWindow(): void {
    if (typeof window === 'undefined') return;
    const globalObj = window as unknown as Record<string, unknown>;
    globalObj.__GAMEPAD_WEBMCP__ = {
      version: '1.0.0',
      listTools: (ctx?: McpCallerContext) => this.listTools(ctx),
      callTool: (name: string, args: Record<string, unknown>, ctx?: McpCallerContext) =>
        this.callTool({ name, arguments: args, context: ctx })
    };
  }
}

export const webMcp = WebMcpRegistry.getInstance();
