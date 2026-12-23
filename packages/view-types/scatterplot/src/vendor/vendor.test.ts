import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { PerspectiveCamera } from './three/cameras/PerspectiveCamera.js';
import { Object3D } from './three/core/Object3D.js';
import { Euler } from './three/math/Euler.js';
import { Matrix4 } from './three/math/Matrix4.js';
import { Plane } from './three/math/Plane.js';
import { Quaternion } from './three/math/Quaternion.js';
import { Ray } from './three/math/Ray.js';
import { Vector3 } from './three/math/Vector3.js';

// The vendored subset of three was ported to TypeScript,
// so these tests check that it still computes what three computes.

function expectClose(actual: ArrayLike<number>, expected: ArrayLike<number>) {
  expect(actual.length).toEqual(expected.length);
  Array.from(expected).forEach((value, i) => {
    expect(actual[i]).toBeCloseTo(value, 10);
  });
}

describe('vendored three', () => {
  it('projects like a three PerspectiveCamera', () => {
    const camera = new PerspectiveCamera(45, 1.5, 0.1, 1000);
    const expected = new THREE.PerspectiveCamera(45, 1.5, 0.1, 1000);
    [camera, expected].forEach((c) => {
      c.position.set(10, -20, 30);
      c.up.set(0, 0, 1);
      c.lookAt(1, 2, 3);
      c.updateMatrixWorld();
    });
    expectClose(camera.projectionMatrix.elements, expected.projectionMatrix.elements);
    expectClose(camera.matrixWorldInverse.elements, expected.matrixWorldInverse.elements);
    expectClose(camera.quaternion.toArray(), expected.quaternion.toArray());

    const point = new Vector3(4, 5, 6).applyMatrix4(camera.matrixWorldInverse)
      .applyMatrix4(camera.projectionMatrix);
    const expectedPoint = new THREE.Vector3(4, 5, 6).project(expected);
    expectClose(point.toArray(), expectedPoint.toArray());
  });

  it('projects like a three PerspectiveCamera with a view offset', () => {
    const camera = new PerspectiveCamera(60, 2, 1, 100);
    const expected = new THREE.PerspectiveCamera(60, 2, 1, 100);
    camera.setViewOffset(800, 400, 100, 50, 400, 200);
    expected.setViewOffset(800, 400, 100, 50, 400, 200);
    expectClose(camera.projectionMatrix.elements, expected.projectionMatrix.elements);
    camera.clearViewOffset();
    expected.clearViewOffset();
    expectClose(camera.projectionMatrix.elements, expected.projectionMatrix.elements);
  });

  it('accepts a vector or numbers in the overloaded Matrix4 methods', () => {
    const fromNumbers = new Matrix4().makeTranslation(1, 2, 3);
    const fromVector = new Matrix4().makeTranslation(new Vector3(1, 2, 3));
    const expected = new THREE.Matrix4().makeTranslation(1, 2, 3);
    expectClose(fromNumbers.toArray(), expected.toArray());
    expectClose(fromVector.toArray(), expected.toArray());

    const withPosition = new Matrix4().setPosition(new Vector3(4, 5, 6));
    expectClose(withPosition.toArray(), new Matrix4().setPosition(4, 5, 6).toArray());
    expectClose(withPosition.clone().toArray(), withPosition.toArray());
  });

  it('converts between Euler angles and quaternions like three', () => {
    const euler = new Euler(0.1, 0.2, 0.3, 'ZYX');
    const quaternion = new Quaternion().setFromEuler(euler);
    const expected = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, 0.2, 0.3, 'ZYX'));
    expectClose(quaternion.toArray(), expected.toArray());

    const roundTrip = new Euler().setFromQuaternion(quaternion, 'ZYX');
    expectClose([roundTrip.x, roundTrip.y, roundTrip.z], [0.1, 0.2, 0.3]);
    expect(roundTrip.order).toEqual('ZYX');
  });

  it('adds and removes several children at once', () => {
    const parent = new Object3D();
    const a = new Object3D();
    const b = new Object3D();
    parent.add(a, b);
    expect(parent.children).toEqual([a, b]);
    expect(a.parent).toBe(parent);
    parent.remove(a, b);
    expect(parent.children).toEqual([]);
    expect(b.parent).toBeNull();
  });

  it('intersects a ray with a plane like three', () => {
    const ray = new Ray(new Vector3(0, 0, 10), new Vector3(0.1, 0.2, -1).normalize());
    const plane = new Plane(new Vector3(0, 0, 1), 0);
    const expected = new THREE.Ray(
      new THREE.Vector3(0, 0, 10), new THREE.Vector3(0.1, 0.2, -1).normalize(),
    ).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3());
    const intersection = ray.intersectPlane(plane, new Vector3());
    expect(intersection).not.toBeNull();
    expect(expected).not.toBeNull();
    expectClose(intersection!.toArray(), expected!.toArray());

    const parallelRay = new Ray(new Vector3(0, 0, 10), new Vector3(1, 0, 0));
    expect(parallelRay.intersectPlane(plane, new Vector3())).toBeNull();
  });
});
