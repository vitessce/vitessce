/* eslint-disable react-refresh/only-export-components */
import React, { PureComponent, Suspense } from 'react';
// Only type imports from neuroglancer here: it is loaded lazily, with ReactNeuroglancer.
import type { EventActionMap } from 'neuroglancer/unstable/util/event_action_map.js';
import type { NullarySignal } from 'neuroglancer/unstable/util/signal.js';
import { NeuroglancerGlobalStyles } from './styles.js';
import type ReactNeuroglancer from './ReactNeuroglancer.js';
import type { ReactNeuroglancerProps } from './ReactNeuroglancer.js';

const LazyReactNeuroglancer = React.lazy(() => import('./ReactNeuroglancer.js'));

// Overrides an inherited binding: no listener handles this action.
const NO_OP_ACTION = { action: 'vitessce-no-op' };

type HoverHandler = (cellId: string | null, hoverCoord?: number[] | null) => void;

type NeuroglancerCompProps = Pick<ReactNeuroglancerProps,
  | 'viewerState' | 'cellColorMapping' | 'onLayerLoadingChange' | 'onAnnotationSourceReady'
  | 'allowEmptySegments' | 'onMeshLoadingChange' | 'axisLinesVisible' | 'boundsVisible'
  | 'orthographic' | 'scaleBarVisible' | 'cameraResetRequest' | 'backgroundTheme'
  | 'onMeshesLoadedChange'
> & {
  classes: { neuroglancerWrapper: string };
  /** No longer called (see https://github.com/vitessce/vitessce/pull/2439). */
  onSegmentClick?: (value: unknown) => void;
  onSelectHoveredCoords?: HoverHandler;
  setViewerState: NonNullable<ReactNeuroglancerProps['onViewerStateChanged']>;
  /** Receives a getter for the perspective panel's view-projection matrix. */
  onViewerReady?: (getViewProjectionMat: () => ArrayLike<number> | undefined) => void;
  getMeshIdToCellId?: (meshId: string) => string | undefined;
  centroidAnnotationUrlsByLayerName?: Record<string, string | undefined>;
  decodeCentroidById?: (layerName: string, buffer: ArrayBuffer) => string | null | undefined;
};

type NeuroglancerCompState = { createChunkWorker: (() => Worker) | null };

export class NeuroglancerComp extends PureComponent<NeuroglancerCompProps, NeuroglancerCompState> {
  isComponentMounted = false;

  latestOnSelectHoveredCoords: HoverHandler | undefined;

  latestOnSegmentClick: NeuroglancerCompProps['onSegmentClick'];

  prevHoverHandler: (() => void) | null;

  prevMouseStateChanged: NullarySignal | null;

  constructor(props: NeuroglancerCompProps) {
    super(props);
    this.prevMouseStateChanged = null;
    this.prevHoverHandler = null;
    this.onViewerStateChanged = this.onViewerStateChanged.bind(this);
    this.onRef = this.onRef.bind(this);
    // To avoid closure for onSegmentClick(), to update the selection
    this.latestOnSegmentClick = props.onSegmentClick;
    this.latestOnSelectHoveredCoords = props.onSelectHoveredCoords;
    this.state = { createChunkWorker: null };
  }

  onRef(viewerRef: ReactNeuroglancer | null) {
    // Here, we have access to the viewerRef.viewer object,
    // which we can use to add/remove event handlers.

    if (viewerRef?.viewer) {
      // Mount
      const { viewer } = viewerRef;
      this.prevMouseStateChanged = viewer.mouseState.changed;
      // For now, can omit the sliceView bindings, as we only use perspectiveView
      // viewer.inputEventBindings.sliceView.set('at:dblclick0', NO_OP_ACTION);
      viewer.inputEventBindings.perspectiveView.set('at:dblclick0', NO_OP_ACTION);

      // Disable space interaction to prevent triggering 4panels layout.
      viewer.inputEventBindings.sliceView.set('at:space', NO_OP_ACTION);
      viewer.inputEventBindings.perspectiveView.set('at:space', NO_OP_ACTION);

      // Remap plain wheel to  ctrl+wheel (zoom) action
      // by traversing the parent binding maps.
      const remapWheelToZoom = (map: EventActionMap) => {
        if (map.bindings) {
          const ctrlWheelAction = map.bindings.get('at:control+wheel');
          if (ctrlWheelAction) {
            // Replace plain wheel with the zoom action
            map.bindings.set('at:wheel', ctrlWheelAction);
            const ctrlWheelBubble = map.bindings.get('bubble:control+wheel');
            if (ctrlWheelBubble) {
              map.bindings.set('bubble:wheel', ctrlWheelBubble);
            }
          }
        }
        if (map.parents) {
          map.parents.forEach(p => remapWheelToZoom(p));
        }
      };

      remapWheelToZoom(viewer.inputEventBindings.perspectiveView);

      const { onViewerReady } = this.props;

      this.prevHoverHandler = () => {
        const ms = viewer.mouseState;
        // World (global-space) position under the cursor, like spatialBeta's hoverInfo.coordinate.
        const hoverCoord = ms.active && ms.position?.length >= 3
          ? [ms.position[0], ms.position[1], ms.position[2]]
          : null;
        // Read props at hover time (not at mount) so URLs that resolve later are used.
        const {
          getMeshIdToCellId, centroidAnnotationUrlsByLayerName, decodeCentroidById,
        } = this.props;
        if (ms.pickedAnnotationId != null) {
          // Resolve which annotation layer was picked. Only centroid layers
          // (from obsLocations.ng-annotations) carry a MeshID in their by_id records;
          // transcript/standalone point layers must not be mapped to cell meshes.
          const layerName = viewerRef.getPickedAnnotationLayerName();
          const annotationUrl = layerName
            ? centroidAnnotationUrlsByLayerName?.[layerName]
            : null;
          if (!layerName || !annotationUrl) {
            this.latestOnSelectHoveredCoords?.(null);
            return;
          }
          // For centroid hover: pickedAnnotationId is a by_id lookup key (not MeshID).
          // Fetch by_id record and decode the mesh segment ID by property name
          // (from the annotation info), then convert MeshID to CellID.
          const byIdKey = String(ms.pickedAnnotationId);
          fetch(`${annotationUrl}/by_id/${byIdKey}`)
            .then(r => r.arrayBuffer())
            .then((buf) => {
              const actualMeshId = decodeCentroidById?.(layerName, buf);
              if (!actualMeshId) {
                this.latestOnSelectHoveredCoords?.(null);
                return;
              }
              const cellId = getMeshIdToCellId?.(actualMeshId) ?? actualMeshId;
              this.latestOnSelectHoveredCoords?.(cellId, hoverCoord);
            })
            .catch(() => undefined);
          return;
        }
        // TODO: Undo if meshes and cells have same id
        if (ms.pickedValue !== undefined && ms.pickedValue !== null) {
          // Mainline NG segment IDs are bigint (fork: Uint64 {low, high}).
          const meshId = String(ms.pickedValue);
          const cellId = getMeshIdToCellId?.(meshId) ?? meshId;
          this.latestOnSelectHoveredCoords?.(cellId, hoverCoord);
          return;
        }
        this.latestOnSelectHoveredCoords?.(null);
      };

      onViewerReady?.(() => viewerRef.getViewProjectionMat());

      viewer.mouseState.changed.add(this.prevHoverHandler);
    } else {
      if (this.prevMouseStateChanged && this.prevHoverHandler) {
        this.prevMouseStateChanged.remove(this.prevHoverHandler);
        this.prevHoverHandler = null;
      }
      this.prevMouseStateChanged = null;
    }
  }

  onViewerStateChanged(nextState: Parameters<NeuroglancerCompProps['setViewerState']>[0]) {
    const { setViewerState } = this.props;
    setViewerState(nextState);
  }

  componentDidUpdate(prevProps: NeuroglancerCompProps) {
    const { onSelectHoveredCoords } = this.props;
    if (prevProps.onSelectHoveredCoords !== onSelectHoveredCoords) {
      this.latestOnSelectHoveredCoords = onSelectHoveredCoords;
    }
  }

  componentDidMount() {
    // The inlined worker code is several MB, so load it only when a Neuroglancer view mounts.
    // The viewer creates (and, on dispose, terminates) its own chunk worker from this
    // factory, so worker lifetime always matches viewer lifetime, including StrictMode
    // mount/unmount/re-mount cycles.
    this.isComponentMounted = true;
    import('@vitessce/neuroglancer-workers').then(({ ChunkWorker }) => {
      if (!this.isComponentMounted) return;
      this.setState({ createChunkWorker: ChunkWorker });
    });
  }

  componentWillUnmount() {
    this.isComponentMounted = false;
  }

  render() {
    const { classes,
      viewerState,
      cellColorMapping,
      onLayerLoadingChange,
      onAnnotationSourceReady,
      allowEmptySegments,
      onMeshLoadingChange,
      axisLinesVisible,
      boundsVisible,
      orthographic,
      scaleBarVisible,
      cameraResetRequest,
      backgroundTheme,
      onMeshesLoadedChange,
    } = this.props;
    const { createChunkWorker } = this.state;
    return (
      <>
        <NeuroglancerGlobalStyles classes={classes} />
        <div className={classes.neuroglancerWrapper}>
          <Suspense fallback={<div>Loading...</div>}>
            {createChunkWorker && (
              <LazyReactNeuroglancer
                viewerState={viewerState}
                onViewerStateChanged={this.onViewerStateChanged}
                onLayerLoadingChange={onLayerLoadingChange}
                createChunkWorker={createChunkWorker}
                cellColorMapping={cellColorMapping}
                ref={this.onRef}
                onAnnotationSourceReady={onAnnotationSourceReady}
                allowEmptySegments={allowEmptySegments}
                axisLinesVisible={axisLinesVisible}
                boundsVisible={boundsVisible}
                orthographic={orthographic}
                scaleBarVisible={scaleBarVisible}
                cameraResetRequest={cameraResetRequest}
                backgroundTheme={backgroundTheme}
                onMeshLoadingChange={onMeshLoadingChange}
                onMeshesLoadedChange={onMeshesLoadedChange}
              />
            )}
          </Suspense>
        </div>
      </>
    );
  }
}
