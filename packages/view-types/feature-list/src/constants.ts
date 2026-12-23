export const FEATURELIST_SORT_OPTIONS = [
  'alphabetical',
  'original',
] as const;

export type FeatureListSort = typeof FEATURELIST_SORT_OPTIONS[number];

/** Sort by feature index (the feature IDs) or by the feature labels. */
export type FeatureListSortKey = 'featureIndex' | 'featureLabels';

export const ALT_COLNAME = 'Alternate ID';
