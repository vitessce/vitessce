/** The binary data object of a layer, with its number of observations. */
export type LayerData = { length: number };

/**
 * Whether to render at device pixels. For large datasets or ray casting,
 * the visual quality takes only a small hit in exchange for much better
 * performance by setting this to false:
 * https://deck.gl/docs/api-reference/core/deck#usedevicepixels
 * @param use3d Whether the view renders in 3D.
 * @param obsSegmentationsData The data of the segmentations layer, if any.
 * @param obsLocationsData The data of the locations layer, if any.
 */
export function getUseDevicePixels(
  use3d: boolean,
  obsSegmentationsData: LayerData | null | undefined,
  obsLocationsData: LayerData | null | undefined,
): boolean {
  return !use3d && (
    (obsSegmentationsData?.length ?? Infinity) < 100000
    || (obsLocationsData?.length ?? Infinity) < 100000
  );
}
