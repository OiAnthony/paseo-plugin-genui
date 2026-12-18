import { describe, expect, it } from "vitest";
import { parseFlowchart } from "./flowchart";
import { layoutFlowchart } from "./layout";

describe("layoutFlowchart alignment", () => {
  it("keeps every parent-child chain on one vertical line", () => {
    const layout = layoutFlowchart(
      parseFlowchart(`flowchart TD
  A[点击聊天消息中的链接] --> B[openExternalUrl]
  B --> C[Linking.openURL]
  C --> D[iOS 默认浏览器]
  E[手动打开 Browser 面板] --> F[paseo-browser]
  F --> G[Relay]
  G --> H[主机 Chromium]`)!,
    );
    const nodes = new Map(layout.nodes.map((node) => [node.id, node]));

    for (const edge of layout.edges) {
      const from = nodes.get(edge.from)!;
      const to = nodes.get(edge.to)!;
      expect(from.x + from.width / 2).toBeCloseTo(to.x + to.width / 2, 5);
    }
  });

  it("keeps every parent-child chain on one horizontal line in LR", () => {
    const layout = layoutFlowchart(
      parseFlowchart(`flowchart LR
  A[First] --> B[Second step]
  B --> C[Third]`)!,
    );
    const centers = layout.nodes.map((node) => node.y + node.height / 2);
    expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(0.001);
  });

  it("centers a diamond around its root and keeps siblings apart", () => {
    const layout = layoutFlowchart(
      parseFlowchart(`flowchart TD
  A[Root] --> B[Left decision]
  A --> C[Right decision]
  B --> D[End]
  C --> D`)!,
    );
    const nodes = new Map(layout.nodes.map((node) => [node.id, node]));
    const root = nodes.get("A")!;
    const left = nodes.get("B")!;
    const right = nodes.get("C")!;
    const end = nodes.get("D")!;
    const rootCenter = root.x + root.width / 2;
    const leftCenter = left.x + left.width / 2;
    const rightCenter = right.x + right.width / 2;

    expect((leftCenter + rightCenter) / 2).toBeCloseTo(rootCenter, 5);
    expect(end.x + end.width / 2).toBeCloseTo(rootCenter, 5);
    expect(right.x - (left.x + left.width)).toBeGreaterThanOrEqual(21.999);
  });

  it("keeps a long edge's lane outside the nodes and inside the drawing for every direction", () => {
    for (const dir of ["TD", "TB", "BT", "LR", "RL"]) {
      const layout = layoutFlowchart(
        parseFlowchart(`flowchart ${dir}
  A --> B
  B --> C
  C --> D
  A --> D`)!,
      );
      const bypass = layout.edges.find((edge) => edge.from === "A" && edge.to === "D")!;
      const expected = { TD: "down", TB: "down", BT: "up", LR: "right", RL: "left" } as const;
      expect(bypass.arrowAt?.direction).toBe(expected[dir as keyof typeof expected]);
      expect(bypass.segments.length).toBeGreaterThan(0);

      const lane = bypass.segments[2]!;
      if (dir === "LR" || dir === "RL") {
        expect(lane.y).toBeGreaterThan(Math.max(...layout.nodes.map((node) => node.y + node.height)));
        expect(lane.y + lane.height).toBeLessThanOrEqual(layout.height);
      } else {
        expect(lane.x).toBeGreaterThan(Math.max(...layout.nodes.map((node) => node.x + node.width)));
        expect(lane.x + lane.width).toBeLessThanOrEqual(layout.width);
      }
      for (const segment of bypass.segments) {
        expect(segment.x).toBeGreaterThanOrEqual(-0.001);
        expect(segment.y).toBeGreaterThanOrEqual(-0.001);
        expect(segment.x + segment.width).toBeLessThanOrEqual(layout.width + 0.001);
        expect(segment.y + segment.height).toBeLessThanOrEqual(layout.height + 0.001);
      }
      expect(bypass.arrowAt!.x).toBeGreaterThanOrEqual(0);
      expect(bypass.arrowAt!.y).toBeGreaterThanOrEqual(0);
      expect(bypass.arrowAt!.x).toBeLessThanOrEqual(layout.width);
      expect(bypass.arrowAt!.y).toBeLessThanOrEqual(layout.height);
    }
  });
});
