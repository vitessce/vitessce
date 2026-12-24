import React, { useEffect, useState, useId, type ReactNode } from 'react';
import { Checkbox, Slider, TableCell, TableRow, Tooltip } from '@vitessce/styles';
import { usePlotOptionsStyles, OptionsContainer, OptionSelect } from '@vitessce/vit-s';

// Projection spacing slider on a log2 scale: 2^-4 = 0.0625 (NG minimum, all points) .. 2^4 = 16.
const MIN_EXP = -4;
const MAX_EXP = 4;
const MIN_POINT_RADIUS = 0.1;
type CentroidsVisible = 'show' | 'auto' | 'hide';

const VISIBILITY_OPTIONS: { value: CentroidsVisible; label: string; description: string }[] = [
  { value: 'show', label: 'Show', description: 'Centroids are always shown.' },
  {
    value: 'auto',
    label: 'Auto',
    description: 'Centroids are hidden when meshes are shown (when zoomed in), '
      + 'and shown again when meshes are unloaded.',
  },
  { value: 'hide', label: 'Hide', description: 'Centroids are always hidden.' },
];

const toExp = (v: number) => Math.min(MAX_EXP, Math.max(MIN_EXP, Math.log2(v)));

function CheckboxRow({
  label, checked, onChange, id, disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  id: string;
  disabled?: boolean;
}) {
  const { classes } = usePlotOptionsStyles();
  return (
    <TableRow>
      <TableCell className={classes.labelCell} variant="head" scope="row">
        <label htmlFor={id}>{label}</label>
      </TableCell>
      <TableCell className={classes.inputCell} variant="body">
        <Checkbox
          className={classes.checkbox}
          checked={checked}
          disabled={disabled}
          onChange={(e, v) => onChange(v)}
          color="default"
          slotProps={{ input: { id, 'aria-label': label } }}
        />
      </TableCell>
    </TableRow>
  );
}

function SliderRow({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  const { classes } = usePlotOptionsStyles();
  return (
    <TableRow>
      <TableCell className={classes.labelCell} variant="head" scope="row">
        <label htmlFor={id}>{label}</label>
      </TableCell>
      <TableCell className={classes.inputCell} variant="body">
        {children}
      </TableCell>
    </TableRow>
  );
}

// Slider whose value is committed on release: each committed change rebuilds
// the annotation shader, so it should not happen on every drag step.
function CommitSliderRow({
  label, id, value, setValue, min, max, step, ariaLabel, valueLabelFormat,
}: {
  label: string;
  id: string;
  value: number;
  setValue: (value: number) => void;
  min: number;
  max: number;
  step: number;
  ariaLabel: string;
  valueLabelFormat?: (value: number) => string;
}) {
  const { classes } = usePlotOptionsStyles();
  const [localValue, setLocalValue] = useState(value);
  useEffect(() => { setLocalValue(value); }, [value]);
  return (
    <SliderRow label={label} id={id}>
      <Slider
        slotProps={{
          root: { className: classes.slider },
          valueLabel: { className: classes.sliderValueLabel },
        }}
        value={localValue}
        min={min}
        max={max}
        step={step}
        valueLabelDisplay="auto"
        valueLabelFormat={valueLabelFormat}
        onChange={(e, v) => setLocalValue(v)}
        onChangeCommitted={(e, v) => setValue(v)}
        id={id}
        aria-label={ariaLabel}
      />
    </SliderRow>
  );
}

/** The options of a point (or centroid) layer. */
export type PointLayerOption = {
  scope: string;
  label: string;
  spacing?: number | null;
  setSpacing?: (spacing: number) => void;
  strokeWidth?: number;
  setStrokeWidth?: (strokeWidth: number) => void;
  pointRadius?: number;
  setPointRadius?: (pointRadius: number) => void;
  visible?: CentroidsVisible;
  setVisible?: (visible: CentroidsVisible) => void;
  showMarkerControls?: boolean;
};

const isCentroidsVisible = (value: string): value is CentroidsVisible => (
  VISIBILITY_OPTIONS.some(o => o.value === value)
);

function PointLayerRows({ layer, baseId }: { layer: PointLayerOption; baseId: string }) {
  const { classes } = usePlotOptionsStyles();
  const {
    label, spacing, setSpacing,
    showMarkerControls, strokeWidth, setStrokeWidth, pointRadius, setPointRadius,
    visible, setVisible,
  } = layer;
  // Local state so dragging is smooth; spacing commits on release (may load finer chunks).
  const [exp, setExp] = useState(toExp(spacing ?? 1.0));
  useEffect(() => { setExp(toExp(spacing ?? 1.0)); }, [spacing]);
  const spacingId = `${baseId}-spacing`;

  return (
    <>
      {setVisible ? (
        <SliderRow label={label} id={`${baseId}-visibility`}>
          <Tooltip
            title={VISIBILITY_OPTIONS.find(o => o.value === visible)?.description ?? ''}
            placement="left"
          >
            <span>
              <OptionSelect
                className={classes.select}
                value={visible}
                onChange={(e) => {
                  if (isCentroidsVisible(e.target.value)) setVisible(e.target.value);
                }}
                inputProps={{ id: `${baseId}-visibility`, 'aria-label': `${label} visibility` }}
              >
                {VISIBILITY_OPTIONS.map(({ value, label: optionLabel, description }) => (
                  <option key={value} value={value} title={description}>{optionLabel}</option>
                ))}
              </OptionSelect>
            </span>
          </Tooltip>
        </SliderRow>
      ) : null}
      {setSpacing ? (
        <SliderRow label={`${label} spacing (3D)`} id={spacingId}>
          <Slider
            slotProps={{
              root: { className: classes.slider },
              valueLabel: { className: classes.sliderValueLabel },
            }}
            value={exp}
            min={MIN_EXP}
            max={MAX_EXP}
            step={0.5}
            scale={x => 2 ** x}
            valueLabelDisplay="auto"
            valueLabelFormat={v => (v <= 0.0625 ? 'all' : v.toFixed(v < 1 ? 3 : 1))}
            onChange={(e, v) => setExp(v)}
            onChangeCommitted={(e, v) => setSpacing(2 ** v)}
            id={spacingId}
            aria-label={`${label} projection spacing (lower shows more points)`}
          />
        </SliderRow>
      ) : null}
      {/* Same ranges as the point layer controls in layerControllerBeta. */}
      {showMarkerControls && setStrokeWidth ? (
        <CommitSliderRow
          label={`${label} stroke width`}
          id={`${baseId}-stroke-width`}
          value={strokeWidth ?? 0.0}
          setValue={setStrokeWidth}
          min={0.0}
          max={5.0}
          step={0.1}
          ariaLabel={`${label} stroke width`}
        />
      ) : null}
      {showMarkerControls && setPointRadius ? (
        <CommitSliderRow
          label={`${label} point size`}
          id={`${baseId}-point-size`}
          value={pointRadius ?? MIN_POINT_RADIUS}
          setValue={setPointRadius}
          min={MIN_POINT_RADIUS}
          max={20.0}
          step={0.1}
          valueLabelFormat={v => v.toFixed(1)}
          ariaLabel={`${label} point size`}
        />
      ) : null}
    </>
  );
}

type NeuroglancerOptionsProps = {
  axisLinesVisible?: boolean | null;
  setAxisLinesVisible?: (visible: boolean) => void;
  boundsVisible?: boolean | null;
  setBoundsVisible?: (visible: boolean) => void;
  pointLayers?: PointLayerOption[];
  orthographic?: boolean;
  /** Whether the layout has 2D cross-section panels, which always draw the scale bar. */
  hasCrossSectionPanels?: boolean;
  scaleBarVisible?: boolean | null;
  setScaleBarVisible?: (visible: boolean) => void;
  hideUnselected?: boolean;
  setHideUnselected?: (hide: boolean) => void;
  backgroundTheme?: string | null;
  setBackgroundTheme?: (theme: 'light' | 'dark') => void;
};

export default function NeuroglancerOptions(props: NeuroglancerOptionsProps) {
  const {
    axisLinesVisible,
    setAxisLinesVisible,
    boundsVisible,
    setBoundsVisible,
    pointLayers = [],
    orthographic,
    hasCrossSectionPanels = false,
    scaleBarVisible,
    setScaleBarVisible,
    hideUnselected,
    setHideUnselected,
    backgroundTheme,
    setBackgroundTheme,
  } = props;
  const id = useId();

  // Neuroglancer draws the scale bar in the 2D cross-section panels, and in the
  // 3D panel only in orthographic projection.
  const scaleBarShown = Boolean(orthographic) || Boolean(hasCrossSectionPanels);

  return (
    <OptionsContainer>
      {setBackgroundTheme ? (
        <CheckboxRow
          label="Light background"
          id={`ng-light-background-${id}`}
          checked={backgroundTheme === 'light'}
          onChange={v => setBackgroundTheme(v ? 'light' : 'dark')}
        />
      ) : null}
      {setAxisLinesVisible ? (
        <CheckboxRow
          label="Axis lines"
          id={`ng-axis-lines-${id}`}
          checked={Boolean(axisLinesVisible)}
          onChange={setAxisLinesVisible}
        />
      ) : null}
      {setBoundsVisible ? (
        <CheckboxRow
          label="Bounds"
          id={`ng-bounds-${id}`}
          checked={Boolean(boundsVisible)}
          onChange={setBoundsVisible}
        />
      ) : null}
      {setScaleBarVisible ? (
        <CheckboxRow
          label="Scale bar"
          id={`ng-scale-bar-${id}`}
          checked={Boolean(scaleBarVisible) && scaleBarShown}
          disabled={!scaleBarShown}
          onChange={setScaleBarVisible}
        />
      ) : null}
      {pointLayers.map(layer => (
        <PointLayerRows key={layer.scope} layer={layer} baseId={`ng-points-${id}-${layer.scope}`} />
      ))}
      {setHideUnselected ? (
        <CheckboxRow
          // Applies when cells are colored by set selection and at least one set is selected.
          label="Hide unselected cells"
          id={`ng-hide-unselected-${id}`}
          checked={Boolean(hideUnselected)}
          onChange={setHideUnselected}
        />
      ) : null}
    </OptionsContainer>
  );
}
