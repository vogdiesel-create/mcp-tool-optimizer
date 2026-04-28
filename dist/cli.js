#!/usr/bin/env node
/**
 * MCP Tool Optimizer CLI
 *
 * Usage:
 *   npx mcp-tool-optimizer scan <command> [args...]   - Scan a live MCP server
 *   npx mcp-tool-optimizer analyze <file.json>        - Analyze tools from JSON file
 *   npx mcp-tool-optimizer --format json|markdown|console
 */
import { readFileSync } from "node:fs";
import { analyzeServer } from "./analyzer.js";
import { formatConsole, formatJSON, formatMarkdown } from "./formatter.js";
import { scanStdioServer, parseToolsFromJSON } from "./scanner.js";
async function main() {
    const args = process.argv.slice(2);
    if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
        printHelp();
        process.exit(0);
    }
    // Parse flags
    let format = "console";
    const flagIdx = args.indexOf("--format");
    if (flagIdx !== -1 && args[flagIdx + 1]) {
        format = args[flagIdx + 1];
        args.splice(flagIdx, 2);
    }
    const command = args[0];
    let tools = [];
    let serverName = "unknown";
    if (command === "scan") {
        const serverCmd = args[1];
        if (!serverCmd) {
            console.error("Error: Missing server command. Usage: mcp-tool-optimizer scan <command> [args...]");
            process.exit(1);
        }
        const serverArgs = args.slice(2);
        serverName = serverCmd;
        console.error(`Scanning MCP server: ${serverCmd} ${serverArgs.join(" ")}...`);
        try {
            tools = await scanStdioServer(serverCmd, serverArgs);
            console.error(`Found ${tools.length} tools.`);
        }
        catch (err) {
            console.error(`Error scanning server: ${err.message}`);
            process.exit(1);
        }
    }
    else if (command === "analyze") {
        const filePath = args[1];
        if (!filePath) {
            console.error("Error: Missing file path. Usage: mcp-tool-optimizer analyze <file.json>");
            process.exit(1);
        }
        serverName = filePath;
        try {
            const content = readFileSync(filePath, "utf-8");
            tools = parseToolsFromJSON(content);
            console.error(`Loaded ${tools.length} tools from ${filePath}.`);
        }
        catch (err) {
            console.error(`Error reading file: ${err.message}`);
            process.exit(1);
        }
    }
    else if (command === "demo") {
        serverName = "demo-server";
        tools = getDemoTools();
        console.error("Running demo analysis...");
    }
    else {
        // Try to treat as a file path
        try {
            const content = readFileSync(command, "utf-8");
            tools = parseToolsFromJSON(content);
            serverName = command;
            console.error(`Loaded ${tools.length} tools from ${command}.`);
        }
        catch {
            console.error(`Unknown command: ${command}. Run with --help for usage.`);
            process.exit(1);
        }
    }
    if (tools.length === 0) {
        console.error("No tools found to analyze.");
        process.exit(1);
    }
    const analysis = analyzeServer(serverName, tools);
    switch (format) {
        case "json":
            console.log(formatJSON(analysis));
            break;
        case "markdown":
        case "md":
            console.log(formatMarkdown(analysis));
            break;
        case "console":
        default:
            console.log(formatConsole(analysis));
            break;
    }
    // Exit with non-zero if critical issues found
    if (analysis.summary.critical > 0) {
        process.exit(2);
    }
}
function getDemoTools() {
    return [
        {
            name: "search_documents",
            description: "Search through indexed documents using natural language queries. Returns matching documents ranked by relevance with highlighted excerpts.",
            inputSchema: {
                type: "object",
                properties: {
                    query: { type: "string", description: "Natural language search query" },
                    limit: { type: "number", description: "Maximum results to return (default 10)" },
                    filter: { type: "string", description: "Optional filter by document type" },
                },
                required: ["query"],
            },
        },
        {
            name: "run",
            description: "",
            inputSchema: {
                type: "object",
                properties: {
                    input: { type: "string" },
                },
            },
        },
        {
            name: "get_user_data",
            description: "This tool is a function that retrieves user data from the PostgreSQL database by executing a SELECT query against the users table, joining with the profiles table and the preferences table, then formatting the result as a JSON object with all fields included. It uses the pg library internally and handles connection pooling. The function supports both ID-based and email-based lookups. Rate limited to 100 requests per minute per API key. Requires authentication via Bearer token in the Authorization header. Returns 404 if user not found, 500 on database errors. Pagination is supported via offset and limit parameters.",
            inputSchema: {
                type: "object",
                properties: {
                    userId: { type: "string" },
                    email: { type: "string" },
                    includeProfile: { type: "boolean" },
                    includePreferences: { type: "boolean" },
                    offset: { type: "number" },
                    limit: { type: "number" },
                    format: { type: "string", enum: ["json", "csv", "xml", "yaml", "protobuf", "msgpack", "avro", "parquet", "arrow", "bson", "cbor", "ion", "toml", "ini", "properties", "hcl", "dhall", "jsonnet", "cue", "pkl", "nickel"] },
                    fields: { type: "string" },
                    sort: { type: "string" },
                    order: { type: "string" },
                    cache: { type: "boolean" },
                    timeout: { type: "number" },
                },
                required: ["userId"],
            },
        },
        {
            name: "send_email",
            description: "Send an email to a recipient.",
            inputSchema: {
                type: "object",
                properties: {
                    to: { type: "string", description: "Recipient email address" },
                    subject: { type: "string", description: "Email subject line" },
                    body: { type: "string", description: "Email body content (plain text or HTML)" },
                    cc: { type: "string", description: "CC recipients (comma-separated)" },
                },
                required: ["to", "subject", "body"],
            },
        },
        {
            name: "process",
            inputSchema: {
                type: "object",
                properties: {
                    data: {},
                    mode: {},
                    options: {},
                },
            },
        },
    ];
}
function printHelp() {
    console.log(`
MCP Tool Optimizer - Analyze and optimize MCP server tool descriptions

USAGE:
  mcp-tool-optimizer scan <command> [args...]     Scan a live MCP server via stdio
  mcp-tool-optimizer analyze <tools.json>         Analyze tools from a JSON file
  mcp-tool-optimizer demo                         Run with example tools

OPTIONS:
  --format <type>     Output format: console (default), json, markdown
  --help, -h          Show this help

EXAMPLES:
  mcp-tool-optimizer scan npx @modelcontextprotocol/server-github
  mcp-tool-optimizer analyze my-server-tools.json --format markdown
  mcp-tool-optimizer demo --format json

JSON FILE FORMAT:
  Array of tools or { "tools": [...] }
  Each tool: { "name": "...", "description": "...", "inputSchema": { ... } }

EXIT CODES:
  0  No critical issues
  1  Error (invalid input, server unreachable)
  2  Critical issues found
`);
}
main().catch((err) => {
    console.error("Fatal error:", err);
    process.exit(1);
});
