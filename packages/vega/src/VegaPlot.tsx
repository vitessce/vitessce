import React, { useEffect, useMemo, useRef } from 'react';
import { useVegaEmbed } from 'react-vega';
import { Handler } from 'vega-tooltip';
import * as vegaImport from 'vega';
import type {
  Item, SignalListenerHandler, Spec, View,
} from 'vega';
import type { EmbedOptions, VisualizationSpec } from 'vega-embed';
import { useTooltipStyles } from '@vitessce/tooltip';
import { getInterpolateFunction } from '@vitessce/legend';
import { DATASET_NAME, renderTooltipContents } from './utils.js';
import { VegaGlobalStyles } from './styles.js';

// Register additional colormaps using vega.scheme().
// Reference: https://vega.github.io/vega/docs/schemes/
vegaImport.scheme('jet', getInterpolateFunction('jet'));

function isVega(spec: VisualizationSpec): spec is Spec {
  return spec.$schema?.startsWith('https://vega.github.io/schema/vega/') ?? false;
}

type VegaEmbedPlotProps = {
  spec: VisualizationSpec;
  options: EmbedOptions;
  data: unknown[];
  signalListeners?: Record<string, SignalListenerHandler>;
  onNewView?: (view: View) => void;
};

/**
 * Embeds the spec, and keeps the embedded view's data and signal listeners up to date.
 * Only mounted once there is data, since the view is only created when the container
 * element exists and is re-created when the spec or options change.
 */
function VegaEmbedPlot(props: VegaEmbedPlotProps) {
  const {
    spec,
    options,
    data,
    signalListeners,
    onNewView,
  } = props;
  const ref = useRef<HTMLDivElement>(null);
  const view = useVegaEmbed({ ref, spec, options })?.view;

  useEffect(() => {
    if (view) {
      // The view is embedded before the data is inserted, so its autosize layout
      // was computed with empty axes. Call resize() so that the layout is
      // recomputed to account for the axis labels of the new data.
      view.data(DATASET_NAME, data).resize().runAsync();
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

export type VegaPlotProps<T = unknown> = {
  /** A vega or vega-lite spec, without the data. */
  spec: VisualizationSpec;
  /** The plot data as an array of objects. */
  data: T[] | null | undefined;
  /** Returns the tooltip rows for a hovered item. Optional. */
  getTooltipText?: (item: Item<T>) => Record<string, unknown>;
  /** Vega signal listeners. Optional. */
  signalListeners?: Record<string, SignalListenerHandler>;
  renderer?: EmbedOptions['renderer'];
  onNewView?: (view: View) => void;
};

/**
 * A wrapper around vega-embed (via react-vega).
 */
export function VegaPlot<T>(props: VegaPlotProps<T>) {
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
        formatTooltip: (
          tooltipText: Record<string, unknown>, sanitize: (value: unknown) => string,
        ) => `
          <div class="${tooltipClasses.tooltipContent}">
            ${renderTooltipContents(tooltipText, sanitize)}
          </div>
        `,
      };

      const handlerInstance = new Handler(tooltipConfig);
      // The handler function is bound to its Handler instance in the constructor.
      const originalCall = handlerInstance.call;
      handlerInstance.call = (handler, event, item, value) => {
        if (item && item.datum && value) {
          const tooltipText = getTooltipText(item);
          originalCall(handler, event, item, tooltipText);
        } else {
          originalCall(handler, event, item, value);
        }
      };
      return handlerInstance.call;
    }
    return false;
  }, [getTooltipText, tooltipClasses.tooltipContent]);

  const spec = useMemo((): VisualizationSpec => (isVega(partialSpec)
    ? {
      ...partialSpec,
      data: [
        { name: DATASET_NAME },
        ...(partialSpec.data ?? []),
      ],
    }
    : {
      ...partialSpec,
      data: { name: DATASET_NAME },
    }
  ), [partialSpec]);

  // Options for vega-embed. The scale factor applies to exported images.
  const options = useMemo((): EmbedOptions => ({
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
          key={JSON.stringify({
            width: 'width' in spec ? spec.width : undefined,
            height: 'height' in spec ? spec.height : undefined,
          })}
        />
      </>
    ) : null
  );
}
