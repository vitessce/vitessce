/**
 * Vega-Lite themes that can be passed to the `config` property
 * of the vega-lite spec.
 */
export const VEGA_THEMES = {
  dark: {
    // The vega-themes dark theme.
    // Reference: https://github.com/vega/vega-themes/blob/master/src/theme-dark.ts
    background: null,
    title: { color: '#fff' },
    style: {
      'guide-label': {
        fill: '#fff',
      },
      'guide-title': {
        fill: '#fff',
      },
    },
    axis: {
      domainColor: '#fff',
      gridColor: '#888',
      tickColor: '#fff',
    },
  },
  light: {
    // The default vega theme.
    background: null,
  },
  light2: {
    // The default vega theme.
    background: null,
  },
};

export const DATASET_NAME = 'table';

/**
 * @param tooltipText Map of tooltip row labels to values.
 * @param sanitize Escapes a value for use in HTML
 * (vega-tooltip's `sanitize` option). Keys and values can come from data,
 * such as cell set names.
 * @returns HTML string.
 */
export function renderTooltipContents(
  tooltipText: Record<string, unknown>,
  sanitize: (value: unknown) => string,
): string {
  const tableRows = Object.entries(tooltipText)
    .map(([key, value]) => (
      `<tr>
        <th>${sanitize(key)}</th>
        <td>${sanitize(value)}</td>
      </tr>`
    ))
    .join('');

  return (
    `<table>
      <tbody>
        ${tableRows}
      </tbody>
    </table>`
  );
}
