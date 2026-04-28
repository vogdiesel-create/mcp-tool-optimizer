/**
 * MCP Tool Optimizer
 *
 * Analyze and optimize MCP server tool descriptions for better AI agent performance.
 * 97.1% of MCP tool descriptions have quality issues. This tool finds and fixes them.
 *
 * Usage:
 *   - CLI: npx mcp-tool-optimizer demo
 *   - Library: import { analyzeTool, analyzeServer } from 'mcp-tool-optimizer'
 */

export { analyzeTool, analyzeServer } from "./analyzer.js";
export type { ToolDefinition, ToolAnalysis, ServerAnalysis, Issue } from "./analyzer.js";
export { formatConsole, formatJSON, formatMarkdown } from "./formatter.js";
export { scanStdioServer, parseToolsFromJSON } from "./scanner.js";
