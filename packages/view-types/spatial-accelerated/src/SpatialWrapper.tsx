import React, { Suspense, useState } from 'react';
// Note: need to be careful about versions of RTF, Three, React, and React DOM in package.json
// to avoid multiple copies of RTF, since the Canvas depends on a React Context.
// Otherwise you may see errors such as "useThree can only be used inside the Canvas component!".
import { Canvas } from '@react-three/fiber';
import { useViewConfigStore } from '@vitessce/vit-s';
import { VolumeView } from './VolumeView.js';
import type { VolumeViewProps } from './VolumeView.js';
import { VolumeInfoPanel } from './VolumeInfoPanel.js';
import { DEFAULT_VOLUME_CAMERA, CAMERA_FAR } from './camera-snapshot.js';
import type { VolumeDataManager } from './VolumeDataManager.js';

export type SpatialWrapperProps = VolumeViewProps & {
  uuid?: string;
  spatialBackgroundTheme?: string | null;
};

export function SpatialWrapper(props: SpatialWrapperProps) {
  const {
    spatialRenderingMode, spatialBackgroundTheme, spatialCameraSnapshot, uuid,
  } = props;
  // Options for figures, read from the view's props in the view config, since
  // SpatialSubscriber only passes on the props it knows.
  const {
    volumeProjection = 'perspective',
    volumeColorByResolution,
  } = useViewConfigStore(
    state => state.viewConfig?.layout?.find(view => view.uid === uuid)?.props,
  ) ?? {};
  // Set by VolumeView once the data manager is initialized.
  const [dataManager, setDataManager] = useState<VolumeDataManager | null>(null);

  // const [renderingStats, setRenderingStats] = useState({ fps: 0 });
  // const [zarrStoreInfo, setZarrStoreInfo] = useState(null);
  // const [deviceLimits, setDeviceLimits] = useState(null);
  // const volumeViewRef = useRef(null);

  // Handle initialization completion from VolumeView
  /*
  const handleInitComplete = (initData) => {
    if (initData.zarrStoreInfo) {
      setZarrStoreInfo(initData.zarrStoreInfo);
    }
    if (initData.deviceLimits) {
      setDeviceLimits(initData.deviceLimits);
    }
  };
  */

  return (
    <>
      <Canvas
        frameloop="always"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          padding: 0,
          margin: 0,
          // Shows through where the volume is transparent.
          // Follows the view's "Light background" option (the spatialBackgroundTheme
          // coordination value), independent of the overall Vitessce theme.
          backgroundColor: spatialBackgroundTheme === 'light' ? 'white' : 'black',
        }}
        camera={{
          fov: 50,
          up: DEFAULT_VOLUME_CAMERA.up,
          position: DEFAULT_VOLUME_CAMERA.position,
          near: 0.01,
          far: CAMERA_FAR,
        }}
        gl={{
          antialias: true,
          logarithmicDepthBuffer: false,
          preserveDrawingBuffer: false,
          autoClear: false,
        }}
      >
        <Suspense fallback="Initializing Volume View...">
          <VolumeView
            {...props}
            isOrthographic={volumeProjection === 'orthographic'}
            isColoredByResolution={volumeColorByResolution === true}
            onDataManagerReady={setDataManager}
          />
        </Suspense>
      </Canvas>
      {dataManager && spatialRenderingMode === '3D' ? (
        <VolumeInfoPanel dataManager={dataManager} cameraSnapshot={spatialCameraSnapshot} />
      ) : null}
    </>
  );
}
