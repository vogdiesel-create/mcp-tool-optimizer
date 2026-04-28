/**
 * MCP Tool Description Analyzer
 *
 * Analyzes tool descriptions for quality issues that cause:
 * - Context window bloat (descriptions too long)
 * - Agent confusion (ambiguous tool selection)
 * - Poor parameter understanding (missing/vague param descriptions)
 * - Hallucinated usage (descriptions that mislead agents)
 */
export interface ToolDefinition {
    name: string;
    description?: string;
    inputSchema?: {
        type?: string;
        properties?: Record<string, {
            type?: string;
            description?: string;
            enum?: string[];
            default?: unknown;
            required?: boolean;
        }>;
        required?: string[];
    };
}
export interface Issue {
    severity: "critical" | "warning" | "info";
    code: string;
    message: string;
    suggestion?: string;
}
export interface ToolAnalysis {
    tool: string;
    score: number;
    tokenEstimate: number;
    issues: Issue[];
    optimizedDescription?: string;
    optimizedParams?: Record<string, string>;
}
export interface ServerAnalysis {
    serverName: string;
    totalTools: number;
    overallScore: number;
    totalTokenEstimate: number;
    optimizedTokenEstimate: number;
    tokenSavings: number;
    tokenSavingsPercent: number;
    tools: ToolAnalysis[];
    summary: {
        critical: number;
        warning: number;
        info: number;
    };
}
export declare function analyzeTool(tool: ToolDefinition): ToolAnalysis;
export declare function analyzeServer(serverName: string, tools: ToolDefinition[]): ServerAnalysis;
