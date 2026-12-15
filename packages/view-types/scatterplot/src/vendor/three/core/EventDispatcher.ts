/* eslint-disable */
// Vendored from three@0.162.0 (src/core/EventDispatcher.js). MIT License, see ../LICENSE.
/**
 * https://github.com/mrdoob/eventdispatcher.js/
 */

export interface BaseEvent<TEventType extends string = string> {
    readonly type: TEventType;
}

export interface Event<TEventType extends string = string, TTarget = unknown> {
    readonly type: TEventType;
    readonly target: TTarget;
}

export type EventListener<TEventData, TEventType extends string, TTarget> = (
    event: TEventData & Event<TEventType, TTarget>,
) => void;

// A listener of any event, which the implementations of the overloaded methods accept.
type AnyEventListener = ( event: never ) => void;

class EventDispatcher<TEventMap extends {} = {}> {

	_listeners?: Record<string, AnyEventListener[]>;

	addEventListener<T extends Extract<keyof TEventMap, string>>(
        type: T,
        listener: EventListener<TEventMap[T], T, this>,
    ): void;
	addEventListener<T extends string>(type: T, listener: EventListener<{}, T, this>): void;
	addEventListener( type: string, listener: AnyEventListener ): void {

		if ( this._listeners === undefined ) this._listeners = {};

		const listeners = this._listeners;

		if ( listeners[ type ] === undefined ) {

			listeners[ type ] = [];

		}

		if ( listeners[ type ].indexOf( listener ) === - 1 ) {

			listeners[ type ].push( listener );

		}

	}

	hasEventListener<T extends Extract<keyof TEventMap, string>>(
        type: T,
        listener: EventListener<TEventMap[T], T, this>,
    ): boolean;
	hasEventListener<T extends string>(type: T, listener: EventListener<{}, T, this>): boolean;
	hasEventListener( type: string, listener: AnyEventListener ): boolean {

		if ( this._listeners === undefined ) return false;

		const listeners = this._listeners;

		return listeners[ type ] !== undefined && listeners[ type ].indexOf( listener ) !== - 1;

	}

	removeEventListener<T extends Extract<keyof TEventMap, string>>(
        type: T,
        listener: EventListener<TEventMap[T], T, this>,
    ): void;
	removeEventListener<T extends string>(type: T, listener: EventListener<{}, T, this>): void;
	removeEventListener( type: string, listener: AnyEventListener ): void {

		if ( this._listeners === undefined ) return;

		const listeners = this._listeners;
		const listenerArray = listeners[ type ];

		if ( listenerArray !== undefined ) {

			const index = listenerArray.indexOf( listener );

			if ( index !== - 1 ) {

				listenerArray.splice( index, 1 );

			}

		}

	}

	dispatchEvent<T extends Extract<keyof TEventMap, string>>( event: BaseEvent<T> & TEventMap[T] ): void {

		if ( this._listeners === undefined ) return;

		const listeners = this._listeners;
		const listenerArray = listeners[ event.type ];

		if ( listenerArray !== undefined ) {

			const eventWithTarget = event as typeof event & { target: unknown };
			eventWithTarget.target = this;

			// Make a copy, in case listeners are removed while iterating.
			const array = listenerArray.slice( 0 );

			for ( let i = 0, l = array.length; i < l; i ++ ) {

				( array[ i ] as ( event: typeof eventWithTarget ) => void ).call( this, eventWithTarget );

			}

			eventWithTarget.target = null;

		}

	}

}


export { EventDispatcher };
