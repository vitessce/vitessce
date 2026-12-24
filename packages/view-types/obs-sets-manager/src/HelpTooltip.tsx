import React, { useRef } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import RcTooltip from '@rc-component/tooltip';
import { useVitessceContainer } from '@vitessce/vit-s';
import { useHelpTooltipStyles } from './styles.js';

export type HelpTooltipProps = Omit<ComponentProps<typeof RcTooltip>, 'overlay' | 'overlayClassName'> & {
  title?: ReactNode;
  content?: ReactNode;
  overlayClassName?: 'helpTooltip' | 'popover';
  destroyTooltipOnHide?: boolean;
};

/**
 * This is a small wrapper around the Tooltip component from the rc-tooltip library,
 * which is required to be able to apply theme styles to the tooltip.
 * The default `getTooltipContainer` function used by rc-tooltip
 * just returns `document.body` (see https://github.com/react-component/tooltip#props),
 * We want theme styles to be applied relative to the closest `.vitessce-container`
 * ancestor element.
 * https://github.com/vitessce/vitessce/pull/494#discussion_r395957914
 * The tooltip styles are global styles, rendered once by SetsManager
 * (see TooltipGlobalStyles), not once per tooltip.
 * @param props Props are passed through to the <RcTooltip/> from the library.
 */
export default function HelpTooltip(props: HelpTooltipProps) {
  const {
    title,
    content,
    overlayClassName = 'helpTooltip',
    placement = 'top',
    trigger = 'hover',
    mouseEnterDelay = 0.2,
    mouseLeaveDelay = 0,
    destroyTooltipOnHide = true,
  } = props;
  const spanRef = useRef<HTMLSpanElement>(null);
  const getTooltipContainer = useVitessceContainer(spanRef);

  const overlay = title || content;

  const { classes } = useHelpTooltipStyles();

  return (
    <>
      <span ref={spanRef} />
      <RcTooltip
        {...props}
        placement={placement}
        trigger={trigger}
        mouseEnterDelay={mouseEnterDelay}
        mouseLeaveDelay={mouseLeaveDelay}
        destroyOnHidden={destroyTooltipOnHide}
        // Like rc-tooltip, fall back to the document body.
        getTooltipContainer={() => getTooltipContainer() ?? document.body}
        classNames={{ root: classes[overlayClassName] }}
        overlay={overlay}
      />
    </>
  );
}
