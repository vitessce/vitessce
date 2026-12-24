import React, { useState, useRef, useEffect } from 'react';
import type {
  ComponentType, HTMLAttributes, ReactNode, SyntheticEvent,
} from 'react';
import { useId } from 'react-aria';
import { viv } from '@vitessce/gl';
import {
  GLOBAL_LABELS,
  getSourceFromLoader,
  getMultiSelectionStats,
  DOMAINS,
  canLoadResolution,
} from '@vitessce/spatial-utils';

import {
  Grid, Button, Slider, Tabs, Tab, InputLabel,
  Accordion, AccordionDetails, AccordionSummary,
  Box,
  Add as AddIcon,
  ExpandMore as ExpandMoreIcon,
  Visibility as VisibilityIcon,
  VisibilityOff as VisibilityOffIcon,
} from '@vitessce/styles';

import LayerOptions from './LayerOptions.js';
import type { GlobalSelectionChange } from './LayerOptions.js';
import VolumeOptions from './VolumeOptions.js';
import {
  useControllerSectionStyles,
  useInputLabelStyles,
  useAccordionStyles,
  useOverflowEllipsisGridStyles,
} from './styles.js';
import type {
  ChannelControllerProps, ChannelPropertyChange, ImageChannel, ImageLayer,
  LayerCallback, LayerLoader, LayerViewState,
} from './types.js';

function TabPanel(props: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  value: number;
  index: number;
}) {
  const {
    children, value, index, ...other
  } = props;

  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && children}
    </div>
  );
}

// Set the domain of the sliders based on either a full range or min/max.
async function getDomainsAndSliders(
  loader: LayerLoader,
  selections: ImageChannel['selection'][],
  domainType: ImageLayer['domainType'],
  use3d: boolean | undefined,
) {
  const stats = await getMultiSelectionStats({
    loader: loader.data,
    selections,
    use3d: Boolean(use3d),
  });
  const { sliders } = stats;
  // Min/Max is the default domain type.
  let { domains } = stats;
  if (domainType === 'Full') {
    const source = getSourceFromLoader(loader);
    domains = selections.map(() => DOMAINS[source.dtype]);
  }
  return { domains, sliders };
}

const buttonStyles = {
  borderStyle: 'dashed',
  marginTop: '10px',
  fontWeight: 400,
};

/**
 * Controller for the various imaging options (color, opactiy, sliders etc.)
 * @prop imageData Image config object, one of the `images` in the raster schema.
 * @prop layerId Randomly generated id for the image layer that this controller handles.
 * @prop handleLayerRemove Callback for handling the removal of a layer.
 * @prop loader Loader object for the current imaging layer.
 * @prop handleLayerChange Callback for handling the changing of layer properties.
 */
type ChannelsSortOrder = 'original' | 'alphabetical';

type LayerControllerProps = {
  layer: ImageLayer;
  name: string;
  loader: LayerLoader;
  theme: string;
  handleLayerRemove: () => void;
  handleLayerChange: (layer: ImageLayer) => void;
  shouldShowTransparentColor: boolean;
  shouldShowDomain: boolean;
  shouldShowColormap: boolean;
  maxChannels?: number;
  ChannelController: ComponentType<ChannelControllerProps>;
  setViewState: (viewState: LayerViewState) => void;
  disable3d: boolean;
  setImageLayerCallback: (callback: LayerCallback) => void;
  setAreLayerChannelsLoading: (areLayerChannelsLoading: boolean[]) => void;
  areLayerChannelsLoading: boolean[];
  disabled: boolean;
  spatialHeight: number;
  spatialWidth: number;
  photometricInterpretation?: string;
  shouldShowRemoveLayerButton: boolean;
  channelsSortOrder: ChannelsSortOrder;
  setChannelsSortOrder: (channelsSortOrder: ChannelsSortOrder) => void;
};

export default function LayerController(props: LayerControllerProps) {
  const {
    layer,
    name,
    loader,
    theme,
    handleLayerRemove,
    handleLayerChange,
    shouldShowTransparentColor,
    shouldShowDomain,
    shouldShowColormap,
    // The number of channels that the layer can render.
    maxChannels = viv.MAX_CHANNELS,
    ChannelController,
    setViewState,
    disable3d,
    setImageLayerCallback,
    setAreLayerChannelsLoading,
    areLayerChannelsLoading,
    disabled,
    spatialHeight,
    spatialWidth,
    photometricInterpretation,
    shouldShowRemoveLayerButton,
    channelsSortOrder,
    setChannelsSortOrder,
  } = props;

  const {
    colormap,
    opacity,
    channels,
    transparentColor,
    renderingMode,
    xSlice,
    ySlice,
    zSlice,
    resolution,
    use3d,
    modelMatrix,
  } = layer;
  // Channels are used in a lot of callbacks and change handlers
  // so ensuring they have an up to date copy of the data ensures consistency.
  // See: https://github.com/vitessce/vitessce/issues/1036
  const channelRef = useRef(channels);
  useEffect(() => {
    channelRef.current = channels;
    return undefined;
  }, [channels]);

  const layerControlsId = useId();
  const firstSelection = channels[0]?.selection || {};

  const { data, channels: channelOptions } = loader;
  const [tab, setTab] = useState(0);

  const handleTabChange = (event: SyntheticEvent, newTab: number) => {
    setTab(newTab);
  };
  const { labels, shape } = Array.isArray(data) ? data[data.length - 1] : data;
  const [domainType, setDomainType] = useState(layer.domainType);
  const [isExpanded, setIsExpanded] = useState(true);
  const [globalLabelValues, setGlobalLabelValues] = useState<Record<string, number>>(
    Object.fromEntries(GLOBAL_LABELS
      .filter(field => typeof firstSelection[field] === 'number')
      .map(key => [key, firstSelection[key]])),
  );

  function setVisible(v: boolean) {
    handleLayerChange({ ...layer, visible: v });
  }

  function setColormap(v: string | null) {
    handleLayerChange({ ...layer, colormap: v });
  }

  function setOpacity(v: number) {
    handleLayerChange({ ...layer, opacity: v });
  }

  function setChannels(v: ImageChannel[]) {
    handleLayerChange({ ...layer, channels: v });
  }
  function setTransparentColor(v: number[] | null) {
    handleLayerChange({ ...layer, transparentColor: v });
  }
  function setRenderingMode(v: string) {
    handleLayerChange({ ...layer, renderingMode: v });
  }

  function handleMultiPropertyChange(obj: Partial<ImageLayer>) {
    handleLayerChange({ ...layer, ...obj });
  }

  function handleSlicerSetting(slice: 'x' | 'y' | 'z', val: number[]) {
    handleLayerChange({ ...layer, [`${slice}Slice`]: val });
  }

  function setChannelsAndDomainType(
    newChannels: ImageChannel[], newDomainType: ImageLayer['domainType'],
  ) {
    handleLayerChange({
      ...layer,
      channels: newChannels,
      domainType: newDomainType,
    });
  }

  function setChannel(v: ImageChannel, i: number) {
    const newChannels = [...channelRef.current];
    newChannels[i] = v;
    handleLayerChange({ ...layer, channels: newChannels });
  }

  function addChannel(v: ImageChannel) {
    const newChannels = [...channelRef.current, v];
    handleLayerChange({ ...layer, channels: newChannels });
  }

  function removeChannel(i: number) {
    const newChannels = [...channelRef.current];
    newChannels.splice(i, 1);
    handleLayerChange({ ...layer, channels: newChannels });
  }

  const setAreAllChannelsLoading = (val: boolean) => {
    const newAreLayerChannelsLoading = channelRef.current.map(() => val);
    setAreLayerChannelsLoading(newAreLayerChannelsLoading);
  };

  // Handles adding a channel, creating a default selection
  // for the current global settings and domain type.
  const handleChannelAdd = async () => {
    const selection: Record<string, number> = {};
    labels.forEach((label) => {
      // Set new image to default selection for non-global selections (0)
      // and use current global selection otherwise.
      selection[label] = GLOBAL_LABELS.includes(label)
        ? globalLabelValues[label] || 0
        : 0;
    });
    const { domains, sliders } = await getDomainsAndSliders(
      loader,
      [selection],
      domainType,
      use3d,
    );
    const domain = domains[0];
    const slider = domain;
    const color = [255, 255, 255];
    const visible = true;
    const newChannelId = channels.length;
    const newAreLayerChannelsLoading = [...areLayerChannelsLoading];
    newAreLayerChannelsLoading[newChannelId] = true;
    setAreLayerChannelsLoading(newAreLayerChannelsLoading);
    const channel = {
      selection,
      slider,
      visible,
      color,
    };
    setImageLayerCallback(() => {
      setChannel({ ...channel, slider: sliders[0] }, newChannelId);
      const areLayerChannelsLoadingCallback = [...newAreLayerChannelsLoading];
      areLayerChannelsLoadingCallback[newChannelId] = false;
      setAreLayerChannelsLoading(areLayerChannelsLoadingCallback);
      setImageLayerCallback(null);
    });
    addChannel(channel);
  };

  const handleDomainChange = async (value: NonNullable<ImageLayer['domainType']>) => {
    setDomainType(value);
    const selections = channels.map(channel => channel.selection);
    let sliders = channels.map(channel => channel.slider ?? [0, 0]);
    const { domains } = await getDomainsAndSliders(
      loader,
      selections,
      value,
      use3d,
    );

    // If it's the right-most slider, we take the minimum of that and the new value.
    // Otherwise, we use the maximum of the left-hand side and the new value.
    sliders = sliders.map((slider, i) => {
      const [left, right] = slider;
      return [Math.max(left, domains[i][0]), Math.min(right, domains[i][1])];
    });

    const newChannels = channels.map((c, i) => ({ ...c, slider: sliders[i] }));
    setChannelsAndDomainType(newChannels, value);
  };

  // This call updates all channel selections with new global selection from the UI.
  const handleGlobalChannelsSelectionChange = async (
    { selection, event }: GlobalSelectionChange,
  ) => {
    const selections = channels.map(channel => ({
      ...channel.selection,
      ...selection,
    }));
    const canUpdateChannels = event.type === 'mouseup' || event.type === 'keydown';
    // Only update domains on a mouseup event for the same reason as above.
    if (canUpdateChannels) {
      setAreAllChannelsLoading(true);
      getDomainsAndSliders(loader, selections, domainType, use3d).then(
        ({ sliders }) => {
          const newChannelsWithSelection = channels.map(c => ({
            ...c,
            selection: { ...c.selection, ...selection },
          }));
          // Set the callback before changing the selection
          // so the callback is used when the layer (re)loads its data.
          setImageLayerCallback(() => {
            setImageLayerCallback(null);
            setAreAllChannelsLoading(false);
            const newChannelsWithSliders = [...newChannelsWithSelection].map(
              (c, i) => ({
                ...c,
                slider: sliders[i],
              }),
            );
            setChannels(newChannelsWithSliders);
          });
          setChannels(newChannelsWithSelection);
        },
      );
    }
    setGlobalLabelValues(prev => ({ ...prev, ...selection }));
  };

  let channelControllers: ReactNode[] = [];
  if (labels.length > 0) {
    const channelLabel = labels.find(c => c === 'channel' || c === 'c') || labels[0];
    // Create the channel controllers for each channel.
    channelControllers = channels.map(
      // c is an object like { color, selection, slider, visible }.
      (c, channelId) => {
        // Update the auxiliary store with the current loading state of a channel.
        const setIsLoading = (val: boolean) => {
          const newAreLayerChannelsLoading = [...areLayerChannelsLoading];
          newAreLayerChannelsLoading[channelId] = val;
          setAreLayerChannelsLoading(newAreLayerChannelsLoading);
        };
        // Change one property of a channel (for now - soon
        // nested structures allowing for multiple z/t selecitons at once, for example).
        const handleChannelPropertyChange = (...[property, value]: ChannelPropertyChange) => {
          // property is something like "selection" or "slider."
          // value is the actual change, like { channel: "DAPI" }.
          const update: Partial<ImageChannel> = { [property]: value };
          if (property === 'selection') {
            // Channel is loading until the layer callback is called
            // by the layer, which fetches the raster data.
            setIsLoading(true);
            update.selection = {
              ...globalLabelValues,
              ...value,
            };
            setChannel({ ...c, ...update }, channelId);
            // Call back for raster layer handles update of UI
            // like sliders and the loading state of the channel.
            setImageLayerCallback(async () => {
              const selections = [
                { ...channels[channelId].selection, ...value },
              ];
              const { sliders } = await getDomainsAndSliders(
                loader,
                selections,
                domainType,
                use3d,
              );
              [update.slider] = sliders;
              setChannel({ ...c, ...update }, channelId);
              setImageLayerCallback(null);
              setIsLoading(false);
            });
          } else {
            setChannel({ ...c, ...update }, channelId);
          }
        };
        const handleChannelRemove = () => {
          removeChannel(channelId);
        };
        const handleIQRUpdate = async () => {
          const source = getSourceFromLoader(loader);
          const raster = await source.getRaster({
            selection: channels[channelId].selection,
          });
          const stats = viv.getChannelStats(raster.data);
          const { q1, q3 } = stats;
          setChannel({ ...c, slider: [q1, q3] }, channelId);
        };
        return (
          <ChannelController
            // eslint-disable-next-line react/no-array-index-key
            key={`channel-controller-${channelId}`}
            dimName={channelLabel}
            visibility={c.visible}
            selectionIndex={c.selection[channelLabel]}
            slider={c.slider}
            color={c.color}
            channels={channels}
            channelId={channelId}
            domainType={domainType}
            loader={loader}
            theme={theme}
            channelOptions={channelOptions}
            colormapOn={Boolean(colormap)}
            handlePropertyChange={handleChannelPropertyChange}
            handleChannelRemove={handleChannelRemove}
            handleIQRUpdate={handleIQRUpdate}
            isLoading={areLayerChannelsLoading[channelId]}
            use3d={use3d}
            channelsSortOrder={channelsSortOrder}
          />
        );
      },
    );
  }

  const { classes: controllerSectionClasses } = useControllerSectionStyles();
  const { classes: accordionClasses, cx } = useAccordionStyles();
  const { classes: overflowEllipsisClasses } = useOverflowEllipsisGridStyles();
  const { classes: inputLabelClasses } = useInputLabelStyles();

  const { visible } = layer;
  const visibleSetting = typeof visible === 'boolean' ? visible : true;
  const Visibility = visibleSetting ? VisibilityIcon : VisibilityOffIcon;
  // Only show Volume tabs if 3D is available.
  const resolutions = Array.isArray(loader.data) ? loader.data : [];
  const hasViewableResolutions = resolutions.some((_, res) => canLoadResolution(resolutions, res));
  const useVolumeTabs = !disable3d && shape[labels.indexOf('z')] > 1 && hasViewableResolutions;
  const FullController = (
    <>
      <LayerOptions
        channels={channels}
        opacity={opacity}
        colormap={colormap}
        transparentColor={transparentColor}
        domainType={domainType}
        // Only allow for global dimension controllers that
        // exist in the `dimensions` part of the loader.
        globalControlLabels={labels.filter(label => GLOBAL_LABELS.includes(label))}
        globalLabelValues={globalLabelValues}
        handleOpacityChange={setOpacity}
        handleColormapChange={setColormap}
        handleGlobalChannelsSelectionChange={
          handleGlobalChannelsSelectionChange
        }
        handleTransparentColorChange={setTransparentColor}
        disableChannelsIfRgbDetected={photometricInterpretation === 'RGB'}
        handleDomainChange={handleDomainChange}
        shouldShowTransparentColor={shouldShowTransparentColor}
        shouldShowDomain={shouldShowDomain}
        shouldShowColormap={shouldShowColormap}
        use3d={use3d}
        loader={loader}
        handleMultiPropertyChange={handleMultiPropertyChange}
        resolution={resolution}
        disable3d={disable3d}
        setRasterLayerCallback={setImageLayerCallback}
        setAreAllChannelsLoading={setAreAllChannelsLoading}
        setViewState={setViewState}
        spatialHeight={spatialHeight}
        spatialWidth={spatialWidth}
        modelMatrix={modelMatrix}
        channelsSortOrder={channelsSortOrder}
        handleChannelsSortOrderChange={setChannelsSortOrder}
      />
      {photometricInterpretation === 'RGB'
        ? null
        : channelControllers}
      {photometricInterpretation === 'RGB' ? null : (
        <Button
          disabled={channels.length >= maxChannels}
          onClick={handleChannelAdd}
          fullWidth
          variant="outlined"
          style={buttonStyles}
          startIcon={<AddIcon />}
          size="small"
        >
          Add Channel
        </Button>
      )}
    </>
  );
  return (
    <Accordion
      slotProps={{
        root: { elevation: 4, className: controllerSectionClasses.accordionRoot },
      }}
      onChange={(e, expanded) => !disabled
        && setIsExpanded(
          expanded && e?.target instanceof Element
          && e.target.getAttribute('role') === 'presentation',
        )
      }
      expanded={!disabled && isExpanded}
      id={`layer-controls-accordion-${layerControlsId}`}
    >
      <AccordionSummary
        slotProps={{
          content: { className: accordionClasses.content },
        }}
        expandIcon={<ExpandMoreIcon role="presentation" />}
        aria-controls={`layer-${name}-controls`}
        aria-expanded={isExpanded}
      >
        <Grid
          container
          sx={{
            flexDirection: 'column',
            justifyContent: 'center',
            flexGrow: 1,
            // Let the column shrink below the layer name width, so that the name can be truncated.
            minWidth: 0,
          }}
        >
          <Grid
            container
            size={12}
            direction="row"
            wrap="nowrap"
            sx={{
              alignItems: 'flex-start',
            }}
          >
            <Box
              component="div"
              role="button"
              aria-label="Toggle layer visibility"
              onClick={(e) => {
                if (!disabled) {
                  // Needed to prevent affecting the expansion panel from changing
                  e.stopPropagation();
                  const nextVisible = typeof visible === 'boolean' ? !visible : false;
                  setVisible(nextVisible);
                }
              }}
              className={accordionClasses.accordionVisibilityIconBox}
            >
              <Visibility />
            </Box>
            <Box
              component="div"
              className={cx(accordionClasses.accordionNameBox, overflowEllipsisClasses.item)}
              title={name}
            >
              {name}
            </Box>
          </Grid>
          {!disabled && !isExpanded && !use3d && (
            <Grid
              container
              direction="row"
              sx={{ justifyContent: 'flex-start', flexGrow: 1 }}
            >
              <Grid size={5}>
                <InputLabel
                  htmlFor={`layer-${name}-opacity-closed`}
                  classes={{ root: inputLabelClasses.inputLabelRoot }}
                >
                  Opacity:
                </InputLabel>
              </Grid>
              <Grid size={6}>
                <Slider
                  id={`layer-${name}-opacity-closed`}
                  value={opacity}
                  onChange={(e, v) => setOpacity(v)}
                  valueLabelDisplay="auto"
                  aria-label={`Adjust opacity for layer ${name}`}
                  min={0}
                  max={1}
                  step={0.01}
                  orientation="horizontal"
                />
              </Grid>
            </Grid>
          )}
        </Grid>
      </AccordionSummary>
      <AccordionDetails
        id={`layer-${name}-controls`}
      >
        {useVolumeTabs ? (
          <>
            <Tabs
              value={tab}
              onChange={handleTabChange}
              aria-label="Change the layer tab type"
              style={{ height: '24px', minHeight: '24px' }}
            >
              <Tab
                label="Channels"
                aria-label="Channels tab"
                style={{
                  fontSize: '.75rem',
                  bottom: 12,
                  width: '50%',
                  minWidth: '50%',
                }}
                disableRipple
              />
              <Tab
                label="Volume"
                aria-label="Volume tab"
                style={{
                  fontSize: '.75rem',
                  bottom: 12,
                  width: '50%',
                  minWidth: '50%',
                }}
              />
            </Tabs>
            <TabPanel value={tab} index={0}>
              {FullController}
            </TabPanel>
            <TabPanel value={tab} index={1} style={{ marginTop: 4 }}>
              <VolumeOptions
                loader={loader}
                handleSlicerSetting={handleSlicerSetting}
                handleRenderingModeChange={setRenderingMode}
                renderingMode={renderingMode}
                xSlice={xSlice}
                ySlice={ySlice}
                zSlice={zSlice}
                use3d={use3d}
                setViewState={setViewState}
                spatialHeight={spatialHeight}
                spatialWidth={spatialWidth}
                modelMatrix={modelMatrix}
              />
            </TabPanel>
          </>
        ) : (
          FullController
        )}
        {shouldShowRemoveLayerButton ? (
          <Button
            onClick={handleLayerRemove}
            fullWidth
            variant="outlined"
            style={buttonStyles}
            size="small"
          >
            Remove Image Layer
          </Button>
        ) : null}
      </AccordionDetails>
    </Accordion>
  );
}
