/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext } from 'react';
import type { ComponentType } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import type { PluginAsyncFunction } from '@vitessce/plugins';

export type AsyncFunctionsContextValue = {
  // Keys are function types and values are the async functions.
  asyncFunctions?: Record<string, PluginAsyncFunction['asyncFunction']>;
  queryClient?: QueryClient;
};

/** A registered async function, which takes the query client before its own arguments. */
type RegisteredAsyncFunction = (
  ctx: { queryClient: QueryClient | undefined }, ...args: unknown[]
) => Promise<unknown>;

export const AsyncFunctionsContext = createContext<AsyncFunctionsContextValue>({});

/**
 * Get a registered async function, with the query client already applied.
 * The registry does not relate function types to their signatures,
 * so callers name the resolved value with the type parameter.
 */
export function useAsyncFunction<R = unknown>(
  functionType: string,
): (...args: unknown[]) => Promise<R> {
  const context = useContext(AsyncFunctionsContext);
  const origFunction = context?.asyncFunctions?.[functionType] as
    RegisteredAsyncFunction | undefined;
  const queryClient = context?.queryClient;
  // We use partial function application here, so that the caller
  // does not need to worry about passing in the queryClient.
  const partialFunction = (...args: unknown[]) => {
    if (!origFunction) {
      throw new Error(`The async function ${functionType} is not registered.`);
    }
    return origFunction({ queryClient }, ...args) as Promise<R>;
  };
  return partialFunction;
}

// Keys are view UIDs and values are the corresponding React components.
export const PageModeViewContext = createContext<Record<string, ComponentType | undefined>>({});

function ensureComponent(component: ComponentType | undefined): ComponentType {
  if (!component) {
    return () => null;
  }
  return component;
}

export function usePageModeView(uid: string) {
  const context = useContext(PageModeViewContext);
  // TODO: Is there any case where we would want to
  // throw an error instead?
  return ensureComponent(context?.[uid]);
}
