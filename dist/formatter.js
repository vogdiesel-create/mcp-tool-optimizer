/**
 * Output formatters for MCP Tool Optimizer results
 */
const SEVERITY_LABELS = {
    critical: "CRITICAL",
    warning: "WARNING",
    info: "INFO",
};
function scoreGrade(score) {
    if (score >= 90)
        return "A";
    if (score >= 80)
        return "B";
    if (score >= 70)
        return "C";
    if (score >= 60)
        return "D";
    return "F";
}
function scoreBar(score) {
    const filled = Math.round(score / 5);
    const empty = 20 - filled;
    return "[" + "#".repeat(filled) + "-".repeat(empty) + "]";
}
export function formatConsole(analysis) {
    const lines = [];
    lines.push("=".repeat(60));
    lines.push(`MCP TOOL OPTIMIZER REPORT`);
    lines.push(`Server: ${analysis.serverName}`);
    lines.push("=".repeat(60));
    lines.push("");
    // Overall score
    const grade = scoreGrade(analysis.overallScore);
    lines.push(`Overall Score: ${analysis.overallScore}/100 (${grade}) ${scoreBar(analysis.overallScore)}`);
    lines.push(`Tools Analyzed: ${analysis.totalTools}`);
    lines.push(`Token Estimate: ${analysis.totalTokenEstimate} tokens (${(analysis.totalTokenEstimate / 1000).toFixed(1)}K)`);
    if (analysis.tokenSavings > 0) {
        lines.push(`Potential Savings: ${analysis.tokenSavings} tokens (${analysis.tokenSavingsPercent}%)`);
    }
    lines.push("");
    // Issue summary
    lines.push(`Issues: ${analysis.summary.critical} critical, ${analysis.summary.warning} warnings, ${analysis.summary.info} info`);
    lines.push("");
    // Per-tool results
    lines.push("-".repeat(60));
    lines.push("TOOL DETAILS");
    lines.push("-".repeat(60));
    for (const tool of analysis.tools) {
        const toolGrade = scoreGrade(tool.score);
        lines.push("");
        lines.push(`  ${tool.tool} - ${tool.score}/100 (${toolGrade}) ~${tool.tokenEstimate} tokens`);
        if (tool.issues.length === 0) {
            lines.push(`    No issues found.`);
        }
        else {
            for (const issue of tool.issues) {
                const label = SEVERITY_LABELS[issue.severity];
                lines.push(`    [${label}] ${issue.message}`);
                if (issue.suggestion) {
                    lines.push(`      -> ${issue.suggestion}`);
                }
            }
        }
        if (tool.optimizedDescription) {
            lines.push(`    Optimized: "${tool.optimizedDescription.substring(0, 80)}..."`);
        }
    }
    lines.push("");
    lines.push("=".repeat(60));
    return lines.join("\n");
}
export function formatJSON(analysis) {
    return JSON.stringify(analysis, null, 2);
}
export function formatMarkdown(analysis) {
    const lines = [];
    const grade = scoreGrade(analysis.overallScore);
    lines.push(`# MCP Tool Optimizer Report`);
    lines.push("");
    lines.push(`**Server:** ${analysis.serverName}`);
    lines.push(`**Score:** ${analysis.overallScore}/100 (${grade})`);
    lines.push(`**Tools:** ${analysis.totalTools}`);
    lines.push(`**Token Usage:** ${analysis.totalTokenEstimate} (~${(analysis.totalTokenEstimate / 1000).toFixed(1)}K)`);
    if (analysis.tokenSavings > 0) {
        lines.push(`**Potential Savings:** ${analysis.tokenSavings} tokens (${analysis.tokenSavingsPercent}%)`);
    }
    lines.push("");
    lines.push(`## Issue Summary`);
    lines.push("");
    lines.push(`| Severity | Count |`);
    lines.push(`|----------|-------|`);
    lines.push(`| Critical | ${analysis.summary.critical} |`);
    lines.push(`| Warning | ${analysis.summary.warning} |`);
    lines.push(`| Info | ${analysis.summary.info} |`);
    lines.push("");
    lines.push(`## Tool Details`);
    lines.push("");
    for (const tool of analysis.tools) {
        const toolGrade = scoreGrade(tool.score);
        lines.push(`### ${tool.tool} (${tool.score}/100 - ${toolGrade})`);
        lines.push("");
        lines.push(`Token estimate: ~${tool.tokenEstimate}`);
        lines.push("");
        if (tool.issues.length === 0) {
            lines.push("No issues found.");
        }
        else {
            lines.push("| Severity | Issue | Suggestion |");
            lines.push("|----------|-------|------------|");
            for (const issue of tool.issues) {
                const sug = issue.suggestion ? issue.suggestion.replace(/\|/g, "\\|") : "-";
                lines.push(`| ${issue.severity} | ${issue.message.replace(/\|/g, "\\|")} | ${sug} |`);
            }
        }
        lines.push("");
    }
    return lines.join("\n");
}
