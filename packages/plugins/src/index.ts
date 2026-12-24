import type { ComponentType } from 'react';
import { z } from 'zod';


export class PluginViewType {
  name: string;

  component: ComponentType;

  coordinationTypes: readonly string[];

  constructor(name: string, component: ComponentType, coordinationTypes: readonly string[]) {
    this.name = name;
    this.component = component;
    this.coordinationTypes = coordinationTypes;
  }
}

/** A loaded file, with the shape of the LoaderResult class of @vitessce/abstract. */
export interface DataLoaderResult<T = unknown> {
  data: T;
  url?: string | { url: string; name: string }[] | null;
  coordinationValues?: Record<string, unknown> | null;
  requestInit?: RequestInit | null;
}

export interface DataLoader {
  load: () => Promise<DataLoaderResult | null | undefined>;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface DataSource {

}

// Each loader class takes its own data source class, and the constructor parameter
// types of a registry of such pairs cannot be expressed, so these types accept
// a class with any constructor parameters. Loaders are constructed with
// (dataSource, LoaderParams), and data sources with (DataSourceParams).
export type DataLoaderClass = new (...args: never[]) => DataLoader;

export type DataSourceClass = new (...args: never[]) => DataSource;

export class PluginFileType<
  T1 extends DataLoaderClass = DataLoaderClass,
  T2 extends DataSourceClass = DataSourceClass,
  T3 extends z.ZodTypeAny = z.ZodTypeAny,
> {
  name: string;

  dataType: string;

  dataLoaderClass: T1;

  dataSourceClass: T2;

  optionsSchema: T3;

  constructor(
    name: string, dataType: string, dataLoaderClass: T1, dataSourceClass: T2, optionsSchema: T3,
  ) {
    this.name = name;
    this.dataType = dataType;
    this.dataLoaderClass = dataLoaderClass;
    this.dataSourceClass = dataSourceClass;
    this.optionsSchema = optionsSchema;
  }

  getSourceAndLoader(): [T2, T1] {
    return [this.dataSourceClass, this.dataLoaderClass];
  }
}

/**
 * A file definition, as in a view config's datasets[].files[].
 * This is a structural copy of latestFileDefSchema, which cannot be imported
 * since @vitessce/schemas depends on this package.
 */
export type FileDef = {
  name?: string;
  fileType: string;
  url?: string;
  options?: unknown;
  requestInit?: {
    method?: string;
    headers?: Record<string, unknown>;
    body?: string;
    mode?: RequestMode;
    credentials?: RequestCredentials;
    cache?: RequestCache;
    redirect?: RequestRedirect;
    referrer?: string;
    integrity?: string;
  };
  coordinationValues?: Record<string, unknown>;
};

type ExpandFunction = (fileDef: FileDef) => FileDef[];

export class PluginJointFileType<T1 extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string;

  expandFunction: ExpandFunction;

  optionsSchema: T1;

  constructor(name: string, expandFunction: ExpandFunction, optionsSchema: T1) {
    this.name = name;
    this.expandFunction = expandFunction;
    this.optionsSchema = optionsSchema;
  }
}

export class PluginCoordinationType<T1 extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string;

  defaultValue: z.infer<T1>;

  valueSchema: T1;

  constructor(name: string, defaultValue: z.infer<T1>, valueSchema: T1) {
    this.name = name;
    this.defaultValue = defaultValue;
    this.valueSchema = valueSchema;
  }
}

// Each function type has its own signature, so this accepts any async function.
type AsyncFunction = (...args: never[]) => Promise<unknown>;
// TODO: the valid function types should come from @vitessce/constants-internal.
type AsyncFunctionType = string;


export class PluginAsyncFunction {
  functionType: AsyncFunctionType;

  asyncFunction: AsyncFunction;

  constructor(functionType: AsyncFunctionType, asyncFunction: AsyncFunction) {
    this.functionType = functionType;
    this.asyncFunction = asyncFunction;
  }
}

/**
 * Associates a Vitessce view-type name with a React component that will be
 * rendered inside the help panel when the user clicks the help button on a
 * view whose type matches viewType.
 *
 * @example
 * const pluginHelpViewTypes = [
 *   new PluginHelpViewType('spatialBeta', MyHelpComponent),
 * ];
 */
export class PluginHelpViewType {
  viewType: string;

  component: ComponentType;

  constructor(viewType: string, component: ComponentType) {
    this.viewType = viewType;
    this.component = component;
  }
}
