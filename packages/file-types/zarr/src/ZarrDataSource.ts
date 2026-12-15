import { log } from '@vitessce/globals';
import { zarrOpenRoot, applyStoreExtensions } from '@vitessce/zarr-utils';
import { open as zarrOpen, root as zarrRoot, Array as ZarrArray } from 'zarrita';
import { ZarrNodeNotFoundError } from '@vitessce/error';

import type {
  Location as ZarrLocation, AsyncReadable, DataType, Group as ZarrGroup,
} from 'zarrita';
import type { DataSourceParams, QueryClientLike } from '@vitessce/types';

/** A zarr array opened from a data source. */
export type ZarrSourceArray = ZarrArray<DataType, AsyncReadable>;

/** A zarr array or group opened from a data source. */
export type ZarrSourceNode = ZarrSourceArray | ZarrGroup<AsyncReadable>;

/**
 * A loader ancestor class containing a default constructor
 * and a stub for the required load() method.
 */
export default class ZarrDataSource {
  nodeCache: Map<string, Promise<ZarrSourceNode>>;

  storeRoot: ZarrLocation<AsyncReadable>;

  queryClient: QueryClientLike | undefined;

  /**
   * @param params The parameters object.
   */
  constructor({
    url, requestInit, refSpecUrl, store, fileType, queryClient,
  }: DataSourceParams) {
    log.info('Using a Zarr-based data source. 403 and 404 HTTP responses for Zarr metadata files (.zattrs, .zarray, .zgroup, zarr.json) are to be expected and do not necessarily indicate errors.');
    this.queryClient = queryClient;
    if (store) {
      const extendedStore = applyStoreExtensions(store, url ?? '', queryClient);
      this.storeRoot = zarrRoot(extendedStore);
    } else if (url) {
      // The queryClient backs the store-level chunk cache, so that concurrent
      // reads of the same chunk share one request. See CachedStore in zarr-utils.
      this.storeRoot = zarrOpenRoot(url, fileType, { requestInit, refSpecUrl, queryClient });
    } else {
      throw new Error('Either a store or a URL must be provided to the ZarrDataSource constructor.');
    }
    // Zarr nodes opened relative to the store root, memoized per path so that a
    // node's metadata documents (.zattrs/.zarray/.zgroup or zarr.json) are read
    // once per data source, however many methods touch the node.
    this.nodeCache = new Map();
  }

  /**
   * Open the zarr node (array or group) at a path relative to the store root,
   * memoized per path. A rejected open is dropped again, so a later call
   * retries instead of re-awaiting a dead promise.
   * @param path The node path relative to the store root.
   * @returns The zarrita Array or Group.
   */
  openNode(path: string): Promise<ZarrSourceNode> {
    // Callers pass paths both with and without a leading slash; resolve()
    // treats them the same, so the cache key must too.
    const key = path.startsWith('/') ? path : `/${path}`;
    const cached = this.nodeCache.get(key);
    if (cached) {
      return cached;
    }
    const promise = zarrOpen(this.storeRoot.resolve(path)).catch((err) => {
      this.nodeCache.delete(key);
      throw err;
    });
    this.nodeCache.set(key, promise);
    return promise;
  }

  /**
   * Open the zarr array at a path relative to the store root, through the same
   * per-path cache as openNode.
   * @param path The array path relative to the store root.
   * @returns The zarrita Array.
   * @throws When the node exists but is a group.
   */
  async openArray(path: string): Promise<ZarrSourceArray> {
    const node = await this.openNode(path);
    if (!(node instanceof ZarrArray)) {
      throw new Error(`Expected a zarr array at ${path}, but found a group.`);
    }
    return node;
  }

  getStoreRoot(path: string): ZarrLocation<AsyncReadable> {
    return this.storeRoot.resolve(path);
  }

  /**
   * Method for accessing JSON attributes, relative to the store root.
   * @param key A path to the item.
   * @param storeRootParam An optional location,
   * which if provided will override the default store root.
   * @returns This async function returns a promise
   * that resolves to the parsed JSON if successful.
   * @throws This may throw an error.
   */
  async getJson(
    key: string, storeRootParam: ZarrLocation<AsyncReadable> | null = null,
  ): Promise<Record<string, unknown>> {
    let dirKey = key;
    // TODO: update calls to not include these file names in the first place.
    if (key.endsWith('.zattrs') || key.endsWith('.zarray') || key.endsWith('.zgroup')) {
      dirKey = key.substring(0, key.length - 8);
    }
    try {
      const arrOrGroup = await (storeRootParam
        // A custom location cannot go through the per-path cache.
        ? zarrOpen(storeRootParam.resolve(dirKey))
        : this.openNode(dirKey));
      return arrOrGroup.attrs;
    } catch (e) {
      if (e instanceof Error && e.name === 'NodeNotFoundError') {
        // Throw our own error with a more specific message.
        throw new ZarrNodeNotFoundError(dirKey);
      }
      // Re-throw the error if it is not a NodeNotFoundError.
      throw e;
    }
  }
}
