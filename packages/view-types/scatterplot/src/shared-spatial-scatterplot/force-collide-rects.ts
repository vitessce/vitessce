/* eslint-disable no-plusplus */
/* eslint-disable no-param-reassign */
import { quadtree } from 'd3-quadtree';
import type { QuadtreeInternalNode, QuadtreeLeaf } from 'd3-quadtree';
import type { Force, SimulationNodeDatum } from 'd3-force';

/** The [width, height] of a rect. */
type Size = [number, number];
type SizeGetter<N> = (node: N, index: number, nodes: N[]) => Size;

/** A node after d3.forceSimulation has initialized its position and velocity. */
type InitializedNode = { index: number; x: number; y: number; vx: number; vy: number };

type Quad<N> = QuadtreeInternalNode<N> | QuadtreeLeaf<N>;
/** A quadtree node, with the [maxWidth, maxHeight] of the rects it contains. */
type SizedQuad<N> = Quad<N> & { size?: Size };

export interface ForceCollideRects<N extends SimulationNodeDatum> extends Force<N, undefined> {
  initialize(nodes: N[]): void;
  iterations(): number;
  iterations(iterations: number): ForceCollideRects<N>;
  strength(): number;
  strength(strength: number): ForceCollideRects<N>;
  size(): SizeGetter<N>;
  size(size: Size | SizeGetter<N>): ForceCollideRects<N>;
}

/**
 * Returns a closure that returns a constant value.
 */
function constant<T>(v: T) {
  return (() => v);
}

/**
 * Adds a tiny bit of randomness to a number.
 */
function jiggle(v: number) {
  return v + (Math.random() - 0.5) * 1e-6;
}

/**
 * A force function to be used with d3.forceSimulation.
 * This has been adapted for use here, with comments explaining each part.
 * Reference: https://bl.ocks.org/cmgiven/547658968d365bcc324f3e62e175709b
 */
export function forceCollideRects<
  N extends SimulationNodeDatum = SimulationNodeDatum,
>(): ForceCollideRects<N> {
  // D3 implements things with function prototypes rather than classes.
  // Pretend these variables are the "instance members" of a class.
  // Note that this function actually returns the internal force() function,
  // but that the force() function is a closure with access to these instance members.

  type Node = N & InitializedNode;

  let nodes: Node[] = [];
  let masses: number[] = [];
  let strength = 1;
  let iterations = 1;

  let sizes: Size[] = [];
  let size: SizeGetter<N> = constant<Size>([0, 0]);

  // Given a node, return the center point along the x-axis.
  function xCenter(d: Node) {
    return d.x + d.vx + sizes[d.index][0] / 2;
  }

  // Given a node, return the center point along the y-axis.
  function yCenter(d: Node) {
    return d.y + d.vy + sizes[d.index][1] / 2;
  }

  // Given a quadtree node, initialize its .size property.
  function prepare(quad: Quad<Node>) {
    const sizedQuad: SizedQuad<Node> = quad;
    if ('data' in quad) {
      // This is a leaf node, so we set quad.size to the node's size.
      // (No need to compute the max of internal nodes,
      // since leaf nodes do not have any internal nodes).
      sizedQuad.size = sizes[quad.data.index];
    } else {
      const quadSize: Size = [0, 0];
      sizedQuad.size = quadSize;
      // Internal nodes of the quadtree are represented
      // as four-element arrays in left-to-right, top-to-bottom order.
      // Here, we are setting quad.size to [maxWidth, maxHeight]
      // among the internal nodes of this current `quad` node.
      for (let i = 0; i < 4; i++) {
        const childSize = (quad[i] as SizedQuad<Node> | undefined)?.size;
        if (childSize) {
          quadSize[0] = Math.max(quadSize[0], childSize[0]);
          quadSize[1] = Math.max(quadSize[1], childSize[1]);
        }
      }
    }
  }

  function force() {
    let node: Node;
    let nodeSize: Size;
    let nodeMass: number;
    let xi: number;
    let yi: number;

    // Create a quadtree based on node center points.
    // Initialize each quadtree node's .size property by calling
    // the prepare() function on each quadtree node.
    const tree = quadtree(nodes, xCenter, yCenter).visitAfter(prepare);

    // Update the .vx and .vy properties of both `node` and `data`
    // (the current node pair).
    function apply(quad: Quad<Node>, x0: number, y0: number, x1: number, y1: number) {
      // `quad` is a quadtree node.
      const data = 'data' in quad ? quad.data : undefined;
      // prepare() has set the size of every quadtree node.
      const quadSize = (quad as SizedQuad<Node>).size as Size;
      const xSize = (nodeSize[0] + quadSize[0]) / 2;
      const ySize = (nodeSize[1] + quadSize[1]) / 2;

      if (data && data.index > node.index) {
        // This is a leaf node because `data` is defined.
        // `x` is the difference in x centers between `node` and `data`.
        // `y` is the difference in y centers between `node` and `data`.
        let x = jiggle(xi - xCenter(data));
        let y = jiggle(yi - yCenter(data));
        const xd = Math.abs(x) - xSize;
        const yd = Math.abs(y) - ySize;

        // If `xd` and `yd` is less than zero,
        // then there is an overlap between the two nodes.
        if (xd < 0 && yd < 0) {
          const l = Math.sqrt(x * x + y * y);
          const m = masses[data.index] / (nodeMass + masses[data.index]);

          // We move the nodes either in the x or y direction.
          // Nodes are moved proportionally to:
          // their distance apart (`l`), their amount of overlap (`xd` or `yd`), their masses (`m`),
          // and the strength parameter (`strength`).
          if (Math.abs(xd) < Math.abs(yd)) {
            node.vx -= (x *= xd / l * strength) * m;
            data.vx += x * (1 - m);
          } else {
            node.vy -= (y *= yd / l * strength) * m;
            data.vy += y * (1 - m);
          }
        }
        // When the quadtree.visit callback returns _true_ for a node,
        // then the node's children will _not_ be visited.
        return x0 > xi + xSize || x1 < xi - xSize || y0 > yi + ySize || y1 < yi - ySize;
      }
      return false;
    }

    function iterate() {
      // On every iteration, use the `apply` function to visit every node
      // which has an index greater than the current node's index,
      // (visiting every node pair).
      for (let j = 0; j < nodes.length; j++) {
        node = nodes[j];
        nodeSize = sizes[j];
        nodeMass = masses[j];
        xi = xCenter(node);
        yi = yCenter(node);

        tree.visit(apply);
      }
    }

    // Do the specified number of iterations.
    for (let i = 0; i < iterations; i++) {
      iterate();
    }
  }

  // The force closure, which the accessors below are attached to.
  // d3 calls a force with the alpha value, which this force does not use.
  const collide = force as Force<N, undefined> as ForceCollideRects<N>;

  // The "constructor".
  // Takes a list of nodes as input.
  function initialize(v: N[]) {
    // d3.forceSimulation initializes the index, position and velocity
    // of each node before it initializes the forces.
    nodes = v as Node[];
    // Get the size [w, h] of each node using the size getter function.
    sizes = v.map(size);
    // Get the mass of each node,
    // which is the sum of its horizontal and vertical edge lengths.
    masses = sizes.map(d => d[0] + d[1]);
  }

  // Set the number of iterations.
  // If no value is provided as a parameter, this acts as a getter function.
  function iterationsAccessor(): number;
  function iterationsAccessor(value: number): ForceCollideRects<N>;
  function iterationsAccessor(...v: number[]) {
    if (v.length) {
      iterations = +v[0];
      return collide;
    }
    return iterations;
  }

  // Set the strength value.
  // If no value is provided as a parameter, this acts as a getter function.
  function strengthAccessor(): number;
  function strengthAccessor(value: number): ForceCollideRects<N>;
  function strengthAccessor(...v: number[]) {
    if (v.length) {
      strength = +v[0];
      return collide;
    }
    return strength;
  }

  // Set the size function.
  // The size function takes a node as a parameter and returns its size.
  // If no size function is provided as a parameter, this acts as a getter function.
  function sizeAccessor(): SizeGetter<N>;
  function sizeAccessor(value: Size | SizeGetter<N>): ForceCollideRects<N>;
  function sizeAccessor(...v: (Size | SizeGetter<N>)[]) {
    if (v.length) {
      const [value] = v;
      size = (typeof value === 'function' ? value : constant(value));
      return collide;
    }
    return size;
  }

  collide.initialize = initialize;
  collide.iterations = iterationsAccessor;
  collide.strength = strengthAccessor;
  collide.size = sizeAccessor;
  // Returns the force closure.
  return collide;
}
