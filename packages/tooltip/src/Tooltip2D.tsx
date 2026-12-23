import React from 'react';
import type { ReactNode } from 'react';
import { makeStyles } from '@vitessce/styles';
import Tooltip from './Tooltip.js';

const useStyles = makeStyles()(theme => ({
  cellEmphasisCrosshair: {
    zIndex: 50,
    position: 'absolute',
    pointerEvents: 'none',
    boxSizing: 'border-box',
    backgroundColor: theme.palette.secondaryForeground,
  },
}));

/**
 * A tooltip component that also incorporates a crosshair element.
 * @param props.parentUuid A unique identifier corresponding to the plot
 * with which this scatterplot is associated.
 * @param props.sourceUuid A unique identifier corresponding to the plot
 * from which this tooltip originated.
 * @param props.x The x coordinate for the tooltip.
 * @param props.y The y coordinate for the tooltip.
 * @param props.parentWidth The width of the parent plot container element.
 * @param props.parentHeight The height of the parent plot container element.
 * @param props.children The tooltip contents as a react component.
 */
export default function Tooltip2D(props: {
  parentUuid: string;
  sourceUuid?: string | null;
  x: number | null;
  y: number | null;
  parentWidth: number;
  parentHeight: number;
  children?: ReactNode;
}) {
  const {
    parentUuid,
    sourceUuid,
    x,
    y,
    parentWidth,
    parentHeight,
    children,
  } = props;

  const { classes } = useStyles();

  // Check if out of bounds.
  // A null coordinate (e.g., an obs without a known position) is treated as 0.
  const tooltipX = x ?? 0;
  const tooltipY = y ?? 0;
  if (tooltipX < 0 || tooltipX > parentWidth || tooltipY < 0 || tooltipY > parentHeight) {
    return null;
  }
  // Show tooltip or crosshair?
  const isTooltipVisible = (parentUuid === sourceUuid);
  const crosshairWidth = 1;
  return (
    <>
      {isTooltipVisible ? (
        <Tooltip
          x={tooltipX}
          y={tooltipY}
          parentWidth={parentWidth}
          parentHeight={parentHeight}
        >
          {children}
        </Tooltip>
      ) : (
        <>
          {x !== null ? (
            <div
              className={classes.cellEmphasisCrosshair}
              style={{
                left: `${x - crosshairWidth / 2}px`,
                top: 0,
                width: `${crosshairWidth}px`,
                height: `${parentHeight}px`,
              }}
            />
          ) : null}
          {y !== null ? (
            <div
              className={classes.cellEmphasisCrosshair}
              style={{
                left: 0,
                top: `${y - crosshairWidth / 2}px`,
                width: `${parentWidth}px`,
                height: `${crosshairWidth}px`,
              }}
            />
          ) : null}
        </>
      )}
    </>
  );
}
