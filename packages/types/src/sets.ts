// The optional `undefined` members let a node be narrowed to a leaf or a
// non-leaf by checking `node.children` (or `node.set`).
export type SetsTreeNodeLeaf = {
  name: string;
  color?: number[];
  set: Array<[string, number | null]>;
  children?: undefined;
};

export type SetsTreeNodeNonLeaf = {
  name: string;
  color?: number[];
  children: Array<SetsTreeNodeNonLeaf | SetsTreeNodeLeaf>;
  set?: undefined;
};

export type SetsTreeNode = SetsTreeNodeLeaf | SetsTreeNodeNonLeaf;

export type SetsTree = {
  version: '0.1.3';
  datatype?: string;
  tree: SetsTreeNodeNonLeaf[];
};

/** A color assignment for the set at `path`, as stored in obsSetColor. */
export type SetColor = {
  path: string[];
  color: number[];
};
