# MCP Tool Optimizer

Analyze and optimize MCP server tool descriptions for better AI agent performance.

97.1% of MCP tool descriptions have at least one quality issue. Bad descriptions waste context tokens and confuse AI agents. This tool finds and fixes them.

## What It Checks

- **Missing descriptions** - Tools with no description are invisible to agents
- **Bloated descriptions** - Long descriptions eat your context window budget
- **Generic names** - Names like "run" or "process" cause agent confusion
- **Missing parameter types/descriptions** - Agents guess wrong without them
- **Implementation details in descriptions** - Agents need WHAT, not HOW
- **Excessive parameters** - 10+ params cause agent failure
- **Large enums** - 20+ enum values bloat context
- **Redundant prefixes** - "This tool..." wastes tokens stating the obvious

## Install

```bash
npm install -g mcp-tool-optimizer
```

## Usage

### Analyze a live MCP server

```bash
mcp-tool-optimizer scan npx @modelcontextprotocol/server-github
```

### Analyze from a JSON file

```bash
mcp-tool-optimizer analyze my-tools.json
```

### Run the demo

```bash
mcp-tool-optimizer demo
```

### Output formats

```bash
mcp-tool-optimizer demo --format console   # Default, human-readable
mcp-tool-optimizer demo --format json      # Machine-readable
mcp-tool-optimizer demo --format markdown  # For docs/PRs
```

### Use as a library

```typescript
import { analyzeServer, formatConsole } from 'mcp-tool-optimizer';

const tools = [
  {
    name: "search",
    description: "Search documents",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query" }
      },
      required: ["query"]
    }
  }
];

const report = analyzeServer("my-server", tools);
console.log(formatConsole(report));
```

## CI Integration

Add to your CI pipeline to enforce tool description quality:

```bash
mcp-tool-optimizer analyze tools.json
# Exit code 0 = no critical issues
# Exit code 2 = critical issues found (fails CI)
```

## Scoring

Each tool gets a score from 0-100:
- **A (90-100)**: Production-ready
- **B (80-89)**: Good, minor improvements possible
- **C (70-79)**: Needs attention
- **D (60-69)**: Significant issues
- **F (0-59)**: Critical problems, agents will struggle

Issue severity deductions:
- Critical: -25 points (missing description, generic name)
- Warning: -10 points (too long, missing param types)
- Info: -3 points (style improvements)

## License

MIT
