import React, { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Paper, PopperV4 } from '@vitessce/styles';
import { useVitessceContainer } from '@vitessce/vit-s';
import { useStyles } from './styles.js';

type TooltipProps = {
  x: number;
  y: number;
  parentWidth: number;
  parentHeight: number;
  children?: ReactNode;
};

export default function Tooltip(props: TooltipProps) {
  const {
    x,
    y,
    parentWidth,
    parentHeight,
    children,
  } = props;
  const ref = useRef<HTMLDivElement>(null);
  const { classes } = useStyles();
  const [placementX, setPlacementX] = useState<'start' | 'end'>('start');
  const [placementY, setPlacementY] = useState<'top' | 'bottom'>('bottom');

  const getTooltipContainer = useVitessceContainer(ref);

  // Do collision detection based on the bounds of the tooltip ancestor element.
  useEffect(() => {
    if (ref && ref.current) {
      const flipX = (x > parentWidth / 2);
      const flipY = (y > parentHeight / 2);
      setPlacementX(flipX ? 'end' : 'start');
      setPlacementY(flipY ? 'top' : 'bottom');
      ref.current.style.left = `${x + (flipX ? -20 : 5)}px`;
      ref.current.style.top = `${y + (flipY ? -20 : 5)}px`;
    }
  }, [x, y, parentWidth, parentHeight]);

  return (
    <div
      ref={ref}
      className={classes.tooltipAnchor}
    >
      {ref && ref.current ? (
        <PopperV4
          open
          anchorEl={ref.current}
          container={getTooltipContainer}
          transition
          placement={`${placementY}-${placementX}`}
        >
          <Paper elevation={8} className={classes.tooltipContent}>
            {children}
          </Paper>
        </PopperV4>
      ) : null}
    </div>
  );
}
