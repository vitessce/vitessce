import React from 'react';
import { TitleInfo, useGridItemSize } from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import HiGlassLazy from './HiGlassLazy.js';
import { useStyles, HiglassGlobalStyles } from './styles.js';

const urls: never[] = [];

type HiGlassSubscriberProps = ViewProps & {
  hgViewConfig: Record<string, unknown>;
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
};

/**
 * A wrapper around HiGlass (http://higlass.io/).
 * The HiGlassComponent react component is loaded lazily.
 * @prop hgViewConfig A HiGlass viewconfig object to pass
 * to the HiGlassComponent viewConfig prop.
 * @prop hgOptions An optional HiGlass object to pass
 * to the HiGlassComponent hgOptions prop.
 * @prop removeGridComponent A grid component removal handler
 * to pass to the TitleInfo component.
 * @prop onReady A callback function to signal that the component is ready.
 */
export function HiGlassSubscriber(props: HiGlassSubscriberProps) {
  const {
    coordinationScopes,
    theme,
    hgViewConfig,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
  } = props;

  const [, height, containerRef] = useGridItemSize();
  const { classes } = useStyles();

  const higlassTheme = theme === 'dark' ? 'dark' : 'light';

  return (
    <div className={classes.higlassTitleWrapper}>
      <TitleInfo
        title="HiGlass"
        closeButtonVisible={closeButtonVisible}
        downloadButtonVisible={downloadButtonVisible}
        removeGridComponent={removeGridComponent}
        isReady
        urls={urls}
      >
        <div className={classes.higlassLazyWrapper} ref={containerRef}>
          <HiglassGlobalStyles classes={classes} />
          <HiGlassLazy
            coordinationScopes={coordinationScopes}
            theme={higlassTheme}
            hgViewConfig={hgViewConfig}
            height={height}
          />
        </div>
      </TitleInfo>
    </div>
  );
}
