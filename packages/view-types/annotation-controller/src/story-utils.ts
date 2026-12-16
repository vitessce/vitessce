// Pure functions for editing an annotation story.
// Each function returns a new story object (the input story is not modified),
// which the annotation controller sets via setAnnotationStory.
// Reference for the schema: packages/schemas/src/annotation-frames.ts
import { v4 as uuidv4 } from 'uuid';
import { CoordinationType } from '@vitessce/constants-internal';
import type {
  AnnotationFrame, AnnotationFrameView, AnnotationShape, AnnotationStory,
} from '@vitessce/schemas';

const SHAPES = CoordinationType.ANNOTATION_SHAPES;

// Values of the descriptionType enum in the annotation story schema.
export const STORY_DESCRIPTION_TYPES = ['text', 'markdown'] as const;

/** The text properties of a story or frame. A value of undefined removes the property. */
export type TextUpdates = Pick<AnnotationStory, 'title' | 'description' | 'descriptionType'>;

/** Shape properties to update. A value of undefined removes the property. */
export type ShapeUpdates = Record<string, unknown>;

export const DEFAULT_SHAPE_STROKE_COLOR = [255, 255, 0];
export const DEFAULT_SHAPE_STROKE_WIDTH = 3;

/**
 * Create a new, empty annotation story.
 * @returns The story.
 */
export function createStory(): AnnotationStory {
  return {
    uid: uuidv4(),
    title: 'Untitled story',
    frames: [],
  };
}

/**
 * Create a new, empty annotation frame.
 * @returns The frame.
 */
export function createFrame(): AnnotationFrame {
  return {
    uid: uuidv4(),
    title: 'New frame',
    layout: [],
  };
}

function omitUndefined<T extends object>(obj: T): T {
  // Keys with undefined values are optional keys of T, so removing them keeps the type.
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined),
  ) as T;
}

function isEmpty(obj: object): boolean {
  return Object.keys(obj).length === 0;
}

function replaceAt<T>(arr: T[], index: number, value: T): T[] {
  return arr.map((item, i) => (i === index ? value : item));
}

/**
 * Get the annotation shapes from the coordination values of a frame view.
 * Frames store coordination values as unknown, so the shapes are not validated here
 * (the story editor validates the whole story against the schema).
 * @param values The coordination values.
 * @returns The shapes, or null if the values do not define any.
 */
function getShapes(values: Record<string, unknown> | undefined): AnnotationShape[] | null {
  const shapes = values?.[SHAPES];
  return Array.isArray(shapes) ? shapes : null;
}

/**
 * Update top-level story properties (title, description, descriptionType).
 * Properties with a value of undefined are removed.
 * @param story The story.
 * @param updates The properties to update.
 * @returns The new story.
 */
export function updateStory(story: AnnotationStory, updates: TextUpdates): AnnotationStory {
  return omitUndefined({ ...story, ...updates });
}

/**
 * Insert a new frame into the story.
 * @param story The story.
 * @param index The index at which to insert the frame.
 * @returns The new story.
 */
export function insertFrame(story: AnnotationStory, index: number): AnnotationStory {
  const frames = [...story.frames];
  frames.splice(index, 0, createFrame());
  return { ...story, frames };
}

/**
 * Duplicate a frame, inserting the copy after the original.
 * The copy (and each of its shapes) is given a new uid.
 * @param story The story.
 * @param frameIndex The index of the frame to duplicate.
 * @returns The new story.
 */
export function duplicateFrame(story: AnnotationStory, frameIndex: number): AnnotationStory {
  const source = story.frames[frameIndex];
  const copy: AnnotationFrame = {
    ...source,
    uid: uuidv4(),
    title: source.title ? `${source.title} (copy)` : undefined,
    layout: (source.layout || []).map((view) => {
      const shapes = getShapes(view.coordinationValues);
      if (!shapes) {
        return view;
      }
      return {
        ...view,
        coordinationValues: {
          ...view.coordinationValues,
          [SHAPES]: shapes.map(shape => ({ ...shape, uid: uuidv4() })),
        },
      };
    }),
  };
  const frames = [...story.frames];
  frames.splice(frameIndex + 1, 0, omitUndefined(copy));
  return { ...story, frames };
}

/**
 * Remove a frame from the story.
 * @param story The story.
 * @param frameIndex The index of the frame to remove.
 * @returns The new story.
 */
export function removeFrame(story: AnnotationStory, frameIndex: number): AnnotationStory {
  return { ...story, frames: story.frames.filter((_, i) => i !== frameIndex) };
}

/**
 * Move a frame to a new position.
 * @param story The story.
 * @param fromIndex The current index of the frame.
 * @param toIndex The new index of the frame.
 * @returns The new story.
 */
export function moveFrame(
  story: AnnotationStory, fromIndex: number, toIndex: number,
): AnnotationStory {
  if (toIndex < 0 || toIndex >= story.frames.length) {
    return story;
  }
  const frames = [...story.frames];
  const [moved] = frames.splice(fromIndex, 1);
  frames.splice(toIndex, 0, moved);
  return { ...story, frames };
}

/**
 * Update frame properties (title, description, descriptionType).
 * Properties with a value of undefined are removed.
 * @param story The story.
 * @param frameIndex The index of the frame.
 * @param updates The properties to update.
 * @returns The new story.
 */
export function updateFrame(
  story: AnnotationStory, frameIndex: number, updates: TextUpdates,
): AnnotationStory {
  const frame = story.frames[frameIndex];
  return {
    ...story,
    frames: replaceAt(story.frames, frameIndex, omitUndefined({ ...frame, ...updates })),
  };
}

/**
 * Get the coordination values that a frame defines for a view.
 * @param frame The frame.
 * @param viewUid The view uid.
 * @returns The coordination values (empty if none).
 */
export function getFrameViewCoordinationValues(
  frame: AnnotationFrame | null | undefined, viewUid: string,
): Record<string, unknown> {
  return frame?.layout?.find(view => view.uid === viewUid)?.coordinationValues || {};
}

/**
 * Get the annotation shapes that a frame defines for a view.
 * @param frame The frame.
 * @param viewUid The view uid.
 * @returns The shapes (empty if none).
 */
export function getFrameViewShapes(
  frame: AnnotationFrame | null | undefined, viewUid: string,
): AnnotationShape[] {
  return getShapes(getFrameViewCoordinationValues(frame, viewUid)) ?? [];
}

/**
 * Count the annotation shapes that a frame defines across all views.
 * @param frame The frame.
 * @returns The number of shapes.
 */
export function countFrameShapes(frame: AnnotationFrame): number {
  return (frame.layout || []).reduce(
    (sum, view) => sum + (getShapes(view.coordinationValues)?.length ?? 0),
    0,
  );
}

/**
 * Update the coordination values that a frame defines for a view.
 * The frame.layout entry for the view is created if needed,
 * and removed if it no longer defines any coordination values.
 * @param story The story.
 * @param frameIndex The index of the frame.
 * @param viewUid The view uid.
 * @param updater Function which receives the current coordination values
 * and returns the new coordination values.
 * @returns The new story.
 */
function updateFrameViewCoordinationValues(
  story: AnnotationStory, frameIndex: number, viewUid: string,
  updater: (prevValues: Record<string, unknown>) => Record<string, unknown>,
): AnnotationStory {
  const frame = story.frames[frameIndex];
  const layout = frame.layout || [];
  const prevValues = getFrameViewCoordinationValues(frame, viewUid);
  const nextValues = omitUndefined(updater(prevValues));
  const hasView = layout.some(view => view.uid === viewUid);
  let nextLayout: AnnotationFrameView[];
  if (isEmpty(nextValues)) {
    nextLayout = layout.filter(view => view.uid !== viewUid);
  } else if (hasView) {
    nextLayout = layout.map(view => (
      view.uid === viewUid ? { ...view, coordinationValues: nextValues } : view
    ));
  } else {
    nextLayout = [...layout, { uid: viewUid, coordinationValues: nextValues }];
  }
  return {
    ...story,
    frames: replaceAt(story.frames, frameIndex, { ...frame, layout: nextLayout }),
  };
}

/**
 * Set the coordination values (e.g., captured from the current state of a view)
 * that a frame defines for a view. Previously-captured coordination values
 * are replaced, while the annotation shapes are kept.
 * @param story The story.
 * @param frameIndex The index of the frame.
 * @param viewUid The view uid.
 * @param values The coordination values to set.
 * @returns The new story.
 */
export function setFrameViewCoordinationValues(
  story: AnnotationStory, frameIndex: number, viewUid: string, values: Record<string, unknown>,
): AnnotationStory {
  return updateFrameViewCoordinationValues(
    story, frameIndex, viewUid, prevValues => ({ ...values, [SHAPES]: prevValues[SHAPES] }),
  );
}

function updateFrameViewShapes(
  story: AnnotationStory, frameIndex: number, viewUid: string,
  updater: (shapes: AnnotationShape[]) => object[],
): AnnotationStory {
  return updateFrameViewCoordinationValues(story, frameIndex, viewUid, (prevValues) => {
    const prevShapes = getShapes(prevValues) ?? [];
    const nextShapes = updater(prevShapes);
    return {
      ...prevValues,
      [SHAPES]: nextShapes.length > 0 ? nextShapes : undefined,
    };
  });
}

/**
 * Add a shape to a frame, for a view.
 * @param story The story.
 * @param frameIndex The index of the frame.
 * @param viewUid The view uid.
 * @param shape The shape.
 * @returns The new story.
 */
export function addShape(
  story: AnnotationStory, frameIndex: number, viewUid: string, shape: AnnotationShape,
): AnnotationStory {
  return updateFrameViewShapes(story, frameIndex, viewUid, shapes => [...shapes, shape]);
}

/**
 * Update the properties of a shape.
 * Properties with a value of undefined are removed.
 * @param story The story.
 * @param frameIndex The index of the frame.
 * @param viewUid The view uid.
 * @param shapeUid The shape uid.
 * @param updates The properties to update.
 * @returns The new story.
 */
export function updateShape(
  story: AnnotationStory, frameIndex: number, viewUid: string, shapeUid: string,
  updates: ShapeUpdates,
): AnnotationStory {
  return updateFrameViewShapes(story, frameIndex, viewUid, shapes => shapes.map(shape => (
    shape.uid === shapeUid ? omitUndefined({ ...shape, ...updates }) : shape
  )));
}

/**
 * Remove a shape.
 * @param story The story.
 * @param frameIndex The index of the frame.
 * @param viewUid The view uid.
 * @param shapeUid The shape uid.
 * @returns The new story.
 */
export function removeShape(
  story: AnnotationStory, frameIndex: number, viewUid: string, shapeUid: string,
): AnnotationStory {
  return updateFrameViewShapes(
    story, frameIndex, viewUid, shapes => shapes.filter(shape => shape.uid !== shapeUid),
  );
}

/**
 * Copy a shape (with a new uid) to another frame, for the same view.
 * @param story The story.
 * @param fromFrameIndex The index of the frame containing the shape.
 * @param viewUid The view uid.
 * @param shapeUid The shape uid.
 * @param toFrameIndex The index of the frame to copy the shape to.
 * @returns The new story.
 */
export function copyShapeToFrame(
  story: AnnotationStory, fromFrameIndex: number, viewUid: string, shapeUid: string,
  toFrameIndex: number,
): AnnotationStory {
  const shape = getFrameViewShapes(story.frames[fromFrameIndex], viewUid)
    .find(s => s.uid === shapeUid);
  if (!shape) {
    return story;
  }
  return addShape(story, toFrameIndex, viewUid, { ...shape, uid: uuidv4() });
}

/**
 * Convert a drawing (the vertices that the user clicked in a view)
 * into an annotation shape.
 * @param drawing The drawing, as { type, vertices }.
 * @returns The shape (with a new uid and default style),
 * or null if the drawing does not have enough vertices.
 */
export function drawingToShape(
  drawing: { type: string; vertices?: [number, number][] } | null | undefined,
): AnnotationShape | null {
  if (!drawing) {
    return null;
  }
  const { type, vertices = [] } = drawing;
  const style = {
    uid: uuidv4(),
    strokeColor: DEFAULT_SHAPE_STROKE_COLOR,
    strokeWidth: DEFAULT_SHAPE_STROKE_WIDTH,
  };
  if (vertices.length >= 2) {
    const [[ax, ay], [bx, by]] = vertices;
    if (type === 'rectangle') {
      // Upper-left origin.
      return {
        ...style,
        type,
        x: Math.min(ax, bx),
        y: Math.min(ay, by),
        width: Math.abs(bx - ax),
        height: Math.abs(by - ay),
      };
    }
    if (type === 'line') {
      return {
        ...style, type, x1: ax, y1: ay, x2: bx, y2: by,
      };
    }
    if (type === 'ellipse') {
      // The first vertex is the centre, the second defines the radii.
      return {
        ...style,
        type,
        x1: ax,
        y1: ay,
        radiusX: Math.abs(bx - ax),
        radiusY: Math.abs(by - ay),
      };
    }
  }
  if (type === 'polygon' && vertices.length >= 3) {
    return { ...style, type, points: vertices };
  }
  if (type === 'polyline' && vertices.length >= 2) {
    return { ...style, type, points: vertices };
  }
  return null;
}

/**
 * Get the index of the frame which should be active after a frame is removed.
 * @param frameIndex The active frame index.
 * @param removedIndex The index of the removed frame.
 * @param numFramesAfter The number of frames after the removal.
 * @returns The new active frame index.
 */
export function getFrameIndexAfterRemove(
  frameIndex: number | null, removedIndex: number, numFramesAfter: number,
): number | null {
  if (typeof frameIndex !== 'number' || numFramesAfter === 0) {
    return numFramesAfter === 0 ? null : frameIndex;
  }
  if (frameIndex === removedIndex) {
    return Math.min(removedIndex, numFramesAfter - 1);
  }
  return frameIndex > removedIndex ? frameIndex - 1 : frameIndex;
}

/**
 * Get the index of the frame which should be active after a frame is moved,
 * so that the same frame remains active.
 * @param frameIndex The active frame index.
 * @param fromIndex The previous index of the moved frame.
 * @param toIndex The new index of the moved frame.
 * @returns The new active frame index.
 */
export function getFrameIndexAfterMove(
  frameIndex: number | null, fromIndex: number, toIndex: number,
): number | null {
  if (typeof frameIndex !== 'number') {
    return frameIndex;
  }
  if (frameIndex === fromIndex) {
    return toIndex;
  }
  if (fromIndex < frameIndex && toIndex >= frameIndex) {
    return frameIndex - 1;
  }
  if (fromIndex > frameIndex && toIndex <= frameIndex) {
    return frameIndex + 1;
  }
  return frameIndex;
}
