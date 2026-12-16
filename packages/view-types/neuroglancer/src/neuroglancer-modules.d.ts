// neuroglancer@2.41.2 publishes no type declarations for the modules below.
// These declarations cover only the members that Vitessce uses.

declare module 'neuroglancer/unstable/annotation/annotation_layer_state.js' {
  import type { AnnotationPropertySerializer } from 'neuroglancer/unstable/annotation/index.js';
  import type { WatchableValueInterface } from 'neuroglancer/unstable/trackable_value.js';

  export class AnnotationLayerState {
    /** The value is an error object when the transform is invalid. */
    chunkTransform: WatchableValueInterface<{ layerToChunkTransform?: Float32Array }>;

    source: { annotationPropertySerializers: AnnotationPropertySerializer[] };
  }
}

declare module 'neuroglancer/unstable/layer/annotation/index.js' {
  import type { AnnotationLayerState } from 'neuroglancer/unstable/annotation/annotation_layer_state.js';
  import type { UserLayer } from 'neuroglancer/unstable/layer/index.js';
  import type { WatchableValueInterface } from 'neuroglancer/unstable/trackable_value.js';

  export class AnnotationUserLayer extends UserLayer {
    annotationStates: { states: AnnotationLayerState[] };

    annotationDisplayState: { shader: WatchableValueInterface<string> };
  }
}

declare module 'neuroglancer/unstable/layer/segmentation/index.js' {
  import type { AnnotationLayerState } from 'neuroglancer/unstable/annotation/annotation_layer_state.js';
  import type { UserLayer } from 'neuroglancer/unstable/layer/index.js';
  import type { TrackableAlphaValue } from 'neuroglancer/unstable/trackable_alpha.js';
  import type { WatchableValueInterface } from 'neuroglancer/unstable/trackable_value.js';
  import type { Uint64Map } from 'neuroglancer/unstable/uint64_map.js';
  import type { Uint64Set } from 'neuroglancer/unstable/uint64_set.js';
  import type { NullarySignal } from 'neuroglancer/unstable/util/signal.js';

  export class SegmentationUserLayer extends UserLayer {
    annotationStates: { states: AnnotationLayerState[] };

    displayState: {
      segmentationGroupState: WatchableValueInterface<{ visibleSegments: Uint64Set }>;
      segmentationColorGroupState: WatchableValueInterface<{ segmentStatedColors: Uint64Map }>;
      segmentSelectionState: {
        selectedSegment: bigint;
        set(value: bigint | number | null | undefined, hideSegmentZero?: boolean): void;
        changed: NullarySignal;
      };
      objectAlpha: TrackableAlphaValue;
    };
  }
}
