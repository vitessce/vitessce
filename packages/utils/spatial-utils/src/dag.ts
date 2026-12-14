type Edge<Attributes> = { from: string; to: string; attributes: Attributes };

// Simple DAG class, with minimum functionality:
// to find a path from targetInput-to-targetOutput.
// Edges can have arbitrary attributes.
export class DAG<Attributes = unknown> {
  /**
   * Adjacency list representation of the DAG.
   * Maps each input to its outgoing edges.
   */
  graph: Map<string, Edge<Attributes>[]>;

  constructor(edges: Edge<Attributes>[]) {
    this.graph = new Map();
    edges.forEach((edge) => {
      const outgoing = this.graph.get(edge.from) ?? [];
      outgoing.push(edge);
      this.graph.set(edge.from, outgoing);
    });
  }

  /**
   * Find a path from start to end using DFS.
   * @returns The path as an array of edges, or null if no path exists.
   */
  findPath(start: string, end: string): Edge<Attributes>[] | null {
    const path: Edge<Attributes>[] = [];
    const visited = new Set<string>();

    // Depth-first search (DFS) to find a path from start to end.
    const dfs = (node: string): boolean => {
      if (node === end) {
        return true;
      }
      visited.add(node);

      // Do not use forEach to allow early exit (returning).
      // eslint-disable-next-line no-restricted-syntax
      for (const edge of this.graph.get(node) ?? []) {
        if (!visited.has(edge.to)) {
          path.push(edge);
          if (dfs(edge.to)) {
            return true;
          }
          path.pop(); // backtrack
        }
      }

      return false;
    };

    return dfs(start) ? path : null;
  }
}
