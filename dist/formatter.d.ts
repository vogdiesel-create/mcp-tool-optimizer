/**
 * Output formatters for MCP Tool Optimizer results
 */
import type { ServerAnalysis } from "./analyzer.js";
export declare function formatConsole(analysis: ServerAnalysis): string;
export declare function formatJSON(analysis: ServerAnalysis): string;
export declare function formatMarkdown(analysis: ServerAnalysis): string;
