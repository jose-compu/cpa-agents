import type { SessionNode, TraceEvent } from "./process.js";

export function sessionTreeToMarkdown(
  nodes: SessionNode[],
  depth = 0
): string {
  const indent = "  ".repeat(depth);
  let md = "";

  for (const node of nodes) {
    const status = node.events.some((e: TraceEvent) => e.type === "error")
      ? "error"
      : node.events.some((e: TraceEvent) => e.type === "done")
        ? "done"
        : "running";

    md += `${indent}- **${node.name}** (${node.runId}) [${status}]\n`;

    const branches = node.events.filter(
      (e: TraceEvent) => e.type === "branch"
    );
    for (const b of branches) {
      if (b.type === "branch") {
        md += `${indent}  - Branch: chose "${b.chosen}" from [${b.alternatives.join(", ")}]\n`;
      }
    }

    const fixes = node.events.filter(
      (e: TraceEvent) =>
        e.type === "fix_start" || e.type === "fix_end"
    );
    for (const f of fixes) {
      if (f.type === "fix_start") {
        md += `${indent}  - Fix started: ${f.reason}\n`;
      }
    }

    if (node.children.length > 0) {
      md += sessionTreeToMarkdown(node.children, depth + 1);
    }
  }

  return md;
}

const MERMAID_ESCAPES: Record<string, string> = {
  "#": "#35;",
  '"': "#quot;",
  "<": "#60;",
  ">": "#62;",
  "&": "#38;",
  "`": "#96;",
};

function escapeMermaid(text: string): string {
  return text
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[#"<>&`]/g, (c) => MERMAID_ESCAPES[c]);
}

/**
 * Render a session tree as a Mermaid flowchart.
 * Process nodes are coloured by status; branch and fix events are dashed edges.
 */
export function sessionTreeToMermaid(nodes: SessionNode[]): string {
  const lines = ["flowchart TD"];
  const classes: Record<"done" | "error" | "running", string[]> = {
    done: [],
    error: [],
    running: [],
  };
  let next = 0;
  const seen = new Set<SessionNode>();

  const visit = (node: SessionNode, parent?: string): void => {
    if (seen.has(node)) return;
    seen.add(node);

    const id = `n${next++}`;
    const status = node.events.some((e) => e.type === "error")
      ? "error"
      : node.events.some((e) => e.type === "done")
        ? "done"
        : "running";
    const shortId =
      node.runId.length > 12 ? `...${node.runId.slice(-9)}` : node.runId;

    lines.push(
      `  ${id}["${escapeMermaid(node.name)}<br/>${escapeMermaid(shortId)}"]`
    );
    classes[status].push(id);
    if (parent) lines.push(`  ${parent} --> ${id}`);

    const pendingFixes: string[] = [];
    for (const e of node.events) {
      if (e.type === "branch") {
        const eventId = `n${next++}`;
        lines.push(
          `  ${eventId}("${escapeMermaid(e.chosen)}<br/>from: ${escapeMermaid(e.alternatives.join(", "))}")`
        );
        lines.push(`  ${id} -.->|branch| ${eventId}`);
      } else if (e.type === "fix_start") {
        const eventId = `n${next++}`;
        pendingFixes.push(eventId);
        lines.push(`  ${eventId}("${escapeMermaid(e.reason)}")`);
        lines.push(`  ${id} -.->|fix| ${eventId}`);
      } else if (e.type === "fix_end") {
        const fixId = pendingFixes.shift();
        const eventId = `n${next++}`;
        const fixStatus = e.success ? "done" : "error";
        lines.push(
          `  ${eventId}("${e.success ? "Fix succeeded" : "Fix failed"}")`
        );
        lines.push(`  ${fixId ?? id} -.->|fix| ${eventId}`);
        classes[fixStatus].push(eventId);
      }
    }

    for (const child of node.children) visit(child, id);
  };

  for (const node of nodes) visit(node);

  if (seen.size > 0) {
    lines.push("  classDef done fill:#dcfce7,stroke:#15803d,color:#14532d");
    lines.push("  classDef error fill:#fee2e2,stroke:#b91c1c,color:#7f1d1d");
    lines.push("  classDef running fill:#dbeafe,stroke:#1d4ed8,color:#1e3a8a");
    for (const [status, ids] of Object.entries(classes)) {
      if (ids.length > 0) lines.push(`  class ${ids.join(",")} ${status}`);
    }
  }

  return lines.join("\n") + "\n";
}
