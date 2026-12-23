import { describe, it, expect } from 'vitest';
import { escapeHTML } from 'vega-tooltip';
import { renderTooltipContents } from './utils.js';

describe('renderTooltipContents', () => {
  it('escapes keys and values', () => {
    const html = renderTooltipContents({ 'Cell Set': '<img src=x onerror=alert(1)>', '<b>Size</b>': 982 }, escapeHTML);
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)>');
    expect(html).toContain('<td>982</td>');
  });
});
