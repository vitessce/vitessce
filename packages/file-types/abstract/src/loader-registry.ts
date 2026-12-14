/**
 * Get the data source and data loader class.
 * @param type The fileType name.
 * @param fileTypes The array of file types.
 * @returns [dataSourceClass, dataLoaderClass].
 */
export function getSourceAndLoaderFromFileType(type: string, fileTypes: PluginFileType[]): unknown[] {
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

export function getDataTypeFromFileType(type, fileTypes) {
  if (Array.isArray(fileTypes)) {
    const matchingFileType = fileTypes.find(ft => ft.name === type);
    if (matchingFileType) {
      return matchingFileType.dataType;
    }
  }
  return null;
}
