import React, { useState, useEffect } from 'react';
import { TwitterPicker } from 'react-color-with-lodash';
import type { ColorResult } from 'react-color-with-lodash';
import { colorArrayToString, callbackOnKeyPress } from '@vitessce/sets-utils';
import { PALETTE } from '@vitessce/utils';
import Popover from './Popover.js';
import type { HelpTooltipProps } from './HelpTooltip.js';
import { useHelpTooltipStyles } from './styles.js';

/** A button of a popover menu. */
export type MenuItem = {
  title: string;
  subtitle?: string;
  handler: () => void;
  handlerKey: string;
  confirm?: boolean;
};

/**
 * Wrapper around a button element that supports asking for confirmation.
 * @param props.title The main button text.
 * @param props.subtitle Smaller text on a line beneath the main text. Optional.
 * @param props.onClick A "clean up" handler passed from the parent,
 * to alert the parent Popover component that it should close the popover after the button has
 * fired its handler.
 * @param props.handler A function to call on button click (or after confirmation).
 * @param props.handlerKey A key associated with the button, to support accessibility.
 * @param props.confirm Does the user need to press the button again to confirm?
 * By default, false.
 * @param props.visible The visibility state from the parent popover,
 * so that on visibility change, the button can clear its confirmation state.
 */
function PopoverMenuListButton(props: MenuItem & { onClick: () => void; visible: boolean }) {
  const {
    title, subtitle, onClick, handler, handlerKey, confirm,
    visible,
  } = props;

  const [isConfirming, setIsConfirming] = useState(false);

  useEffect(() => {
    // Want to clear the "confirming",
    // state if the user hides the popover.
    setIsConfirming(false);
  }, [visible]);

  function handleOrRequireConfirm() {
    if (!confirm || isConfirming) {
      onClick();
      handler();
    } else {
      setIsConfirming(true);
    }
  }

  const titleWithConfirm = `${isConfirming ? 'Confirm ' : ''}${title}`;
  const { classes } = useHelpTooltipStyles();
  return (
    <button
      title={titleWithConfirm}
      type="button"
      onClick={handleOrRequireConfirm}
      onKeyPress={e => callbackOnKeyPress(e, handlerKey, handleOrRequireConfirm)}
    >{titleWithConfirm}
      {subtitle && (<><br /><span className={classes.small}>{subtitle}</span></>)}
    </button>
  );
}

/**
 * Helper component to create a list of buttons for the body of a popover.
 * If the color, setColor, and palette props are provided then a color picker
 * will be rendered at the top of the button list.
 * @param props.menuConfig The list of button definition objects.
 * `{ title, subtitle, confirm, handler, handlerKey }`
 * @param props.onClick A "clean up" handler passed from the parent,
 * to alert the parent Popover component that it should close the popover after the button has
 * fired its handler.
 * @param props.color The current color. Optional.
 * @param props.palette The color palette for the color picker. Optional.
 * @param props.setColor The handler to call when a color has been selected. Optional.
 * @param props.visible The visibility state from the parent popover,
 * so that on visibility change, buttons can clear confirmation states.
 */
type ColorProps = {
  color?: number[] | null;
  palette?: number[][] | null;
  setColor?: ((color: number[]) => void) | null;
};

function PopoverMenuList(props: ColorProps & {
  menuConfig: MenuItem[];
  onClick: () => void;
  visible: boolean;
}) {
  const {
    menuConfig,
    onClick,
    color = null,
    palette = null,
    setColor = null,
    visible,
  } = props;

  function handleColorChange({ rgb }: ColorResult) {
    if (rgb && setColor) {
      setColor([rgb.r, rgb.g, rgb.b]);
    }
  }

  const defaultPalette = palette
    ? palette.map(colorArrayToString)
    : PALETTE.concat([[255, 255, 255], [128, 128, 128], [0, 0, 0]]).map(colorArrayToString);

  const { classes } = useHelpTooltipStyles();

  return (
    <div>
      {color && setColor && defaultPalette && (
        <TwitterPicker
          className={classes.popoverMenuColor}
          disableAlpha
          width={108}
          triangle="hide"
          colors={defaultPalette}
          color={colorArrayToString(color)}
          onChangeComplete={handleColorChange}
        />
      )}
      <ul className={classes.popoverMenuList}>
        {menuConfig.map(item => (
          <li key={item.title + (item.subtitle ?? '')}>
            <PopoverMenuListButton
              {...item}
              onClick={onClick}
              visible={visible}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Helper component to create a popover component with a list of buttons.
 * If the color, setColor, and palette props are provided then a color picker
 * will be rendered at the top of the button list.
 * @param props.menuConfig The list of button definition objects.
 * `{ title, subtitle, confirm, handler, handlerKey }`
 * @param placement Where to place the popover (top, bottom, left, right).
 * @param props.color The current color. Optional.
 * @param props.palette The color palette for the color picker. Optional.
 * @param props.setColor The handler to call when a color has been selected. Optional.
 * @param props.children Children to render,
 * which will trigger the popover on click.
 */
export default function PopoverMenu(props: ColorProps & {
  menuConfig: MenuItem[];
  placement?: HelpTooltipProps['placement'];
  children: HelpTooltipProps['children'];
}) {
  const {
    menuConfig, placement, children,
    color = null, setColor = null, palette = null,
  } = props;

  const [visible, setVisible] = useState(false);

  return (
    <Popover
      content={(
        <PopoverMenuList
          menuConfig={menuConfig}
          onClick={() => setVisible(false)}
          color={color}
          setColor={setColor}
          palette={palette}
          visible={visible}
        />
)}
      placement={placement}
      visible={visible}
      onVisibleChange={setVisible}
    >
      {children}
    </Popover>
  );
}
