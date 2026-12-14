// The parts of a PluginFileType (from @vitessce/plugins) used here.
type FileTypeEntry<DataSourceClass, DataLoaderClass> = {
  name: string;
  dataType: string;
  getSourceAndLoader(): [DataSourceClass, DataLoaderClass];
};

/**
 * Get the data source and data loader class.
 * @param type The fileType name.
 * @param fileTypes The array of file types.
 * @returns [dataSourceClass, dataLoaderClass].
 */
export function getSourceAndLoaderFromFileType<DataSourceClass, DataLoaderClass>(
  type: string,
  fileTypes: FileTypeEntry<DataSourceClass, DataLoaderClass>[],
): [DataSourceClass, DataLoaderClass] | [null, null] {
  if (Array.isArray(fileTypes)) {
    const matchingFileType = fileTypes.find(ft => ft.name === type);
    if (matchingFileType) {
      return matchingFileType.getSourceAndLoader();
    }
  }
  // Fallback to JSON.
  // TODO(monorepo)
  // return [JsonSource, JsonLoader];
  return [null, null];
}

export function getDataTypeFromFileType(
  type: string,
  fileTypes: FileTypeEntry<unknown, unknown>[],
): string | null {
  if (Array.isArray(fileTypes)) {
    const matchingFileType = fileTypes.find(ft => ft.name === type);
    if (matchingFileType) {
      return matchingFileType.dataType;
    }
  }
  return null;
}
