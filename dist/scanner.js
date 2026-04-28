/**
 * MCP Server Scanner
 *
 * Connects to an MCP server via stdio or SSE and extracts tool definitions.
 */
import { spawn } from "node:child_process";
export async function scanStdioServer(command, args = [], env) {
    return new Promise((resolve, reject) => {
        const proc = spawn(command, args, {
            stdio: ["pipe", "pipe", "pipe"],
            env: { ...process.env, ...env },
        });
        let stdout = "";
        let stderr = "";
        let resolved = false;
        const timeout = setTimeout(() => {
            if (!resolved) {
                resolved = true;
                proc.kill();
                reject(new Error("Timeout: MCP server did not respond within 30 seconds"));
            }
        }, 30000);
        proc.stdout?.on("data", (data) => {
            stdout += data.toString();
            // Check if we got a complete JSON-RPC response
            const lines = stdout.split("\n");
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed)
                    continue;
                try {
                    const msg = JSON.parse(trimmed);
                    // Response to tools/list
                    if (msg.id === 2 && msg.result?.tools) {
                        if (!resolved) {
                            resolved = true;
                            clearTimeout(timeout);
                            proc.kill();
                            resolve(msg.result.tools);
                        }
                    }
                    // Server initialized - send tools/list
                    if (msg.id === 1 && msg.result) {
                        const listMsg = JSON.stringify({
                            jsonrpc: "2.0",
                            id: 2,
                            method: "tools/list",
                            params: {},
                        });
                        proc.stdin?.write(listMsg + "\n");
                    }
                }
                catch {
                    // Not complete JSON yet, continue
                }
            }
        });
        proc.stderr?.on("data", (data) => {
            stderr += data.toString();
        });
        proc.on("error", (err) => {
            if (!resolved) {
                resolved = true;
                clearTimeout(timeout);
                reject(new Error(`Failed to start MCP server: ${err.message}`));
            }
        });
        proc.on("close", (code) => {
            if (!resolved) {
                resolved = true;
                clearTimeout(timeout);
                if (code !== 0 && code !== null) {
                    reject(new Error(`MCP server exited with code ${code}: ${stderr}`));
                }
                else {
                    resolve([]);
                }
            }
        });
        // Send initialize request
        const initMsg = JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "initialize",
            params: {
                protocolVersion: "2024-11-05",
                capabilities: {},
                clientInfo: {
                    name: "mcp-tool-optimizer",
                    version: "1.0.0",
                },
            },
        });
        proc.stdin?.write(initMsg + "\n");
    });
}
/**
 * Parse tool definitions from a JSON file (for offline analysis)
 */
export function parseToolsFromJSON(json) {
    const data = JSON.parse(json);
    // Handle various formats
    if (Array.isArray(data)) {
        return data;
    }
    if (data.tools && Array.isArray(data.tools)) {
        return data.tools;
    }
    if (data.result?.tools && Array.isArray(data.result.tools)) {
        return data.result.tools;
    }
    throw new Error("Could not find tool definitions in JSON. Expected array or {tools: [...]}");
}
