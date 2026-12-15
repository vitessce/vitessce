import { cleanFeatureId } from '@vitessce/utils';

/** The rows of a tooltip: a label and a value per entry. */
export type TooltipInfo = Record<string, string | number | boolean | null | undefined>;

/**
 * Use the featureLabelsMap to transform the values in the info object.
 * For example, there are cases where the info object looks like
 * { "Marker Gene ID": "ENSG00000123456.1" }
 * And we want to transform the values into Gene Symbols instead of Ensembl IDs.
 */
export function transformInfoValues(
  info: TooltipInfo, featureType: string, featureLabelsMap: Map<string, string>,
): TooltipInfo {
  if (info) {
    const newInfo = Object.fromEntries(
      Object.entries(info).map(([key, value]) => {
        if (typeof value === 'string' && key.toLowerCase().includes(featureType.toLowerCase())) {
          const newValue = (
            featureLabelsMap?.get(value)
                        || featureLabelsMap?.get(cleanFeatureId(value))
                        || value
          );
          return [key, newValue];
        }
        return [key, value];
      }),
    );
    return newInfo;
  }
  return info;
}
