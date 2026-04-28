/**
 * MCP Server Scanner
 *
 * Connects to an MCP server via stdio or SSE and extracts tool definitions.
 */
import type { ToolDefinition } from "./analyzer.js";
export declare function scanStdioServer(command: string, args?: string[], env?: Record<string, string>): Promise<ToolDefinition[]>;
/**
 * Parse tool definitions from a JSON file (for offline analysis)
 */
export declare function parseToolsFromJSON(json: string): ToolDefinition[];
