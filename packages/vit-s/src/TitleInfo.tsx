import React, { useState, useMemo } from 'react';
import type { ComponentType, ReactNode } from 'react';
import type { PluginHelpViewType } from '@vitessce/plugins';
import clsx from 'clsx';
import {
  makeStyles,
  MenuItem,
  IconButton,
  Link,
  List,
  Alert,
  CloudDownload as CloudDownloadIcon,
  ArrowDropDown as ArrowDropDownIcon,
  ArrowDropUp as ArrowDropUpIcon,
  Settings as SettingsIcon,
  Close as CloseIcon,
  Help as HelpIcon,
  Warning as WarningIcon,
  MenuBook as MenuBookIcon,
} from '@vitessce/styles';

import { TOOLTIP_ANCESTOR } from './classNames.js';
import LoadingIndicator from './LoadingIndicator.js';
import { PopperMenu } from './shared-mui/components.js';
import { useTitleStyles } from './title-styles.js';
import type { DataUrl } from './data-hook-utils.js';

const useStyles = makeStyles()(theme => ({
  iconButton: {
    border: 'none',
    marginLeft: 0,
    background: 'none',
    color: theme.palette.primaryForeground,
    paddingLeft: '0.25em',
    paddingRight: '0.25em',
    borderRadius: '2px',
    '&:hover': {
      backgroundColor: theme.palette.primaryBackgroundLight,
    },
    '&:first-of-type': {
      marginLeft: '0.25em',
    },
    '&:last-child': {
      marginRight: '0.25em',
    },
    '& svg': {
      width: '0.7em',
      height: '0.7em',
      verticalAlign: 'middle',
      overflow: 'visible',
    },
  },
  downloadLink: {
    color: theme.palette.primaryForeground,
  },
  helpTextSpan: {
    maxWidth: '400px',
    padding: '5px 10px',
    display: 'inline-block',
    textAlign: 'justify',
    fontSize: '14px',
    backgroundColor: theme.palette.gridLayoutBackground,
    color: theme.palette.tooltipText,
    borderRadius: '8px',
    boxShadow: '0 0 10px rgba(0, 0, 0, 0.2)',
    border: '10px solid grey',
  },
  errorList: {
    width: '100%',
    maxWidth: 300,
    padding: '0 4px',
  },
  errorListAlert: {
    marginTop: '2px',
    marginBottom: '2px',
  },
  errorListItemText: {
    fontSize: '12px',
  },
}));

function SettingsIconWithArrow({ open }: { open: boolean }) {
  return (
    <>
      <SettingsIcon />
      {open ? <ArrowDropUpIcon /> : <ArrowDropDownIcon />}
    </>
  );
}

function PlotOptions(props: { options?: ReactNode }) {
  const { options } = props;
  const [open, setOpen] = useState(false);
  const { classes } = useStyles();

  const buttonIcon = useMemo(() => (<SettingsIconWithArrow open={open} />), [open]);
  return (options ? (
    <PopperMenu
      open={open}
      setOpen={setOpen}
      buttonIcon={buttonIcon}
      buttonClassName={classes.iconButton}
      placement="bottom-end"
      title="Plot Options"
      aria-label="Open plot options menu"
    >
      {options}
    </PopperMenu>
  ) : null);
}

function CloudDownloadIconWithArrow({ open }: { open: boolean }) {
  return (
    <>
      <CloudDownloadIcon />
      {open ? <ArrowDropUpIcon /> : <ArrowDropDownIcon />}
    </>
  );
}

function DownloadOptions(props: { urls?: DataUrl[] }) {
  const { urls } = props;
  const [open, setOpen] = useState(false);
  const { classes } = useStyles();
  const buttonIcon = useMemo(() => (<CloudDownloadIconWithArrow open={open} />), [open]);
  return (urls && urls.length ? (
    <PopperMenu
      open={open}
      setOpen={setOpen}
      buttonIcon={buttonIcon}
      buttonClassName={classes.iconButton}
      placement="bottom-end"
      title="Download Options"
      aria-label="Open download options menu"
    >
      {urls.map(({ url, name }) => (
        <MenuItem dense key={`${url}_${name}`} aria-label={`Click to download ${name}`}>
          <Link underline="always" href={url} target="_blank" rel="noopener" className={classes.downloadLink}>
            Download {name}
          </Link>
        </MenuItem>
      ))}
    </PopperMenu>
  ) : null);
}

function HelpButton(props: {
  helpText?: ReactNode;
  guideUrl?: string;
  helpComponent?: ComponentType | null;
}) {
  const { helpText, guideUrl, helpComponent: HelpComponent } = props;
  const [open, setOpen] = useState(false);
  const { classes } = useStyles();
  return (
    <PopperMenu
      open={open}
      setOpen={setOpen}
      buttonIcon={<HelpIcon />}
      buttonClassName={classes.iconButton}
      placement="bottom-end"
      title="Help Info"
      aria-label="Open help info"
      withPaper={false}
    >
      <span className={classes.helpTextSpan}>
        {HelpComponent ? <HelpComponent /> : helpText}
        {guideUrl ? (
          <IconButton
            component="a"
            href={guideUrl}
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            className={classes.iconButton}
            title="Open Navigation Guide"
            aria-label="Open navigation guide"
          >
            <MenuBookIcon />
          </IconButton>
        ) : null}
      </span>
    </PopperMenu>
  );
}

function ErrorInfo(props: { errors: Error[] }) {
  const { errors } = props;
  const [open, setOpen] = useState(false);
  const { classes } = useStyles();
  return (
    <PopperMenu
      open={open}
      setOpen={setOpen}
      buttonIcon={<WarningIcon color="error" />}
      buttonClassName={classes.iconButton}
      placement="bottom-end"
      title="View Errors"
      aria-label="Open error info"
    >
      <List className={classes.errorList}>
        {errors.map((error, index) => (
          <Alert
            // eslint-disable-next-line react/no-array-index-key
            key={`${index}-${error.name}-${error.message}`}
            severity="error"
            className={classes.errorListAlert}
            slots={{ message: 'span' }}
            slotProps={{ message: { className: classes.errorListItemText } }}
          >
            {error.name}: {error.message}
          </Alert>
        ))}
      </List>
    </PopperMenu>
  );
}

function ClosePaneButton(props: { removeGridComponent: () => void }) {
  const { removeGridComponent } = props;
  const { classes } = useStyles();
  return (
    <IconButton
      onClick={removeGridComponent}
      size="small"
      className={classes.iconButton}
      title="Close View"
      aria-label="Close panel button"
    >
      <CloseIcon />
    </IconButton>
  );
}

export type TitleInfoProps = {
  title?: ReactNode;
  info?: string;
  children?: ReactNode;
  isScroll?: boolean;
  isSpatial?: boolean;
  removeGridComponent?: (() => void) | null;
  urls?: DataUrl[];
  isReady?: boolean;
  options?: ReactNode;
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  helpText?: ReactNode;
  withPadding?: boolean;
  errors?: (Error | null | undefined)[];
  guideUrl?: string;
  spatialBackgroundTheme?: 'dark' | 'light';
  helpViewTypes?: PluginHelpViewType[];
  viewType?: string;
};

export function TitleInfo(props: TitleInfoProps) {
  const {
    title, info, children, isScroll, isSpatial, removeGridComponent, urls,
    isReady, options, closeButtonVisible = true, downloadButtonVisible = true,
    helpText, withPadding = true, errors: errorsProp, guideUrl,
    // 'dark' (default) or 'light'; only applies when isSpatial.
    spatialBackgroundTheme = 'dark',
    helpViewTypes,
    viewType,
  } = props;

  const errors = errorsProp?.filter((error): error is Error => Boolean(error));
  // Look up plugin help component for this view type
  const helpComponent = useMemo(() => {
    if (!helpViewTypes || !viewType) return null;
    return helpViewTypes.find(h => h.viewType === viewType)?.component ?? null;
  }, [helpViewTypes, viewType]);

  const { classes } = useTitleStyles();
  const hasInfoText = Boolean(info);

  return (
    // d-flex without wrapping div is not always full height; I don't understand the root cause.
    <>
      <div className={classes.title} role="banner">
        <div className={classes.titleLeft} role="heading" aria-level={1}>
          {title}
        </div>
        <div className={classes.titleButtons} role="toolbar" aria-label="Plot options and controls">
          <PlotOptions
            options={options}
          />
          {downloadButtonVisible ? (
            <DownloadOptions
              urls={urls}
            />
          ) : null}
          {Array.isArray(errors) && errors.length > 0 ? (
            <ErrorInfo
              errors={errors}
            />
          ) : null}
          {helpText || helpComponent ? (
            <HelpButton
              helpText={helpText}
              guideUrl={guideUrl}
              helpComponent={helpComponent}
            />
          ) : null}
          {closeButtonVisible && removeGridComponent ? (
            <ClosePaneButton
              removeGridComponent={removeGridComponent}
            />
          ) : null}
        </div>
      </div>
      <div
        className={clsx(
          TOOLTIP_ANCESTOR,
          classes.card,
          {
            [classes.scrollCard]: isScroll,
            [classes.spatialCard]: isSpatial && spatialBackgroundTheme !== 'light',
            [classes.spatialCardLight]: isSpatial && spatialBackgroundTheme === 'light',
            [classes.noScrollCard]: !isScroll && !isSpatial,
            [classes.noPaddingCard]: !withPadding,
            [classes.paddingCard]: withPadding,
            [classes.cardWithoutInfoText]: !hasInfoText,
          },
        )}
        aria-busy={!isReady}
        role="main"
      >
        { !isReady ? <LoadingIndicator /> : null }
        {children}
      </div>
      {hasInfoText ? (
        <div className={classes.infoText} title={info} role="note">
          {info}
        </div>
      ) : null}
    </>
    // "pl-2" only matters when the window is very narrow.
  );
}
