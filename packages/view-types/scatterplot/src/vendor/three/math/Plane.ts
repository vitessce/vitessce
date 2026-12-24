/* eslint-disable */
// Vendored from three@0.162.0 (src/math/Plane.js). MIT License, see ../LICENSE.
import { Matrix3 } from './Matrix3.js';
import { Vector3 } from './Vector3.js';
import type { Matrix4 } from './Matrix4.js';

const _vector1 = /*@__PURE__*/ new Vector3();
const _vector2 = /*@__PURE__*/ new Vector3();
const _normalMatrix = /*@__PURE__*/ new Matrix3();

class Plane {

	declare normal: Vector3;
	declare constant: number;
	declare isPlane: true;


	constructor( normal: Vector3 = new Vector3( 1, 0, 0 ), constant: number = 0 ) {

		this.isPlane = true;

		// normal is assumed to be normalized

		this.normal = normal;
		this.constant = constant;

	}

	set( normal: Vector3, constant: number ): Plane {

		this.normal.copy( normal );
		this.constant = constant;

		return this;

	}

	setComponents( x: number, y: number, z: number, w: number ): Plane {

		this.normal.set( x, y, z );
		this.constant = w;

		return this;

	}

	setFromNormalAndCoplanarPoint( normal: Vector3, point: Vector3 ): Plane {

		this.normal.copy( normal );
		this.constant = - point.dot( this.normal );

		return this;

	}

	setFromCoplanarPoints( a: Vector3, b: Vector3, c: Vector3 ): Plane {

		const normal = _vector1.subVectors( c, b ).cross( _vector2.subVectors( a, b ) ).normalize();

		// Q: should an error be thrown if normal is zero (e.g. degenerate plane)?

		this.setFromNormalAndCoplanarPoint( normal, a );

		return this;

	}

	copy( plane: Plane ): this {

		this.normal.copy( plane.normal );
		this.constant = plane.constant;

		return this;

	}

	normalize(): Plane {

		// Note: will lead to a divide by zero if the plane is invalid.

		const inverseNormalLength = 1.0 / this.normal.length();
		this.normal.multiplyScalar( inverseNormalLength );
		this.constant *= inverseNormalLength;

		return this;

	}

	negate(): Plane {

		this.constant *= - 1;
		this.normal.negate();

		return this;

	}

	distanceToPoint( point: Vector3 ): number {

		return this.normal.dot( point ) + this.constant;

	}

	projectPoint( point: Vector3, target: Vector3 ): Vector3 {

		return target.copy( point ).addScaledVector( this.normal, - this.distanceToPoint( point ) );

	}

	coplanarPoint( target: Vector3 ): Vector3 {

		return target.copy( this.normal ).multiplyScalar( - this.constant );

	}

	applyMatrix4( matrix: Matrix4, optionalNormalMatrix?: Matrix3 ): Plane {

		const normalMatrix = optionalNormalMatrix || _normalMatrix.getNormalMatrix( matrix );

		const referencePoint = this.coplanarPoint( _vector1 ).applyMatrix4( matrix );

		const normal = this.normal.applyMatrix3( normalMatrix ).normalize();

		this.constant = - referencePoint.dot( normal );

		return this;

	}

	translate( offset: Vector3 ): Plane {

		this.constant -= offset.dot( this.normal );

		return this;

	}

	equals( plane: Plane ): boolean {

		return plane.normal.equals( this.normal ) && ( plane.constant === this.constant );

	}

	clone(): this {

		return new ( this.constructor as new () => this )().copy( this );

	}

}

export { Plane };
