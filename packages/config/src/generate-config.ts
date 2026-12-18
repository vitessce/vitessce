import { FileType } from '@vitessce/constants-internal';
import {
  withConsolidatedMetadata, extendStore, FetchStore, open as zarrOpen,
} from 'zarrita';
import type { AsyncReadable } from 'zarrita';
// eslint-disable-next-line import/no-unresolved
import ZipFileStore from '@zarrita/storage/zip';
import { transformEntriesForZipFileStore, relaxedFetch } from '@vitessce/zarr-utils';
import { VitessceConfig } from './VitessceConfig.js';
// Classes for different types of objects
import { AnnDataAutoConfig } from './generate-config-anndata.js';
import { SpatialDataAutoConfig } from './generate-config-spatialdata.js';
import { OmeAutoConfig } from './generate-config-ome.js';
import type { AbstractAutoConfig, ParsedStore, ZmetadataEntry } from './generate-config-helpers.js';

type ParsedUrl = { url: string; fileType: string; store?: AsyncReadable | null };

// TODO: make this a function parameter?
const FILE_TYPE_DELIM = '$';

const fileTypeToExtensions = {
  [FileType.IMAGE_OME_TIFF]: ['.ome.tif', '.ome.tiff', '.ome.tf2', '.ome.tf8'],
  [FileType.IMAGE_OME_ZARR]: ['.ome.zarr'],
  [FileType.IMAGE_OME_ZARR_ZIP]: ['.ome.zarr.zip'],
  [FileType.ANNDATA_ZARR]: ['.ad.zarr', '.h5ad.zarr', '.adata.zarr', '.anndata.zarr'],
  [FileType.ANNDATA_ZARR_ZIP]: ['.ad.zarr.zip', '.h5ad.zarr.zip', '.adata.zarr.zip', '.anndata.zarr.zip'],
  // TODO: how to handle h5ad-based AnnData (since needs reference JSON file).
  // Perhaps just assume one H5AD+one JSON (or .ref.json) file correspond to each other?
  [FileType.SPATIALDATA_ZARR]: ['.sd.zarr', '.sdata.zarr', '.spatialdata.zarr'],
  [FileType.SPATIALDATA_ZARR_ZIP]: ['.sd.zarr.zip', '.sdata.zarr.zip', '.spatialdata.zarr.zip'],
  [FileType.GENOMIC_PROFILES_ZARR]: ['.multivec.zarr'],
  [FileType.GENOMIC_PROFILES_ZARR_ZIP]: ['.multivec.zarr.zip'],
};

const fileTypeToClass: Record<string, new (parsedStore: ParsedStore) => AbstractAutoConfig> = {
  // OME-TIFF
  [FileType.IMAGE_OME_TIFF]: OmeAutoConfig,
  [FileType.OBS_SEGMENTATIONS_OME_TIFF]: OmeAutoConfig,
  // OME-Zarr
  [FileType.IMAGE_OME_ZARR]: OmeAutoConfig,
  [FileType.IMAGE_OME_ZARR_ZIP]: OmeAutoConfig,
  [FileType.OBS_SEGMENTATIONS_OME_ZARR]: OmeAutoConfig,
  [FileType.OBS_SEGMENTATIONS_OME_ZARR_ZIP]: OmeAutoConfig,
  // AnnData
  [FileType.ANNDATA_ZARR]: AnnDataAutoConfig,
  [FileType.ANNDATA_ZARR_ZIP]: AnnDataAutoConfig,
  // SpatialData
  [FileType.SPATIALDATA_ZARR]: SpatialDataAutoConfig,
  [FileType.SPATIALDATA_ZARR_ZIP]: SpatialDataAutoConfig,
};

// This list contains file types that can be mapped to a regular Zarr store
// (e.g., FetchStore or ZipStore).
const ZARR_FILETYPES: string[] = [
  FileType.ANNDATA_ZARR,
  FileType.ANNDATA_ZARR_ZIP,
  FileType.SPATIALDATA_ZARR,
  FileType.SPATIALDATA_ZARR_ZIP,
  FileType.IMAGE_OME_ZARR,
  FileType.IMAGE_OME_ZARR_ZIP,
  FileType.OBS_SEGMENTATIONS_OME_ZARR,
  FileType.OBS_SEGMENTATIONS_OME_ZARR_ZIP,
  FileType.GENOMIC_PROFILES_ZARR,
  FileType.GENOMIC_PROFILES_ZARR_ZIP,
];

function urlToFileType(url: string): string {
  // TODO: for plain .zarr, we could open the root .attrs and try to guess a fileType
  // (we can probably infer at least whether OME-Zarr vs. AnnData vs. SpatialData).

  const match = Object.entries(fileTypeToExtensions).find(
    ([, extensions]) => extensions.some(ext => url.endsWith(ext)),
  );
  if (match) {
    return match[0];
  }
  throw new Error('The file extension contained in the URL did not map to a supported fileType.');
}

function getStore(parsedUrl: ParsedUrl): AsyncReadable | null {
  const { fileType, url } = parsedUrl;
  if (!ZARR_FILETYPES.includes(fileType)) {
    return null;
  }
  // TODO: delegate this logic to zarr-utils/src/normalize.ts
  // so that we also apply all expected zarr store extensions.
  return fileType.endsWith('.zip')
    ? ZipFileStore.fromUrl(url, {
      transformEntries: transformEntriesForZipFileStore,
    })
    // relaxedFetch maps 403 to 404, since buckets that deny s3:ListBucket
    // return AccessDenied for keys that do not exist.
    : new FetchStore(url, { fetch: relaxedFetch });
}

/**
 * Ensure that each object { url, fileType, [store] }
 * contains a `store`.
 */
function ensureStores(parsedUrls: ParsedUrl[]): ParsedUrl[] {
  return parsedUrls.map((parsedUrl) => {
    if (parsedUrl.store) {
      return parsedUrl;
    }
    const store = getStore(parsedUrl);
    return {
      ...parsedUrl,
      store,
    };
  });
}

/**
 *
 * @returns The URLs with file types.
 */
export function parseUrls(arr: string[]): { url: string; fileType: string; }[] {
  return arr.map((urlWithHash) => {
    const parts = urlWithHash.split(FILE_TYPE_DELIM);
    if (parts.length === 1) {
      const [url] = parts;
      return {
        url,
        fileType: urlToFileType(url),
      };
    } if (parts.length === 2) {
      const [url, fileType] = parts;
      return {
        url,
        fileType,
      };
    }
    throw new Error(`Only expected zero or one ${FILE_TYPE_DELIM} character per URL, but received more.`);
  });
}

/**
 *
 * @param s A single string, like this
 * `http://example.com/my_zarr.zarr#anndata.zarr;
 * http://example.com/my_tiff.ome.tif`
 * @returns The URLs with file types.
 */
export function parseUrlsFromString(s: string): { url: string; fileType: string; }[] {
  const urlsWithHashes = s.split(';');
  return parseUrls(urlsWithHashes);
}

export async function parsedUrlToZmetadata(
  parsedUrl: Pick<ParsedUrl, 'store'>,
): Promise<ZmetadataEntry[] | null> {
  const { store: initialStore } = parsedUrl;

  if (!initialStore) {
    return null;
  }

  let promises: Promise<ZmetadataEntry | null>[] = [];

  try {
    let store;
    try {
      store = await extendStore(
        initialStore,
        s => withConsolidatedMetadata(s),
      );
    } catch {
      // Try again with `zmetadata` rather than `.zmetadata`.
      // Reference: https://github.com/zarr-developers/zarr-python/issues/1121
      store = await extendStore(
        initialStore,
        s => withConsolidatedMetadata(s, { metadataKey: 'zmetadata' }),
      );
    }
    // Is consolidated.
    const contents = store.contents();
    // Open all entries to get their attributes.
    const consolidatedRoot = await zarrOpen(store, { kind: 'group' });
    promises = contents.map(async (value) => {
      let item: { attrs: Record<string, unknown> };
      try {
        // Note: if `kind` is not provided,
        // then zarrita must make extra network requests.
        // TODO: open issue in Zarrita to avoid network requests for
        // arrays that lack .zattrs (e.g., OME-NGFF multiscale arrays)
        // (as determined from omission in consolidated metadata).
        item = await zarrOpen(
          consolidatedRoot.resolve(value.path),
          { kind: value.kind },
        );
      } catch {
        // Opening can fail if the dtype is unsupported,
        // since zarrita assumes string dtypes
        // but Scanpy rank_genes_groups can result in recarrays
        // that have an array of dtypes.
        item = {
          attrs: {},
        };
      }
      return {
        ...value,
        attrs: item.attrs,
      };
    });
  } catch {
    const store = initialStore;
    // Is not consolidated.
    const keysToTry = [
      // Note: OME-NGFF metadata is stored in the root attrs.
      '/',
      // AnnData keys
      '/X',
      '/layers',
      '/obs',
      '/var',
      '/obsm',
      '/obsm/spatial',
      '/obsm/X_spatial',
      '/obsm/pca',
      '/obsm/X_pca',
      '/obsm/tsne',
      '/obsm/X_tsne',
      '/obsm/umap',
      '/obsm/X_umap',
      // TODO: second round of getting metadata for
      // columns listed in /obs and /var .attrs['column-order'] ?

      // SpatialData keys
      // Note: For spatialData, we assume the store is always consolidated.
      // TODO: throw error if spatialdata + not consolidated?
    ];
    const storeRoot = await zarrOpen(store, { kind: 'group' });
    promises = keysToTry.map(async (k) => {
      try {
        const item = await zarrOpen(storeRoot.resolve(k));
        return {
          path: k,
          kind: item.kind,
          attrs: item.attrs,
        };
      } catch {
        return null;
      }
    });
  }

  return (await Promise.all(promises))
    .filter(entry => entry !== null);
}

/**
 *
 * @return The layoutOptions.
 */
export function parsedUrlsToLayoutOptions(parsedUrls: ParsedUrl[]) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const parsedStores = ensureStores(parsedUrls);

  // TODO: implement
}

export async function generateConfig(parsedUrls: ParsedUrl[], layoutOption: string | null = null) {
  // Map each URL to a Zarr store.
  const parsedStores = ensureStores(parsedUrls);

  // Obtain Zarr consolidated_metadata for each store.
  const zmetadataStores = await Promise.all(
    parsedStores.map(async parsedStore => ({
      ...parsedStore,
      zmetadata: await parsedUrlToZmetadata(parsedStore),
    })),
  );

  // Create configuration instance.
  const vc = new VitessceConfig({
    schemaVersion: '1.0.17',
    name: 'Automatically-generated configuration.',
    // TODO: write a description based on what is known
    // (fileType(s) and maybe layoutOption).
    description: 'Populate with a description of this visualization.',
  });

  // Create datasets.
  // TODO: cases in which more than one dataset should be created?
  const dataset = vc.addDataset('Main dataset');

  zmetadataStores.forEach((parsedStore) => {
    const { fileType } = parsedStore;
    const AutoConfigClass = fileTypeToClass[fileType];
    if (!AutoConfigClass) {
      throw new Error(`Configs cannot be generated for the file type ${fileType}.`);
    }
    const autoConfig = new AutoConfigClass(parsedStore);

    autoConfig.addFiles(vc, dataset);
    // TODO: add all files, then add all views (in two separate loops)?
    autoConfig.addViews(vc, dataset, layoutOption);
  });

  const stores = Object.fromEntries(
    // Here, we use `parsedUrls` rather than `parsedStores`
    // so that we do not provide more stores than intended
    // (i.e., we do not provide stores which were solely created
    // to obtain zmetadata).
    parsedUrls
      .filter(d => d.store)
      .map(d => ([d.url, d.store])),
  );

  // Return both the config and the `stores` url-to-store dict.
  return {
    config: vc,
    stores,
  };
}
