/** The target resolution of an option of the "Volume Resolution" selector. */
export function getTargetResolution(optionValue: string): number | null {
  return optionValue === 'auto' ? null : parseInt(optionValue, 10);
}
