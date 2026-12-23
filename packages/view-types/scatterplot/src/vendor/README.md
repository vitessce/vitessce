We vendor `PerspectiveCamera` and `OrbitControls` from `three` and `three-stdlib` here, as we only need this camera control functionality, and do not need the rest of ThreeJS for this purpose.
This helps us to avoid dependency conflicts, as some 3D rendering functionality requires particular ThreeJS versions, as documented in the [upgrade guide](https://vitessce.io/docs/upgrade-guide/#threejs-and-react-three-fiber-peer-dependencies).

The sources are TypeScript. The types of the `three` sources come from `@types/three@0.162.0`; the `three-stdlib` sources were already TypeScript. Changes from the upstream sources:
- Methods whose types need `three` classes that are not vendored are removed: `Object3D.raycast`, `Object3D.toJSON` (and the camera overrides), `fromBufferAttribute` (`Vector2`, `Vector3`, `Quaternion`), `Vector3.setFromCylindrical` and `setFromColor`, and the box, sphere and line methods of `Plane` and `Ray`.
- Private fields that `@types/three` does not declare (such as `Quaternion._x`) are declared.
- The implementations of overloaded methods narrow their arguments with `typeof` checks instead of `isVector3`-style flags.
- `Object3D.add` and `Object3D.remove` take rest parameters instead of reading `arguments`.
- `OrbitControls.stopListenToKeyEvents` does nothing when `listenToKeyEvents` was not called, instead of throwing.
