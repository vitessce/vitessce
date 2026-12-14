/* eslint-disable no-underscore-dangle */
/* eslint-disable import/no-extraneous-dependencies */
import { COORDINATE_SYSTEM, CompositeLayer } from '@deck.gl/core';
import { TextLayer } from '@deck.gl/layers';
import type { Theme } from '@vitessce/utils';
import {
  AXIS_LABEL_TEXT_SIZE,
  AXIS_TITLE_TEXT_SIZE,
  AXIS_MARGIN,
  THEME_TO_TEXT_COLOR,
  AXIS_FONT_FAMILY,
  COLOR_BAR_SIZE,
} from './heatmap-constants.js';

// A label and its index along the axis.
type LabelDatum = [number, string];
type TitleDatum = { title: string };

type HeatmapCompositeTextLayerProps = {
  axis: 'left' | 'top' | 'corner';
  theme: Theme;
  axisTopLabelData: LabelDatum[];
  axisLeftLabelData: LabelDatum[];
  cellColorLabelsData?: LabelDatum[];
  axisTopTitle: string;
  axisLeftTitle: string;
  targetX: number;
  targetY: number;
  scaleFactor: number;
  matrixLeft: number;
  matrixTop: number;
  matrixWidth: number;
  matrixHeight: number;
  width: number;
  height: number;
  viewWidth: number;
  viewHeight: number;
  cellWidth: number;
  cellHeight: number;
  axisOffsetTop: number;
  axisOffsetLeft: number;
  hideTopLabels: boolean;
  hideLeftLabels: boolean;
  transpose: boolean;
};

export default class HeatmapCompositeTextLayer
  extends CompositeLayer<HeatmapCompositeTextLayerProps> {
  static layerName = 'HeatmapCompositeTextLayer';

  _renderAxisTopLayers() {
    const {
      axisTopLabelData, matrixLeft, width, matrixWidth, viewWidth, theme,
      targetX, targetY, axisTopTitle, cellWidth, axisOffsetTop, scaleFactor,
      hideTopLabels,
    } = this.props;
    const showAxisTopLabels = cellWidth >= AXIS_LABEL_TEXT_SIZE;
    const axisLabelTop = targetY + (axisOffsetTop - AXIS_MARGIN) / 2 / scaleFactor;
    return hideTopLabels ? [] : [
      new TextLayer<LabelDatum>({
        id: 'axisTopLabels',
        coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
        data: axisTopLabelData,
        getText: d => d[1],
        getPosition: d => [matrixLeft + ((d[0] + 0.5) / width) * matrixWidth, axisLabelTop],
        getTextAnchor: 'start',
        getColor: () => THEME_TO_TEXT_COLOR[theme],
        getSize: (showAxisTopLabels ? AXIS_LABEL_TEXT_SIZE : 0),
        getAngle: 75,
        fontFamily: AXIS_FONT_FAMILY,
        updateTriggers: {
          getPosition: [axisLabelTop, matrixLeft, matrixWidth, viewWidth],
          getSize: [showAxisTopLabels],
          getColor: [theme],
        },
      }),
      new TextLayer<TitleDatum>({
        id: 'axisTopTitle',
        coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
        data: [{ title: axisTopTitle }],
        getText: d => d.title,
        getPosition: [targetX, targetY],
        getTextAnchor: 'middle',
        getColor: () => THEME_TO_TEXT_COLOR[theme],
        getSize: (!showAxisTopLabels ? AXIS_TITLE_TEXT_SIZE : 0),
        getAngle: 0,
        fontFamily: AXIS_FONT_FAMILY,
        updateTriggers: {
          getSize: [showAxisTopLabels],
          getColor: [theme],
        },
      }),
    ];
  }

  _renderCornerLayers() {
    const {
      theme, targetX, targetY, axisOffsetTop, scaleFactor,
      cellColorLabelsData, axisOffsetLeft, transpose,
    } = this.props;
    const axisLabelTop = targetY + (axisOffsetTop - AXIS_MARGIN) / 2 / scaleFactor;
    const axisLabelLeft = targetX + (axisOffsetLeft - AXIS_MARGIN) / 2 / scaleFactor;
    const numCellColorLabels = cellColorLabelsData?.length ?? 0;
    return (cellColorLabelsData ?? []).map(data => (
      new TextLayer<LabelDatum>({
        id: `cellColorLabel-${data[0]}`,
        coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
        data: [data],
        getText: d => d[1],
        getTextAnchor: (transpose ? 'end' : 'start'),
        getAlignmentBaseline: 'top',
        getColor: () => THEME_TO_TEXT_COLOR[theme],
        getSize: AXIS_LABEL_TEXT_SIZE,
        getPosition: d => [
          (transpose
            ? axisLabelLeft
            : targetX
              + ((-numCellColorLabels + d[0] * 2) * COLOR_BAR_SIZE + AXIS_MARGIN)
              / 2 / scaleFactor
          ),
          (transpose
            ? targetY
              + ((-numCellColorLabels + d[0] * 2) * COLOR_BAR_SIZE + AXIS_MARGIN)
              / 2 / scaleFactor
            : axisLabelTop
          ),
        ],
        getAngle: (transpose ? 0 : 90),
        fontFamily: AXIS_FONT_FAMILY,
      })
    ));
  }

  _renderAxisLeftLayers() {
    const {
      axisLeftLabelData, matrixTop, height, matrixHeight,
      viewHeight, theme, axisLeftTitle, targetX, targetY, cellHeight, axisOffsetLeft,
      scaleFactor, hideLeftLabels,
    } = this.props;
    const showAxisLeftLabels = cellHeight >= AXIS_LABEL_TEXT_SIZE;
    const axisLabelLeft = targetX + (axisOffsetLeft - AXIS_MARGIN) / 2 / scaleFactor;
    return hideLeftLabels ? [] : [
      new TextLayer<LabelDatum>({
        id: 'axisLeftLabels',
        coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
        data: axisLeftLabelData,
        getText: d => d[1],
        getPosition: d => [axisLabelLeft, matrixTop + ((d[0] + 0.5) / height) * matrixHeight],
        getTextAnchor: 'end',
        getColor: () => THEME_TO_TEXT_COLOR[theme],
        getSize: (showAxisLeftLabels ? AXIS_LABEL_TEXT_SIZE : 0),
        getAngle: 0,
        fontFamily: AXIS_FONT_FAMILY,
        updateTriggers: {
          getPosition: [axisLabelLeft, matrixTop, matrixHeight, viewHeight],
          getSize: [showAxisLeftLabels],
          getColor: [theme],
        },
      }),
      new TextLayer<TitleDatum>({
        id: 'axisLeftTitle',
        coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
        data: [{ title: axisLeftTitle }],
        getText: d => d.title,
        getPosition: [targetX, targetY],
        getTextAnchor: 'middle',
        getColor: () => THEME_TO_TEXT_COLOR[theme],
        getSize: (!showAxisLeftLabels ? AXIS_TITLE_TEXT_SIZE : 0),
        getAngle: 90,
        fontFamily: AXIS_FONT_FAMILY,
        updateTriggers: {
          getSize: [showAxisLeftLabels],
          getColor: [theme],
        },
      }),
    ];
  }

  renderLayers() {
    const { axis } = this.props;
    if (axis === 'left') {
      return this._renderAxisLeftLayers();
    }
    if (axis === 'top') {
      return this._renderAxisTopLayers();
    }
    if (axis === 'corner') {
      return this._renderCornerLayers();
    }
    return [];
  }
}
