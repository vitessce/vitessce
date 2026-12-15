import React from 'react';
import type { ReactNode } from 'react';
import { useId } from 'react-aria';
import { range } from 'lodash-es';
import { Matrix4 } from 'math.gl';
import { Grid, Slider, InputLabel, NativeSelect, Checkbox } from '@vitessce/styles';
import { viv } from '@vitessce/gl';
import {
  getBoundingCube,
  getMultiSelectionStats,
  DEFAULT_RASTER_DOMAIN_TYPE,
  canLoadResolution,
  getStatsForResolution,
} from '@vitessce/spatial-utils';
import {
  COLORMAP_OPTIONS,
  formatBytes,
} from '@vitessce/utils';
import { CHANNELS_SORT_ORDER_OPTIONS } from './channel-sort-utils.js';
import {
  useSelectionSliderStyles,
  useSelectStyles,
  useChannelSliderStyles,
} from './styles.js';
import type {
  ImageChannel, ImageLayer, LayerCallback, LayerLoader, LayerViewState,
} from './types.js';

type DomainType = NonNullable<ImageLayer['domainType']>;
type ChannelsSortOrder = 'original' | 'alphabetical';

const DOMAIN_OPTIONS: DomainType[] = ['Full', 'Min/Max'];

/** A change of the global selection (z, t etc.) of every channel. */
export type GlobalSelectionChange = {
  selection: Record<string, number>;
  event: { type: string };
};

type LayerOptionsProps = {
  colormap: ImageLayer['colormap'];
  opacity: number;
  handleColormapChange: (colormap: string | null) => void;
  handleOpacityChange: (opacity: number) => void;
  handleTransparentColorChange: (transparentColor: number[] | null) => void;
  globalControlLabels: string[];
  globalLabelValues: Record<string, number>;
  handleGlobalChannelsSelectionChange: (change: GlobalSelectionChange) => void;
  handleDomainChange: (domainType: DomainType) => void;
  channelsSortOrder: ChannelsSortOrder;
  handleChannelsSortOrderChange?: (channelsSortOrder: ChannelsSortOrder) => void;
  transparentColor: ImageLayer['transparentColor'];
  channels: ImageChannel[];
  domainType: ImageLayer['domainType'];
  disableChannelsIfRgbDetected?: boolean;
  shouldShowTransparentColor?: boolean;
  shouldShowDomain?: boolean;
  shouldShowColormap?: boolean;
  use3d: ImageLayer['use3d'];
  loader: LayerLoader;
  handleMultiPropertyChange: (properties: Partial<ImageLayer>) => void;
  resolution: ImageLayer['resolution'];
  disable3d?: boolean;
  setRasterLayerCallback: (callback: LayerCallback) => void;
  setAreAllChannelsLoading: (isLoading: boolean) => void;
  setViewState: (viewState: LayerViewState) => void;
  spatialHeight: number;
  spatialWidth: number;
  modelMatrix: ImageLayer['modelMatrix'];
};

/** The props of each option: its value, the id of its input, and a change callback. */
type OptionProps<V> = {
  value: V;
  inputId: string;
  handleChange: (value: V) => void;
};

/**
 * Wrapper for the dropdown that selects a colormap (None, viridis, magma, etc.).
 * @prop loader Loader object with metadata.
 * @prop handleMultiPropertyChange Function to propgate multiple layer changes at once.
 * This prevents updates from overridding each other.
 * @prop resolution Current 3D resolution.
 * @prop disable3d Whether or not to enable 3D selection
 * @prop setRasterLayerCallback Setter for callbacks that fire after raster/volume loads.
 * @prop setAreAllChannelsLoading Setter for whether or not a given channel is loading.
 * @prop setViewState Setter for the current view state.
 * @prop spatialHeight Height of the spatial component.
 * @prop spatialWidth Width of the spatial component.
 * @prop channels Channels object.
 * @prop use3d Whether or not 3D is enabled for this layer.
 */
function VolumeDropdown({
  loader: loaderWithMeta,
  handleMultiPropertyChange,
  resolution: currResolution,
  disable3d,
  setRasterLayerCallback,
  setAreAllChannelsLoading,
  setViewState,
  spatialHeight,
  spatialWidth,
  channels,
  use3d,
  modelMatrix,
}: Pick<
  LayerOptionsProps,
  'loader' | 'handleMultiPropertyChange' | 'resolution' | 'disable3d' | 'setRasterLayerCallback'
  | 'setAreAllChannelsLoading' | 'setViewState' | 'spatialHeight' | 'spatialWidth' | 'channels'
  | 'use3d' | 'modelMatrix'
>) {
  const { classes } = useSelectStyles();
  const selections = channels.map(i => i.selection);
  const { data: loader } = loaderWithMeta;
  const handleChange = async (val: number | '2D') => {
    // val is the resolution - null indicates 2D
    const shouldUse3D = typeof val === 'number';
    setAreAllChannelsLoading(true);
    setRasterLayerCallback(() => {
      setAreAllChannelsLoading(false);
      setRasterLayerCallback(null);
    });
    if (shouldUse3D) {
      const [xSlice, ySlice, zSlice] = getBoundingCube(loader);
      const propertiesChanged: Partial<ImageLayer> = {
        resolution: val,
        xSlice,
        ySlice,
        zSlice,
        use3d: shouldUse3D,
      };
      // Only make the fetch if needed i.e if the 3d was just being turned on.
      if (!use3d) {
        const { sliders } = await getMultiSelectionStats({
          loader,
          selections,
          use3d: shouldUse3D,
        });
        propertiesChanged.channels = channels.map((ch, i) => ({ ...ch, slider: sliders[i] }));
      }
      // Update all properties at once to avoid overriding calls.
      handleMultiPropertyChange(propertiesChanged);
      const defaultViewState = viv.getDefaultInitialViewState(loader,
        { height: spatialHeight, width: spatialWidth }, 1.5, true, new Matrix4(modelMatrix));
      setViewState({
        ...defaultViewState,
        rotationX: 0,
        rotationOrbit: 0,
      });
    } else {
      const { sliders } = await getMultiSelectionStats({
        loader, selections, use3d: shouldUse3D,
      });
      const newChannels = channels.map((ch, i) => ({ ...ch, slider: sliders[i] }));
      // Update all properties at once to avoid overriding calls.
      // The 2D option has no resolution.
      handleMultiPropertyChange({
        resolution: undefined,
        use3d: shouldUse3D,
        channels: newChannels,
      });
      const defaultViewState = viv.getDefaultInitialViewState(loader,
        { height: spatialHeight, width: spatialWidth }, 0.5, false, new Matrix4(modelMatrix));
      setViewState({
        ...defaultViewState,
        rotationX: null,
        rotationOrbit: null,
        orbitAxis: null,
      });
    }
  };
  const { labels, shape } = Array.isArray(loader) ? loader[0] : loader;
  const hasZStack = shape[labels.indexOf('z')] > 1;
  const resolutions = Array.isArray(loader) ? loader : [];
  return (
    <>
      <NativeSelect
        value={currResolution ?? '2D'}
        onChange={e => handleChange(
          e.target.value === '2D' ? e.target.value : Number(e.target.value),
        )
        }
        inputProps={{ 'aria-label': 'Resolution selector' }}
        classes={{ root: classes.selectRoot }}
      >
        <option key="2D" value="2D">
          2D Visualization
        </option>
        {resolutions
          .map((_, resolution) => {
            if (loader) {
              if (canLoadResolution(resolutions, resolution)) {
                const {
                  height,
                  width,
                  depthDownsampled,
                  totalBytes,
                } = getStatsForResolution(resolutions, resolution);
                return (
                  <option
                    key={`(${height}, ${width}, ${depthDownsampled})`}
                    value={resolution}
                    disabled={
                      disable3d
                      || !hasZStack
                    }
                  >
                    {`3D: ${resolution}x Downsampled, ~${formatBytes(
                      totalBytes,
                    )} per channel, (${height}, ${width}, ${depthDownsampled})`}
                  </option>
                );
              }
            }
            return null;
          })}
      </NativeSelect>
    </>
  );
}

/**
 * Wrapper for the dropdown that selects a colormap (None, viridis, magma, etc.).
 * @prop value Currently selected value for the colormap.
 * @prop inputId Css id.
 * @prop handleChange Callback for every change in colormap.
 */
function ColormapSelect({ value, inputId, handleChange }: OptionProps<string | null>) {
  const { classes } = useSelectStyles();
  return (
    <NativeSelect
      onChange={e => handleChange(e.target.value === '' ? null : e.target.value)}
      value={value ?? ''}
      inputProps={{ name: 'colormap', id: inputId, 'aria-label': 'Colormap selector' }}
      style={{ width: '100%' }}
      classes={{ root: classes.selectRoot }}
    >
      <option aria-label="None" value="">None</option>
      {COLORMAP_OPTIONS.map(name => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </NativeSelect>
  );
}

function TransparentColorCheckbox({
  value, inputId, handleChange,
}: Omit<OptionProps<ImageLayer['transparentColor']>, 'handleChange'> & {
  handleChange: (transparentColor: number[] | null) => void;
}) {
  return (
    <Checkbox
      style={{ float: 'left', padding: 0 }}
      color="default"
      onChange={() => {
        if (value) {
          handleChange(null);
        } else {
          handleChange([0, 0, 0]);
        }
      }}
      checked={Boolean(value)}
      id={inputId}
      slotProps={{ input: { 'aria-label': 'Enable or disable color transparency' } }}
    />
  );
}

/**
 * Wrapper for the slider that updates opacity.
 * @prop value Currently selected value between 0 and 1.
 * @prop handleChange Callback for every change in opacity.
 */
function OpacitySlider({ value, inputId, handleChange }: OptionProps<number>) {
  const { classes } = useChannelSliderStyles();

  return (
    <Slider
      slotProps={{ valueLabel: { className: classes.valueLabel } }}
      value={value}
      onChange={(e, v) => handleChange(v)}
      valueLabelDisplay="auto"
      aria-label="Layer opacity slider"
      id={inputId}
      min={0}
      max={1}
      step={0.01}
      orientation="horizontal"
    />
  );
}

/**
 * Wrapper for the dropdown that chooses the channel dropdown sort order.
 * @prop value Currently selected value ('original' or 'alphabetical').
 * @prop inputId Css id.
 * @prop handleChange Callback for every change in sort order.
 */
function ChannelsSortOrderSelect({
  value, inputId, handleChange,
}: OptionProps<ChannelsSortOrder>) {
  const { classes } = useSelectStyles();
  return (
    <NativeSelect
      onChange={e => handleChange(e.target.value === 'alphabetical' ? 'alphabetical' : 'original')}
      value={value || 'original'}
      id={inputId}
      inputProps={{ 'aria-label': 'Channel sort order selector' }}
      style={{ width: '100%' }}
      classes={{ root: classes.selectRoot }}
    >
      {CHANNELS_SORT_ORDER_OPTIONS.map(({ value: optValue, label }) => (
        <option key={optValue} value={optValue}>
          {label}
        </option>
      ))}
    </NativeSelect>
  );
}

/**
 * Wrapper for the dropdown that chooses the domain type.
 * @prop value Currently selected value (i.e 'Max/Min').
 * @prop inputId Css id.
 * @prop handleChange Callback for every change in domain.
 */
function SliderDomainSelector({ value, inputId, handleChange }: OptionProps<DomainType>) {
  const { classes } = useSelectStyles();
  return (
    <NativeSelect
      onChange={e => handleChange(e.target.value === 'Full' ? 'Full' : 'Min/Max')}
      value={value}
      id={inputId}
      inputProps={{ name: 'domain-selector', 'aria-label': 'Domain type selector' }}
      style={{ width: '100%' }}
      classes={{ root: classes.selectRoot }}
    >
      {DOMAIN_OPTIONS.map(name => (
        <option key={name} value={name}>
          {name}
        </option>
      ))}
    </NativeSelect>
  );
}

/**
 * Wrapper for the slider that chooses global selections (z, t etc.).
 * @prop field The dimension this selects for (z, t etc.).
 * @prop value Currently selected index (1, 4, etc.).
 * @prop handleChange Callback for every change in selection.
 * @prop possibleValues All available values for the field.
 */
function GlobalSelectionSlider({
  field,
  value,
  inputId,
  handleChange,
  possibleValues,
}: {
  field: string;
  value: number;
  inputId: string;
  handleChange: (change: GlobalSelectionChange) => void;
  possibleValues: number[];
}) {
  const { classes } = useSelectionSliderStyles();
  return (
    <Slider
      classes={{ root: classes.selectionSliderRoot, markActive: classes.markActive }}
      value={value}
      // See https://github.com/hms-dbmi/viv/issues/176 for why
      // we have the two handlers.
      onChange={
        (event, newValue) => {
          handleChange({ selection: { [field]: newValue }, event });
        }
      }
      onChangeCommitted={
        (event, newValue) => {
          handleChange({ selection: { [field]: newValue }, event });
        }
      }
      valueLabelDisplay="auto"
      aria-label={`${field} slider`}
      id={inputId}
      marks={possibleValues.map(val => ({ value: val }))}
      min={Number(possibleValues[0])}
      max={Number(possibleValues.slice(-1))}
      orientation="horizontal"
      step={null}
    />
  );
}

/**
 * Wrapper for each of the options to show its name and then its UI component.
 * @prop name Display name for option.
 * @prop opacity Current opacity value.
 * @prop inputId An id for css.
 * @prop children Components to be rendered next to the name (slider, dropdown etc.).
 */
function LayerOption({ name, inputId, children }: {
  name: string;
  inputId: string;
  children: ReactNode;
}) {
  return (
    <Grid
      container
      direction="row"
      sx={{
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Grid size={6}>
        <InputLabel htmlFor={inputId}>{name}:</InputLabel>
      </Grid>
      <Grid size={6}>
        {children}
      </Grid>
    </Grid>
  );
}

/**
 * Gloabl options for all channels (opacity, colormap, etc.).
 * @prop colormap What colormap is currently selected (None, viridis etc.).
 * @prop opacity Current opacity value.
 * @prop handleColormapChange Callback for when colormap changes.
 * @prop handleOpacityChange Callback for when opacity changes.
 * @prop globalControlLabels All available options for global control (z and t).
 * @prop handleGlobalChannelsSelectionChange Callback for global selection changes.
 * @prop handleDomainChange Callback for domain type changes (full or min/max).
 * @prop channels Current channel object for inferring the current global selection.
 * @prop dimensions Currently available dimensions (channel, z, t etc.).
 * @prop domainType One of Max/Min or Full (soon presets as well).
 * @prop disableChannelsIfRgbDetected Whether or not we need colormap controllers if RGB.
 * @prop channelsSortOrder Channel dropdown sort order ('original' or 'alphabetical').
 + @prop handleChannelsSortOrderChange Callback for sort order changes.
 */
function LayerOptions({
  colormap,
  opacity,
  handleColormapChange,
  handleOpacityChange,
  handleTransparentColorChange,
  globalControlLabels,
  globalLabelValues,
  handleGlobalChannelsSelectionChange,
  handleDomainChange,
  channelsSortOrder,
  handleChannelsSortOrderChange,
  transparentColor,
  channels,
  domainType,
  disableChannelsIfRgbDetected,
  shouldShowTransparentColor,
  shouldShowDomain,
  shouldShowColormap,
  use3d,
  loader,
  handleMultiPropertyChange,
  resolution,
  disable3d,
  setRasterLayerCallback,
  setAreAllChannelsLoading,
  setViewState,
  spatialHeight,
  spatialWidth,
  modelMatrix,
}: LayerOptionsProps) {
  const { labels, shape } = Array.isArray(loader.data) ? loader.data[0] : loader.data;
  const hasDimensionsAndChannels = labels.length > 0 && channels.length > 0;
  const hasZStack = shape[labels.indexOf('z')] > 1;
  // Only show volume button if we can actually view resolutions.
  const resolutions = Array.isArray(loader.data) ? loader.data : [];
  const hasViewableResolutions = resolutions.some((_, res) => canLoadResolution(resolutions, res));

  const globalSelectionSliderId = useId();
  const colormapSelectId = useId();
  const domainSelectorId = useId();
  const opacitySliderId = useId();
  const zeroTransparentId = useId();
  const channelsSortOrderId = useId();
  return (
    <Grid container sx={{ flexDirection: 'column', width: '100%' }}>
      {hasZStack
        && !disable3d
        && hasViewableResolutions
        && (
        <VolumeDropdown
          loader={loader}
          channels={channels}
          handleMultiPropertyChange={handleMultiPropertyChange}
          resolution={resolution}
          disable3d={disable3d}
          setRasterLayerCallback={setRasterLayerCallback}
          setAreAllChannelsLoading={setAreAllChannelsLoading}
          setViewState={setViewState}
          spatialHeight={spatialHeight}
          spatialWidth={spatialWidth}
          use3d={use3d}
          modelMatrix={modelMatrix}
        />
        )
      }
      {hasDimensionsAndChannels
        && !use3d
        && globalControlLabels.map(
          field => shape[labels.indexOf(field)] > 1 && (
          <LayerOption name={field} inputId={`${field}-${globalSelectionSliderId}`} key={field}>
            <GlobalSelectionSlider
              field={field}
              inputId={`${field}-${globalSelectionSliderId}`}
              value={globalLabelValues[field]}
              handleChange={handleGlobalChannelsSelectionChange}
              possibleValues={range(shape[labels.indexOf(field)])}
            />
          </LayerOption>
          ),
        )}
      {!disableChannelsIfRgbDetected ? (
        <>
          {shouldShowColormap && (
            <Grid>
              <LayerOption name="Colormap" inputId={colormapSelectId}>
                <ColormapSelect
                  value={colormap || ''}
                  inputId={colormapSelectId}
                  handleChange={handleColormapChange}
                />
              </LayerOption>
            </Grid>
          )}
          {hasDimensionsAndChannels && handleChannelsSortOrderChange && (
            <Grid>
              <LayerOption name="Channel Order" inputId={channelsSortOrderId}>
                <ChannelsSortOrderSelect
                  value={channelsSortOrder}
                  inputId={channelsSortOrderId}
                  handleChange={handleChannelsSortOrderChange}
                />
              </LayerOption>
            </Grid>
          )}
          {shouldShowDomain && (
            <Grid>
              <LayerOption name="Domain" inputId={domainSelectorId}>
                <SliderDomainSelector
                  value={domainType || DEFAULT_RASTER_DOMAIN_TYPE}
                  inputId={domainSelectorId}
                  handleChange={(value) => {
                    handleDomainChange(value);
                  }}
                />
              </LayerOption>
            </Grid>
          )}
        </>
      ) : null}
      {!use3d && (
        <Grid>
          <LayerOption name="Opacity" inputId={opacitySliderId}>
            <OpacitySlider
              value={opacity}
              handleChange={handleOpacityChange}
              inputId={opacitySliderId}
            />
          </LayerOption>
        </Grid>
      )}
      {shouldShowTransparentColor && !use3d && (
        <Grid>
          <LayerOption
            name="Zero Transparent"
            inputId={zeroTransparentId}
          >
            <TransparentColorCheckbox
              value={transparentColor}
              handleChange={handleTransparentColorChange}
              inputId={zeroTransparentId}
            />
          </LayerOption>
        </Grid>
      )}
    </Grid>
  );
}

export default LayerOptions;
