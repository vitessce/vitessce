// Declarations for the parts of untyped dependencies that this package uses.

declare module 'higlass-register' {
  export default function register(
    plugin: { dataFetcher: unknown; config: unknown },
    options: { pluginType: string },
  ): void;
}

declare module 'higlass-zarr-datafetchers' {
  export const ZarrMultivecDataFetcher: {
    config: unknown;
    // Zarr store roots by URL, read by the data fetcher.
    urlToStoreRoot: Record<string, unknown>;
  };
}
