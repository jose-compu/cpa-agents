import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  Scheduler,
  Channel,
  choice,
  branchFix,
  par,
  sessionTreeToMermaid,
  type SessionNode,
} from "../src/index.js";

describe("sessionTreeToMermaid", () => {
  it("renders an empty tree", () => {
    assert.equal(sessionTreeToMermaid([]), "flowchart TD\n");
  });

  it("renders parent and child processes with status colours", async () => {
    const scheduler = new Scheduler();
    const result = await scheduler.run(
      "root",
      par(async () => {}, async () => {})
    );
    const diagram = sessionTreeToMermaid(result.sessionTree);
    const root = result.sessionTree[0];

    assert.ok(diagram.startsWith("flowchart TD\n"));
    assert.ok(diagram.includes(`n0["root<br/>${root.runId}"]`));
    assert.ok(diagram.includes("n0 --> n1"));
    assert.ok(diagram.includes("n0 --> n2"));
    assert.ok(diagram.includes("class n0,n1,n2 done"));
    assert.ok(diagram.includes("classDef done fill:#dcfce7"));
  });

  it("distinguishes error and running processes", () => {
    const nodes: SessionNode[] = [
      {
        runId: "a",
        name: "failed",
        events: [{ type: "error", runId: "a", error: "boom", ts: 1 }],
        children: [],
      },
      { runId: "b", name: "waiting", events: [], children: [] },
    ];
    const diagram = sessionTreeToMermaid(nodes);
    assert.ok(diagram.includes("class n0 error"));
    assert.ok(diagram.includes("class n1 running"));
    assert.ok(!diagram.includes(" done\n"));
  });

  it("renders branch and successful fix events", async () => {
    const ch = new Channel<string>();
    const scheduler = new Scheduler();
    const running = scheduler.run(
      "workflow",
      choice([
        {
          name: "repair",
          guard: ch,
          process: branchFix<void>({
            name: "repair",
            main: (requestFix) => async () => {
              await requestFix("syntax");
            },
            fix: () => async () => {},
          }),
        },
      ])
    );
    await ch.send("go");
    const result = await running;
    const diagram = sessionTreeToMermaid(result.sessionTree);

    assert.ok(diagram.includes('n1("repair<br/>from: repair")'));
    assert.ok(diagram.includes("n0 -.->|branch| n1"));
    assert.ok(diagram.includes('n2("syntax")'));
    assert.ok(diagram.includes("n0 -.->|fix| n2"));
    assert.ok(diagram.includes('n3("Fix succeeded")'));
    assert.ok(diagram.includes("n2 -.->|fix| n3"));
  });

  it("marks failed fixes and handles a fix end without a start", () => {
    const diagram = sessionTreeToMermaid([
      {
        runId: "a",
        name: "root",
        events: [
          { type: "fix_start", runId: "a", reason: "broken", ts: 1 },
          { type: "fix_end", runId: "a", success: false, ts: 2 },
          { type: "fix_end", runId: "a", success: true, ts: 3 },
        ],
        children: [],
      },
    ]);
    assert.ok(diagram.includes('n2("Fix failed")'));
    assert.ok(diagram.includes("class n2 error"));
    assert.ok(diagram.includes("n0 -.->|fix| n3"));
  });

  it("escapes labels and shortens long run IDs", () => {
    const diagram = sessionTreeToMermaid([
      {
        runId: 'unsafe"]\nclick n0',
        name: 'a"b<c>#d&e`f\ng',
        events: [],
        children: [],
      },
    ]);
    assert.ok(
      diagram.includes(
        'n0["a#quot;b#60;c#62;#35;d#38;e#96;f g<br/>... click n0"]'
      )
    );
    assert.ok(!diagram.includes("\nclick"));
    assert.ok(diagram.includes("... click n0"));
  });

  it("does not loop on cyclic trees", () => {
    const node: SessionNode = {
      runId: "a",
      name: "cycle",
      events: [],
      children: [],
    };
    node.children.push(node);
    const diagram = sessionTreeToMermaid([node]);
    assert.equal(diagram.match(/n\d+\[/g)?.length, 1);
    assert.ok(!diagram.includes("-->"));
  });
});
