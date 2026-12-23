import { createParser } from 'nuqs';

/**
 * Parse the value of the `feature` URL param,
 * formatted like `nodeType:label` (e.g., `gene:UMOD` or `pathway:Cell Cycle R-HSA-1640170`).
 */
export function parseBiomarkerParam(value: string): { label: string; nodeType: string; } | null {
  // Split at the first colon, since the label may contain colons.
  const separatorIndex = value.indexOf(':');
  if (separatorIndex <= 0 || separatorIndex === value.length - 1) {
    return null;
  }
  return {
    nodeType: value.slice(0, separatorIndex),
    label: value.slice(separatorIndex + 1),
  };
}

/**
 * Serialize a biomarker selection to the `feature` URL param format.
 */
export function serializeBiomarkerParam(value: { label: string; nodeType: string; }): string {
  return `${value.nodeType}:${value.label}`;
}

export const parseAsBiomarker = createParser({
  parse: parseBiomarkerParam,
  serialize: serializeBiomarkerParam,
  eq: (a, b) => a.label === b.label && a.nodeType === b.nodeType,
});
