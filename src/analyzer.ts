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
  score: number; // 0-100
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

// Rough token estimation (1 token ~= 4 chars for English)
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function analyzeToolName(name: string): Issue[] {
  const issues: Issue[] = [];

  if (name.length > 64) {
    issues.push({
      severity: "warning",
      code: "NAME_TOO_LONG",
      message: `Tool name "${name}" is ${name.length} chars. Keep under 64.`,
      suggestion: name.substring(0, 64),
    });
  }

  if (!/^[a-z][a-z0-9_]*$/.test(name) && !/^[a-z][a-zA-Z0-9]*$/.test(name)) {
    issues.push({
      severity: "warning",
      code: "NAME_FORMAT",
      message: `Tool name "${name}" uses non-standard format. Use snake_case or camelCase.`,
    });
  }

  // Check for generic/ambiguous names
  const genericNames = ["run", "execute", "do", "process", "handle", "action", "tool", "func", "main"];
  if (genericNames.includes(name.toLowerCase())) {
    issues.push({
      severity: "critical",
      code: "NAME_GENERIC",
      message: `Tool name "${name}" is too generic. Agents can't distinguish it from other tools.`,
      suggestion: "Use a descriptive verb_noun pattern like 'search_documents' or 'create_invoice'",
    });
  }

  return issues;
}

function analyzeDescription(name: string, description: string | undefined): Issue[] {
  const issues: Issue[] = [];

  if (!description || description.trim().length === 0) {
    issues.push({
      severity: "critical",
      code: "DESC_MISSING",
      message: `Tool "${name}" has no description. Agents cannot determine when to use it.`,
      suggestion: `Add a 1-2 sentence description explaining what this tool does and when to use it.`,
    });
    return issues;
  }

  const desc = description.trim();

  // Too short
  if (desc.length < 20) {
    issues.push({
      severity: "warning",
      code: "DESC_TOO_SHORT",
      message: `Description is only ${desc.length} chars. Too brief for agents to understand usage context.`,
      suggestion: "Add when/why to use this tool, not just what it does.",
    });
  }

  // Too long (context window bloat)
  if (desc.length > 500) {
    issues.push({
      severity: "warning",
      code: "DESC_TOO_LONG",
      message: `Description is ${desc.length} chars (~${estimateTokens(desc)} tokens). This bloats the context window.`,
      suggestion: "Keep descriptions under 300 chars. Move detailed docs to a README, not the tool description.",
    });
  }

  if (desc.length > 1000) {
    issues.push({
      severity: "critical",
      code: "DESC_EXCESSIVE",
      message: `Description is ${desc.length} chars (~${estimateTokens(desc)} tokens). Severely impacts context budget.`,
      suggestion: "Cut to under 300 chars. Every token here is a token agents can't use for reasoning.",
    });
  }

  // Starts with "This tool" or "A tool" (wastes tokens stating the obvious)
  if (/^(this tool|a tool|tool that|this function|a function)/i.test(desc)) {
    issues.push({
      severity: "info",
      code: "DESC_REDUNDANT_PREFIX",
      message: `Description starts with "${desc.substring(0, 20)}...". The agent already knows it's a tool.`,
      suggestion: `Start with the action verb: "${desc.replace(/^(this tool|a tool|tool that|this function|a function)\s*/i, "")}"`,
    });
  }

  // No action verb
  const actionVerbs = /^(get|set|create|delete|update|search|find|list|fetch|send|check|validate|convert|generate|analyze|extract|parse|upload|download|read|write|query|lookup|calculate|compare|merge|split|format|transform|filter|sort|count|add|remove|move|copy|rename|open|close|start|stop|run|execute|submit|approve|reject|cancel|schedule|monitor|test|verify|export|import|connect|disconnect|subscribe|unsubscribe|publish|retrieve|process|scan|detect|classify|summarize|translate|encrypt|decrypt|compress|decompress|backup|restore|sync|reset|configure|enable|disable|install|uninstall|deploy|build|compile|debug)/i;
  if (!actionVerbs.test(desc)) {
    issues.push({
      severity: "info",
      code: "DESC_NO_ACTION_VERB",
      message: "Description doesn't start with an action verb. This helps agents understand the operation type.",
      suggestion: "Start with what the tool DOES: 'Searches...', 'Creates...', 'Fetches...'",
    });
  }

  // Contains implementation details agents don't need
  const implDetails = /(sql|http|rest|grpc|graphql|endpoint|api call|database|table|column|index|cache|queue|worker|cron|batch|retry|timeout|polling|webhook|callback)/i;
  if (implDetails.test(desc)) {
    issues.push({
      severity: "info",
      code: "DESC_IMPL_DETAILS",
      message: "Description contains implementation details. Agents need WHAT, not HOW.",
      suggestion: "Remove implementation details. Focus on the business action and expected result.",
    });
  }

  // Duplicate of tool name (just repeats the name as a sentence)
  const nameWords = name.replace(/[_-]/g, " ").toLowerCase();
  if (desc.toLowerCase().replace(/[^a-z\s]/g, "").trim() === nameWords) {
    issues.push({
      severity: "critical",
      code: "DESC_DUPLICATE_NAME",
      message: "Description just restates the tool name. Provides zero additional context.",
      suggestion: "Explain WHEN to use this tool and what it returns.",
    });
  }

  return issues;
}

function analyzeParameters(name: string, schema: ToolDefinition["inputSchema"]): Issue[] {
  const issues: Issue[] = [];

  if (!schema || !schema.properties) {
    return issues; // No params is fine for some tools
  }

  const props = schema.properties;
  const required = schema.required || [];
  const paramCount = Object.keys(props).length;

  // Too many parameters
  if (paramCount > 10) {
    issues.push({
      severity: "warning",
      code: "PARAMS_TOO_MANY",
      message: `Tool "${name}" has ${paramCount} parameters. Agents struggle with >10 params.`,
      suggestion: "Group related params into objects or split into multiple tools.",
    });
  }

  if (paramCount > 20) {
    issues.push({
      severity: "critical",
      code: "PARAMS_EXCESSIVE",
      message: `Tool "${name}" has ${paramCount} parameters. This will confuse agents.`,
      suggestion: "Split into multiple focused tools. Each tool should do one thing well.",
    });
  }

  for (const [paramName, paramDef] of Object.entries(props)) {
    // Missing description
    if (!paramDef.description || paramDef.description.trim().length === 0) {
      issues.push({
        severity: "warning",
        code: "PARAM_NO_DESC",
        message: `Parameter "${paramName}" in "${name}" has no description.`,
        suggestion: `Add a brief description explaining what "${paramName}" expects and its format.`,
      });
    }

    // Missing type
    if (!paramDef.type) {
      issues.push({
        severity: "warning",
        code: "PARAM_NO_TYPE",
        message: `Parameter "${paramName}" in "${name}" has no type defined.`,
        suggestion: "Add a type (string, number, boolean, object, array).",
      });
    }

    // Param description too long
    if (paramDef.description && paramDef.description.length > 200) {
      issues.push({
        severity: "info",
        code: "PARAM_DESC_LONG",
        message: `Parameter "${paramName}" description is ${paramDef.description.length} chars. Keep under 100.`,
      });
    }

    // Enum with too many values
    if (paramDef.enum && paramDef.enum.length > 20) {
      issues.push({
        severity: "warning",
        code: "PARAM_ENUM_LARGE",
        message: `Parameter "${paramName}" has ${paramDef.enum.length} enum values. This bloats context.`,
        suggestion: "Consider accepting free-text with validation instead of a huge enum.",
      });
    }

    // Required param with default (contradictory)
    if (required.includes(paramName) && paramDef.default !== undefined) {
      issues.push({
        severity: "info",
        code: "PARAM_REQUIRED_DEFAULT",
        message: `Parameter "${paramName}" is required but has a default value. Make it optional instead.`,
      });
    }
  }

  return issues;
}

function generateOptimizedDescription(original: string): string {
  let optimized = original.trim();

  // Remove "This tool" prefix
  optimized = optimized.replace(/^(this tool|a tool|tool that|this function|a function)\s*/i, "");

  // Capitalize first letter
  optimized = optimized.charAt(0).toUpperCase() + optimized.slice(1);

  // Truncate to 300 chars if over
  if (optimized.length > 300) {
    const cutPoint = optimized.lastIndexOf(".", 300);
    if (cutPoint > 100) {
      optimized = optimized.substring(0, cutPoint + 1);
    } else {
      optimized = optimized.substring(0, 297) + "...";
    }
  }

  return optimized;
}

export function analyzeTool(tool: ToolDefinition): ToolAnalysis {
  const issues: Issue[] = [
    ...analyzeToolName(tool.name),
    ...analyzeDescription(tool.name, tool.description),
    ...analyzeParameters(tool.name, tool.inputSchema),
  ];

  // Calculate score
  let score = 100;
  for (const issue of issues) {
    if (issue.severity === "critical") score -= 25;
    else if (issue.severity === "warning") score -= 10;
    else score -= 3;
  }
  score = Math.max(0, Math.min(100, score));

  // Estimate tokens for the full tool definition
  const fullText = JSON.stringify(tool);
  const tokenEstimate = estimateTokens(fullText);

  // Generate optimized description
  const optimizedDescription = tool.description
    ? generateOptimizedDescription(tool.description)
    : undefined;

  return {
    tool: tool.name,
    score,
    tokenEstimate,
    issues,
    optimizedDescription,
  };
}

export function analyzeServer(serverName: string, tools: ToolDefinition[]): ServerAnalysis {
  const toolAnalyses = tools.map(analyzeTool);

  const totalTokens = toolAnalyses.reduce((sum, t) => sum + t.tokenEstimate, 0);

  // Estimate optimized tokens (rough - 20% savings from description optimization)
  const optimizedTokens = Math.round(totalTokens * 0.8);

  const summary = {
    critical: 0,
    warning: 0,
    info: 0,
  };

  for (const analysis of toolAnalyses) {
    for (const issue of analysis.issues) {
      summary[issue.severity]++;
    }
  }

  const overallScore = toolAnalyses.length > 0
    ? Math.round(toolAnalyses.reduce((sum, t) => sum + t.score, 0) / toolAnalyses.length)
    : 100;

  return {
    serverName,
    totalTools: tools.length,
    overallScore,
    totalTokenEstimate: totalTokens,
    optimizedTokenEstimate: optimizedTokens,
    tokenSavings: totalTokens - optimizedTokens,
    tokenSavingsPercent: totalTokens > 0 ? Math.round(((totalTokens - optimizedTokens) / totalTokens) * 100) : 0,
    tools: toolAnalyses,
    summary,
  };
}
