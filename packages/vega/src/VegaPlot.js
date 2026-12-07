import React, { useEffect, useMemo, useRef } from 'react';
import { useVegaEmbed } from 'react-vega';
// eslint-disable-next-line import/no-unresolved
import { Handler } from 'vega-tooltip';
import * as vegaImport from 'vega';
import { useTooltipStyles } from '@vitessce/tooltip';
import { getInterpolateFunction } from '@vitessce/legend';
import { DATASET_NAME } from './utils.js';
import { VegaGlobalStyles } from './styles.js';

// Register additional colormaps using vega.scheme().
// Reference: https://vega.github.io/vega/docs/schemes/
vegaImport.scheme('jet', getInterpolateFunction('jet'));

function isVega(spec) {
  return spec.$schema?.startsWith('https://vega.github.io/schema/vega/') ?? false;
}

/**
 * Embeds the spec, and keeps the embedded view's data and signal listeners up to date.
 * Only mounted once there is data, since the view is only created when the container
 * element exists and is re-created when the spec or options change.
 */
function VegaEmbedPlot(props) {
  const {
    spec,
    options,
    data,
    signalListeners,
    onNewView,
  } = props;
  const ref = useRef(null);
  const view = useVegaEmbed({ ref, spec, options })?.view;

  useEffect(() => {
    if (view) {
      view.data(DATASET_NAME, data).runAsync();
    }
  }, [view, data]);

  useEffect(() => {
    if (!view || !signalListeners) {
      return undefined;
    }
    const listeners = Object.entries(signalListeners);
    listeners.forEach(([name, handler]) => view.addSignalListener(name, handler));
    return () => {
      listeners.forEach(([name, handler]) => view.removeSignalListener(name, handler));
    };
  }, [view, signalListeners]);

  useEffect(() => {
    if (view && typeof onNewView === 'function') {
      onNewView(view);
    }
  }, [view, onNewView]);

  return <div ref={ref} />;
}

function renderTooltipContents(tooltipText) {
  const tableRows = Object.entries(tooltipText)
    .map(([key, value]) => (
      `<tr key=${key}>
        <th>${key}</th>
        <td>${value}</td>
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

/**
 * A wrapper around vega-embed (via react-vega).
 * @param {object} props
 * @param {object} spec A vega or vega-lite spec.
 * @param {object[]} data The plot data as an array of objects.
 * @param {object} signalListeners Vega signal listeners. Optional.
 */
export function VegaPlot(props) {
  const {
    spec: partialSpec,
    data,
    getTooltipText,
    signalListeners,
    renderer = 'svg',
    onNewView,
  } = props;

  // eslint-disable-next-line no-unused-vars
  const { classes: tooltipClasses } = useTooltipStyles();

  const tooltipHandler = useMemo(() => {
    if (typeof getTooltipText === 'function') {
      const tooltipConfig = {
        theme: 'custom',
        offsetX: 10,
        offsetY: 10,
        // Use table element to match packages/tooltip/TooltipContent implementation.
        formatTooltip: tooltipText => `
          <div class="${tooltipClasses.tooltipContent}">
            ${renderTooltipContents(tooltipText)}
          </div>
        `,
      };

      const handlerInstance = new Handler(tooltipConfig);
      const originalCall = handlerInstance.call;
      handlerInstance.call = (handler, event, item, value) => {
        if (item && item.datum && value) {
          const tooltipText = getTooltipText(item);
          originalCall.call(this, handler, event, item, tooltipText);
        } else {
          originalCall.call(this, handler, event, item, value);
        }
      };
      return handlerInstance.call;
    }
    return false;
  }, [getTooltipText, tooltipClasses.tooltipContent]);

  const spec = useMemo(() => ({
    ...partialSpec,
    data: (isVega(partialSpec)
      ? [
        { name: DATASET_NAME },
        ...partialSpec.data,
      ]
      : { name: DATASET_NAME }
    ),
  }), [partialSpec]);

  // Options for vega-embed. The scale factor applies to exported images.
  const options = useMemo(() => ({
    renderer,
    tooltip: tooltipHandler,
    scaleFactor: 3,
  }), [renderer, tooltipHandler]);

  return (
    spec && data && data.length > 0 ? (
      <>
        <VegaGlobalStyles />
        <VegaEmbedPlot
          spec={spec}
          options={options}
          data={data}
          signalListeners={signalListeners}
          onNewView={onNewView}
          // We need to force a re-render when the spec
          // is the same except for changed width/height
          // (to support responsive plots).
          key={JSON.stringify({ width: spec.width, height: spec.height })}
        />
      </>
    ) : null
  );
}
