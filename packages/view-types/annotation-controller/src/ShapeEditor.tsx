import React, { useState } from 'react';
import {
  Button,
  NativeSelect,
  Slider,
  TextField,
} from '@vitessce/styles';
import { getMeasurementLabel } from '@vitessce/gl';
import type { AnnotationFrame, AnnotationShape } from '@vitessce/schemas';
import { DEFAULT_SHAPE_STROKE_COLOR, DEFAULT_SHAPE_STROKE_WIDTH } from './story-utils.js';
import type { ShapeUpdates } from './story-utils.js';
import { useStyles } from './styles.js';

const FILLED_SHAPE_TYPES = ['rectangle', 'ellipse', 'polygon'];
const MARKER_SHAPE_TYPES = ['line', 'polyline'];

type Option = { value: string | undefined; label: string };

const DASH_OPTIONS: Option[] = [
  { value: undefined, label: 'Solid' },
  { value: '8 4', label: 'Dash' },
  { value: '2 4', label: 'Dot' },
];

const MARKER_OPTIONS: Option[] = [
  { value: undefined, label: 'None' },
  { value: 'Arrow', label: 'Arrow' },
  { value: 'Tick', label: 'Tick' },
];

const TEXT_POSITION_OPTIONS = ['start', 'middle', 'end'];

// The geometry fields of each shape type, grouped into rows of [label, [[field, label], ...]].
const GEOMETRY_FIELDS: Partial<Record<string, [string, [string, string][]][]>> = {
  rectangle: [
    ['Origin', [['x', 'x'], ['y', 'y']]],
    ['Size', [['width', 'w'], ['height', 'h']]],
  ],
  line: [
    ['Start', [['x1', 'x'], ['y1', 'y']]],
    ['End', [['x2', 'x'], ['y2', 'y']]],
  ],
  ellipse: [
    ['Center', [['x1', 'x'], ['y1', 'y']]],
    ['Radius', [['radiusX', 'rx'], ['radiusY', 'ry']]],
  ],
};

function rgbToHex(rgb: number[]) {
  return `#${rgb.slice(0, 3)
    .map(c => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0'))
    .join('')}`;
}

function hexToRgb(hex: string) {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return match
    ? [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)]
    : DEFAULT_SHAPE_STROKE_COLOR;
}

function OptionButtons(props: {
  options: Option[];
  value: string | undefined;
  onChange: (value: string | undefined) => void;
}) {
  const { options, value, onChange } = props;
  const { classes } = useStyles();
  return (
    <div className={classes.buttonGroup}>
      {options.map(option => (
        <Button
          key={option.label}
          size="small"
          variant={value === option.value ? 'contained' : 'outlined'}
          className={classes.optionButton}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}

function NumberField(props: {
  label: string;
  value: number | undefined;
  onChange: (value: number) => void;
  min?: number;
}) {
  const {
    label, value, onChange, min,
  } = props;
  const { classes } = useStyles();
  return (
    <>
      <span className={classes.coordinateLabel}>{label}</span>
      <TextField
        type="number"
        variant="standard"
        size="small"
        className={classes.numberInput}
        value={value ?? 0}
        slotProps={{ htmlInput: { step: 1, min, 'aria-label': label } }}
        onChange={(e) => {
          const nextValue = parseFloat(e.target.value);
          // Ignore intermediate input (e.g., "-" or "") which is not a number.
          if (Number.isFinite(nextValue)) {
            onChange(nextValue);
          }
        }}
      />
    </>
  );
}

/**
 * Editor for the properties of a single annotation shape.
 * Parent components should set `key={shape.uid}`, so that the local UI state
 * (e.g., whether the geometry fields are expanded) is reset when the shape changes.
 * @param props.shape The shape.
 * @param props.viewType The view type in which the shape is rendered.
 * @param props.frames The frames of the story (for copying the shape to a frame).
 * @param props.frameIndex The index of the frame containing the shape.
 * @param props.onUpdate Callback, called with the shape properties to update.
 * @param props.onCopyToFrame Callback, called with the target frame index.
 */
export function ShapeEditor(props: {
  shape: AnnotationShape;
  viewType: string | undefined;
  frames: AnnotationFrame[];
  frameIndex: number;
  onUpdate: (updates: ShapeUpdates) => void;
  onCopyToFrame: (toFrameIndex: number) => void;
}) {
  const {
    shape, viewType, frames, frameIndex, onUpdate, onCopyToFrame,
  } = props;
  const { classes } = useStyles();
  const [isGeometryOpen, setIsGeometryOpen] = useState(false);

  const hasFill = FILLED_SHAPE_TYPES.includes(shape.type);
  const hasMarkers = MARKER_SHAPE_TYPES.includes(shape.type);
  const strokeColor = shape.strokeColor ?? DEFAULT_SHAPE_STROKE_COLOR;
  // The properties which only some shape types have.
  const fillColor = 'fillColor' in shape ? shape.fillColor : undefined;
  const fillOpacity = 'fillOpacity' in shape ? shape.fillOpacity : undefined;
  const markerStart = 'markerStart' in shape ? shape.markerStart : undefined;
  const markerEnd = 'markerEnd' in shape ? shape.markerEnd : undefined;
  const points = 'points' in shape ? shape.points : undefined;
  const shapeFields: Record<string, unknown> = shape;
  const getNumberField = (field: string) => {
    const value = shapeFields[field];
    return typeof value === 'number' ? value : undefined;
  };
  const measurement = getMeasurementLabel(shape, null, viewType);
  const numDigits = String(frames.length).length;

  return (
    <div className={classes.shapeEditor}>
      <div className={classes.shapeEditorRow}>
        <span className={classes.shapeEditorLabel}>Label</span>
        <TextField
          value={shape.text ?? ''}
          onChange={e => onUpdate({ text: e.target.value || undefined })}
          size="small"
          variant="standard"
          placeholder="Label text"
          fullWidth
          slotProps={{ htmlInput: { className: classes.inputText, 'aria-label': 'Label text' } }}
        />
      </div>
      {shape.type === 'line' && shape.text ? (
        <div className={classes.shapeEditorRow}>
          <span className={classes.shapeEditorLabel}>Position</span>
          <OptionButtons
            options={TEXT_POSITION_OPTIONS.map(p => ({ value: p, label: p }))}
            value={shape.textPosition ?? 'start'}
            onChange={textPosition => onUpdate({ textPosition })}
          />
        </div>
      ) : null}
      <div className={classes.shapeEditorRow}>
        <span className={classes.shapeEditorLabel}>Stroke</span>
        <input
          type="color"
          className={classes.colorSwatch}
          value={rgbToHex(strokeColor)}
          onChange={e => onUpdate({ strokeColor: hexToRgb(e.target.value) })}
          aria-label="Stroke color"
        />
        <OptionButtons
          options={DASH_OPTIONS}
          value={shape.strokeDashArray === 'none' ? undefined : shape.strokeDashArray}
          onChange={strokeDashArray => onUpdate({ strokeDashArray })}
        />
      </div>
      <div className={classes.shapeEditorRow}>
        <span className={classes.shapeEditorLabel}>Width</span>
        <Slider
          size="small"
          min={1}
          max={10}
          step={1}
          value={shape.strokeWidth ?? DEFAULT_SHAPE_STROKE_WIDTH}
          onChange={(_, strokeWidth) => onUpdate({ strokeWidth })}
          valueLabelDisplay="auto"
          className={classes.annotationSlider}
          aria-label="Stroke width"
        />
      </div>
      {hasFill ? (
        <div className={classes.shapeEditorRow}>
          <span className={classes.shapeEditorLabel}>Fill</span>
          <input
            type="color"
            className={classes.colorSwatch}
            value={rgbToHex(fillColor ?? strokeColor)}
            onChange={e => onUpdate({ fillColor: hexToRgb(e.target.value) })}
            aria-label="Fill color"
          />
          <Slider
            size="small"
            min={0}
            max={1}
            step={0.05}
            value={fillOpacity ?? 0}
            onChange={(_, value) => onUpdate({ fillOpacity: value })}
            valueLabelDisplay="auto"
            valueLabelFormat={v => v.toFixed(2)}
            className={classes.annotationSlider}
            aria-label="Fill opacity"
          />
        </div>
      ) : null}
      {hasMarkers ? (
        <>
          <div className={classes.shapeEditorRow}>
            <span className={classes.shapeEditorLabel}>Start</span>
            <OptionButtons
              options={MARKER_OPTIONS}
              value={markerStart ?? undefined}
              onChange={value => onUpdate({ markerStart: value })}
            />
          </div>
          <div className={classes.shapeEditorRow}>
            <span className={classes.shapeEditorLabel}>End</span>
            <OptionButtons
              options={MARKER_OPTIONS}
              value={markerEnd ?? undefined}
              onChange={value => onUpdate({ markerEnd: value })}
            />
          </div>
        </>
      ) : null}
      <div className={classes.shapeEditorRow}>
        <button
          type="button"
          className={classes.toggleTextButton}
          onClick={() => setIsGeometryOpen(prev => !prev)}
          aria-expanded={isGeometryOpen}
        >
          {isGeometryOpen ? '▾' : '▸'} Geometry
        </button>
        <span className={classes.measurement}>{measurement}</span>
        {frames.length > 1 ? (
          <NativeSelect
            value=""
            className={classes.nativeSelect}
            onChange={(e) => {
              if (e.target.value !== '') {
                onCopyToFrame(Number(e.target.value));
              }
            }}
            inputProps={{ 'aria-label': 'Copy shape to frame' }}
          >
            <option value="">Copy to…</option>
            {frames.map((frame, i) => (i === frameIndex ? null : (
              <option key={frame.uid} value={i}>
                {`${String(i + 1).padStart(numDigits, '0')} ${frame.title ?? ''}`}
              </option>
            )))}
          </NativeSelect>
        ) : null}
      </div>
      {isGeometryOpen ? (
        <>
          {(GEOMETRY_FIELDS[shape.type] || []).map(([rowLabel, fields]) => (
            <div className={classes.shapeEditorRow} key={rowLabel}>
              <span className={classes.shapeEditorLabel}>{rowLabel}</span>
              {fields.map(([field, fieldLabel]) => (
                <NumberField
                  key={field}
                  label={fieldLabel}
                  value={getNumberField(field)}
                  min={['width', 'height', 'radiusX', 'radiusY'].includes(field) ? 0 : undefined}
                  onChange={value => onUpdate({ [field]: value })}
                />
              ))}
            </div>
          ))}
          {points ? (
            <div className={classes.shapeEditorRow}>
              <span className={classes.shapeEditorLabel}>Points</span>
              <span className={classes.measurement}>{`${points.length} vertices`}</span>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
