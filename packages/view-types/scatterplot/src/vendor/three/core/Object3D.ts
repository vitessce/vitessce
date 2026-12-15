/* eslint-disable */
// Vendored from three@0.162.0 (src/core/Object3D.js). MIT License, see ../LICENSE.
import { Quaternion } from '../math/Quaternion.js';
import { Vector3 } from '../math/Vector3.js';
import { Matrix4 } from '../math/Matrix4.js';
import { EventDispatcher } from './EventDispatcher.js';
import { Euler } from '../math/Euler.js';
import { Layers } from './Layers.js';
import { Matrix3 } from '../math/Matrix3.js';
import * as MathUtils from '../math/MathUtils.js';

export interface Object3DEventMap {
    /**
     * Fires when the object has been added to its parent object.
     */
    added: {};

    /**
     * Fires when the object has been removed from its parent object.
     */
    removed: {};

    /**
     * Fires when a new child object has been added.
     */
    childadded: { child: Object3D };

    /**
     * Fires when a new child object has been removed.
     */
    childremoved: { child: Object3D };
}


let _object3DId = 0;

const _v1 = /*@__PURE__*/ new Vector3();
const _q1 = /*@__PURE__*/ new Quaternion();
const _m1 = /*@__PURE__*/ new Matrix4();
const _target = /*@__PURE__*/ new Vector3();

const _position = /*@__PURE__*/ new Vector3();
const _scale = /*@__PURE__*/ new Vector3();
const _quaternion = /*@__PURE__*/ new Quaternion();

const _xAxis = /*@__PURE__*/ new Vector3( 1, 0, 0 );
const _yAxis = /*@__PURE__*/ new Vector3( 0, 1, 0 );
const _zAxis = /*@__PURE__*/ new Vector3( 0, 0, 1 );

const _addedEvent = { type: 'added' } as const;
const _removedEvent = { type: 'removed' } as const;

// The child is reset to null after dispatching, so that the event does not keep a reference to it.
const _childaddedEvent: { type: 'childadded'; child: Object3D | null } = { type: 'childadded', child: null };
const _childremovedEvent: { type: 'childremoved'; child: Object3D | null } = { type: 'childremoved', child: null };

class Object3D<TEventMap extends Object3DEventMap = Object3DEventMap> extends EventDispatcher<TEventMap> {

	declare isObject3D: true;
	declare id: number;
	declare uuid: string;
	declare name: string;
	declare type: string | "Object3D";
	declare parent: Object3D | null;
	declare children: Object3D[];
	declare up: Vector3;
	declare position: Vector3;
	declare rotation: Euler;
	declare quaternion: Quaternion;
	declare scale: Vector3;
	declare modelViewMatrix: Matrix4;
	declare normalMatrix: Matrix3;
	declare matrix: Matrix4;
	declare matrixWorld: Matrix4;
	declare matrixAutoUpdate: boolean;
	declare matrixWorldAutoUpdate: boolean;
	declare matrixWorldNeedsUpdate: boolean;
	declare layers: Layers;
	declare visible: boolean;
	declare castShadow: boolean;
	declare receiveShadow: boolean;
	declare frustumCulled: boolean;
	declare renderOrder: number;
	declare animations: unknown[];
	declare userData: Record<string, unknown>;
	declare customDepthMaterial?: unknown;
	declare customDistanceMaterial?: unknown;
	declare static DEFAULT_UP: Vector3;
	declare static DEFAULT_MATRIX_AUTO_UPDATE: boolean;
	declare static DEFAULT_MATRIX_WORLD_AUTO_UPDATE: boolean;


	constructor() {

		super();

		this.isObject3D = true;

		Object.defineProperty( this, 'id', { value: _object3DId ++ } );

		this.uuid = MathUtils.generateUUID();

		this.name = '';
		this.type = 'Object3D';

		this.parent = null;
		this.children = [];

		this.up = Object3D.DEFAULT_UP.clone();

		const position = new Vector3();
		const rotation = new Euler();
		const quaternion = new Quaternion();
		const scale = new Vector3( 1, 1, 1 );

		function onRotationChange() {

			quaternion.setFromEuler( rotation, false );

		}

		function onQuaternionChange() {

			rotation.setFromQuaternion( quaternion, undefined, false );

		}

		rotation._onChange( onRotationChange );
		quaternion._onChange( onQuaternionChange );

		Object.defineProperties( this, {
			position: {
				configurable: true,
				enumerable: true,
				value: position
			},
			rotation: {
				configurable: true,
				enumerable: true,
				value: rotation
			},
			quaternion: {
				configurable: true,
				enumerable: true,
				value: quaternion
			},
			scale: {
				configurable: true,
				enumerable: true,
				value: scale
			},
			modelViewMatrix: {
				value: new Matrix4()
			},
			normalMatrix: {
				value: new Matrix3()
			}
		} );

		this.matrix = new Matrix4();
		this.matrixWorld = new Matrix4();

		this.matrixAutoUpdate = Object3D.DEFAULT_MATRIX_AUTO_UPDATE;

		this.matrixWorldAutoUpdate = Object3D.DEFAULT_MATRIX_WORLD_AUTO_UPDATE; // checked by the renderer
		this.matrixWorldNeedsUpdate = false;

		this.layers = new Layers();
		this.visible = true;

		this.castShadow = false;
		this.receiveShadow = false;

		this.frustumCulled = true;
		this.renderOrder = 0;

		this.animations = [];

		this.userData = {};

	}

	onBeforeShadow( /* renderer, object, camera, shadowCamera, geometry, depthMaterial, group */ ): void {}

	onAfterShadow( /* renderer, object, camera, shadowCamera, geometry, depthMaterial, group */ ): void {}

	onBeforeRender( /* renderer, scene, camera, geometry, material, group */ ): void {}

	onAfterRender( /* renderer, scene, camera, geometry, material, group */ ): void {}

	applyMatrix4( matrix: Matrix4 ): void {

		if ( this.matrixAutoUpdate ) this.updateMatrix();

		this.matrix.premultiply( matrix );

		this.matrix.decompose( this.position, this.quaternion, this.scale );

	}

	applyQuaternion( q: Quaternion ): this {

		this.quaternion.premultiply( q );

		return this;

	}

	setRotationFromAxisAngle( axis: Vector3, angle: number ): void {

		// assumes axis is normalized

		this.quaternion.setFromAxisAngle( axis, angle );

	}

	setRotationFromEuler( euler: Euler ): void {

		this.quaternion.setFromEuler( euler, true );

	}

	setRotationFromMatrix( m: Matrix4 ): void {

		// assumes the upper 3x3 of m is a pure rotation matrix (i.e, unscaled)

		this.quaternion.setFromRotationMatrix( m );

	}

	setRotationFromQuaternion( q: Quaternion ): void {

		// assumes q is normalized

		this.quaternion.copy( q );

	}

	rotateOnAxis( axis: Vector3, angle: number ): this {

		// rotate object on axis in object space
		// axis is assumed to be normalized

		_q1.setFromAxisAngle( axis, angle );

		this.quaternion.multiply( _q1 );

		return this;

	}

	rotateOnWorldAxis( axis: Vector3, angle: number ): this {

		// rotate object on axis in world space
		// axis is assumed to be normalized
		// method assumes no rotated parent

		_q1.setFromAxisAngle( axis, angle );

		this.quaternion.premultiply( _q1 );

		return this;

	}

	rotateX( angle: number ): this {

		return this.rotateOnAxis( _xAxis, angle );

	}

	rotateY( angle: number ): this {

		return this.rotateOnAxis( _yAxis, angle );

	}

	rotateZ( angle: number ): this {

		return this.rotateOnAxis( _zAxis, angle );

	}

	translateOnAxis( axis: Vector3, distance: number ): this {

		// translate object by distance along axis in object space
		// axis is assumed to be normalized

		_v1.copy( axis ).applyQuaternion( this.quaternion );

		this.position.add( _v1.multiplyScalar( distance ) );

		return this;

	}

	translateX( distance: number ): this {

		return this.translateOnAxis( _xAxis, distance );

	}

	translateY( distance: number ): this {

		return this.translateOnAxis( _yAxis, distance );

	}

	translateZ( distance: number ): this {

		return this.translateOnAxis( _zAxis, distance );

	}

	localToWorld( vector: Vector3 ): Vector3 {

		this.updateWorldMatrix( true, false );

		return vector.applyMatrix4( this.matrixWorld );

	}

	worldToLocal( vector: Vector3 ): Vector3 {

		this.updateWorldMatrix( true, false );

		return vector.applyMatrix4( _m1.copy( this.matrixWorld ).invert() );

	}

	lookAt(vector: Vector3): void;
	lookAt(x: number, y: number, z: number): void;
	lookAt( x: Vector3 | number, y?: number, z?: number ): void {

		// This method does not support objects having non-uniformly-scaled parent(s)

		if ( typeof x !== 'number' ) {

			_target.copy( x );

		} else {

			_target.set( x, y!, z! );

		}

		const parent = this.parent;

		this.updateWorldMatrix( true, false );

		_position.setFromMatrixPosition( this.matrixWorld );

		const flags = this as { isCamera?: boolean; isLight?: boolean };
		if ( flags.isCamera || flags.isLight ) {

			_m1.lookAt( _position, _target, this.up );

		} else {

			_m1.lookAt( _target, _position, this.up );

		}

		this.quaternion.setFromRotationMatrix( _m1 );

		if ( parent ) {

			_m1.extractRotation( parent.matrixWorld );
			_q1.setFromRotationMatrix( _m1 );
			this.quaternion.premultiply( _q1.invert() );

		}

	}

	add( ...objects: Object3D[] ): this {

		if ( objects.length > 1 ) {

			for ( let i = 0; i < objects.length; i ++ ) {

				this.add( objects[ i ] );

			}

			return this;

		}

		const object = objects[ 0 ];

		if ( object === this ) {

			console.error( 'THREE.Object3D.add: object can\'t be added as a child of itself.', object );
			return this;

		}

		if ( object && object.isObject3D ) {

			if ( object.parent !== null ) {

				object.parent.remove( object );

			}

			object.parent = this;
			this.children.push( object );

			object.dispatchEvent( _addedEvent );

			_childaddedEvent.child = object;
			( this as Object3D ).dispatchEvent( _childaddedEvent as Object3DEventMap[ 'childadded' ] & { type: 'childadded' } );
			_childaddedEvent.child = null;

		} else {

			console.error( 'THREE.Object3D.add: object not an instance of THREE.Object3D.', object );

		}

		return this;

	}

	remove( ...objects: Object3D[] ): this {

		if ( objects.length > 1 ) {

			for ( let i = 0; i < objects.length; i ++ ) {

				this.remove( objects[ i ] );

			}

			return this;

		}

		const object = objects[ 0 ];

		const index = this.children.indexOf( object );

		if ( index !== - 1 ) {

			object.parent = null;
			this.children.splice( index, 1 );

			object.dispatchEvent( _removedEvent );

			_childremovedEvent.child = object;
			( this as Object3D ).dispatchEvent( _childremovedEvent as Object3DEventMap[ 'childremoved' ] & { type: 'childremoved' } );
			_childremovedEvent.child = null;

		}

		return this;

	}

	removeFromParent(): this {

		const parent = this.parent;

		if ( parent !== null ) {

			parent.remove( this );

		}

		return this;

	}

	clear(): this {

		return this.remove( ... this.children );

	}

	attach( object: Object3D ): this {

		// adds object as a child of this, while maintaining the object's world transform

		// Note: This method does not support scene graphs having non-uniformly-scaled nodes(s)

		this.updateWorldMatrix( true, false );

		_m1.copy( this.matrixWorld ).invert();

		if ( object.parent !== null ) {

			object.parent.updateWorldMatrix( true, false );

			_m1.multiply( object.parent.matrixWorld );

		}

		object.applyMatrix4( _m1 );

		this.add( object );

		object.updateWorldMatrix( false, true );

		return this;

	}

	getObjectById( id: number ): Object3D | undefined {

		return this.getObjectByProperty( 'id', id );

	}

	getObjectByName( name: string ): Object3D | undefined {

		return this.getObjectByProperty( 'name', name );

	}

	getObjectByProperty( name: string, value: unknown ): Object3D | undefined {

		if ( ( this as unknown as Record<string, unknown> )[ name ] === value ) return this;

		for ( let i = 0, l = this.children.length; i < l; i ++ ) {

			const child = this.children[ i ];
			const object = child.getObjectByProperty( name, value );

			if ( object !== undefined ) {

				return object;

			}

		}

		return undefined;

	}

	getObjectsByProperty( name: string, value: unknown, result: Object3D[] = [] ): Object3D[] {

		if ( ( this as unknown as Record<string, unknown> )[ name ] === value ) result.push( this );

		const children = this.children;

		for ( let i = 0, l = children.length; i < l; i ++ ) {

			children[ i ].getObjectsByProperty( name, value, result );

		}

		return result;

	}

	getWorldPosition( target: Vector3 ): Vector3 {

		this.updateWorldMatrix( true, false );

		return target.setFromMatrixPosition( this.matrixWorld );

	}

	getWorldQuaternion( target: Quaternion ): Quaternion {

		this.updateWorldMatrix( true, false );

		this.matrixWorld.decompose( _position, target, _scale );

		return target;

	}

	getWorldScale( target: Vector3 ): Vector3 {

		this.updateWorldMatrix( true, false );

		this.matrixWorld.decompose( _position, _quaternion, target );

		return target;

	}

	getWorldDirection( target: Vector3 ): Vector3 {

		this.updateWorldMatrix( true, false );

		const e = this.matrixWorld.elements;

		return target.set( e[ 8 ], e[ 9 ], e[ 10 ] ).normalize();

	}

	traverse( callback: (object: Object3D) => unknown ): void {

		callback( this );

		const children = this.children;

		for ( let i = 0, l = children.length; i < l; i ++ ) {

			children[ i ].traverse( callback );

		}

	}

	traverseVisible( callback: (object: Object3D) => unknown ): void {

		if ( this.visible === false ) return;

		callback( this );

		const children = this.children;

		for ( let i = 0, l = children.length; i < l; i ++ ) {

			children[ i ].traverseVisible( callback );

		}

	}

	traverseAncestors( callback: (object: Object3D) => unknown ): void {

		const parent = this.parent;

		if ( parent !== null ) {

			callback( parent );

			parent.traverseAncestors( callback );

		}

	}

	updateMatrix(): void {

		this.matrix.compose( this.position, this.quaternion, this.scale );

		this.matrixWorldNeedsUpdate = true;

	}

	updateMatrixWorld( force?: boolean ): void {

		if ( this.matrixAutoUpdate ) this.updateMatrix();

		if ( this.matrixWorldNeedsUpdate || force ) {

			if ( this.parent === null ) {

				this.matrixWorld.copy( this.matrix );

			} else {

				this.matrixWorld.multiplyMatrices( this.parent.matrixWorld, this.matrix );

			}

			this.matrixWorldNeedsUpdate = false;

			force = true;

		}

		// update children

		const children = this.children;

		for ( let i = 0, l = children.length; i < l; i ++ ) {

			const child = children[ i ];

			if ( child.matrixWorldAutoUpdate === true || force === true ) {

				child.updateMatrixWorld( force );

			}

		}

	}

	updateWorldMatrix( updateParents: boolean, updateChildren: boolean ): void {

		const parent = this.parent;

		if ( updateParents === true && parent !== null && parent.matrixWorldAutoUpdate === true ) {

			parent.updateWorldMatrix( true, false );

		}

		if ( this.matrixAutoUpdate ) this.updateMatrix();

		if ( this.parent === null ) {

			this.matrixWorld.copy( this.matrix );

		} else {

			this.matrixWorld.multiplyMatrices( this.parent.matrixWorld, this.matrix );

		}

		// update children

		if ( updateChildren === true ) {

			const children = this.children;

			for ( let i = 0, l = children.length; i < l; i ++ ) {

				const child = children[ i ];

				if ( child.matrixWorldAutoUpdate === true ) {

					child.updateWorldMatrix( false, true );

				}

			}

		}

	}

	clone( recursive?: boolean ): this {

		return new ( this.constructor as new () => this )().copy( this, recursive );

	}

	copy( source: this, recursive: boolean = true ): this {

		this.name = source.name;

		this.up.copy( source.up );

		this.position.copy( source.position );
		this.rotation.order = source.rotation.order;
		this.quaternion.copy( source.quaternion );
		this.scale.copy( source.scale );

		this.matrix.copy( source.matrix );
		this.matrixWorld.copy( source.matrixWorld );

		this.matrixAutoUpdate = source.matrixAutoUpdate;

		this.matrixWorldAutoUpdate = source.matrixWorldAutoUpdate;
		this.matrixWorldNeedsUpdate = source.matrixWorldNeedsUpdate;

		this.layers.mask = source.layers.mask;
		this.visible = source.visible;

		this.castShadow = source.castShadow;
		this.receiveShadow = source.receiveShadow;

		this.frustumCulled = source.frustumCulled;
		this.renderOrder = source.renderOrder;

		this.animations = source.animations.slice();

		this.userData = JSON.parse( JSON.stringify( source.userData ) );

		if ( recursive === true ) {

			for ( let i = 0; i < source.children.length; i ++ ) {

				const child = source.children[ i ];
				this.add( child.clone() );

			}

		}

		return this;

	}

}

Object3D.DEFAULT_UP = /*@__PURE__*/ new Vector3( 0, 1, 0 );
Object3D.DEFAULT_MATRIX_AUTO_UPDATE = true;
Object3D.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = true;

export { Object3D };
