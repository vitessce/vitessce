/* eslint-disable */
// Vendored from three@0.162.0 (src/cameras/Camera.js). MIT License, see ../LICENSE.
import { WebGLCoordinateSystem } from '../constants.js';
import { Matrix4 } from '../math/Matrix4.js';
import { Object3D } from '../core/Object3D.js';
import type { Layers } from '../core/Layers.js';
import type { CoordinateSystem } from '../constants.js';
import type { Vector3 } from '../math/Vector3.js';

class Camera extends Object3D {

	declare isCamera: true;
	declare type: string | "Camera";
	declare layers: Layers;
	declare matrixWorldInverse: Matrix4;
	declare projectionMatrix: Matrix4;
	declare projectionMatrixInverse: Matrix4;
	declare coordinateSystem: CoordinateSystem;


	constructor() {

		super();

		this.isCamera = true;

		this.type = 'Camera';

		this.matrixWorldInverse = new Matrix4();

		this.projectionMatrix = new Matrix4();
		this.projectionMatrixInverse = new Matrix4();

		this.coordinateSystem = WebGLCoordinateSystem;

	}

	copy( source: this, recursive?: boolean ): this {

		super.copy( source, recursive );

		this.matrixWorldInverse.copy( source.matrixWorldInverse );

		this.projectionMatrix.copy( source.projectionMatrix );
		this.projectionMatrixInverse.copy( source.projectionMatrixInverse );

		this.coordinateSystem = source.coordinateSystem;

		return this;

	}

	getWorldDirection( target: Vector3 ): Vector3 {

		return super.getWorldDirection( target ).negate();

	}

	updateMatrixWorld( force?: boolean ): void {

		super.updateMatrixWorld( force );

		this.matrixWorldInverse.copy( this.matrixWorld ).invert();

	}

	updateWorldMatrix( updateParents: boolean, updateChildren: boolean ): void {

		super.updateWorldMatrix( updateParents, updateChildren );

		this.matrixWorldInverse.copy( this.matrixWorld ).invert();

	}

	clone(): this {

		return new ( this.constructor as new () => this )().copy( this );

	}

}

export { Camera };
