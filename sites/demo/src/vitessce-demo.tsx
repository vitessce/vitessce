/* eslint-disable no-console */
import React, {
  useEffect, useRef, useState, useMemo,
  useCallback,
} from 'react';
import type { ComponentProps, ComponentType } from 'react';
import {
  Vitessce,
  hasAnnotationControllerView,
  addAnnotationControllerView,
  removeAnnotationControllerView,
  hasAnyAnnotationStory,
  enableAnnotationEditing,
  disableAnnotationEditing,
} from 'vitessce';
import { UncontrolledComparative } from '@vitessce/comparative';
import { DEFAULT_LOG_LEVEL, LogLevel } from '@vitessce/globals';
import { fetchConfigFromGist } from '@vitessce/config';
import { getConfig, listConfigs, getPlugins, getStores, getPage } from './api.js';
import { Welcome } from './welcome.js';
import { Warning } from './warning.js';

import './index.scss';

type VitessceProps = ComponentProps<typeof Vitessce>;

function AwaitResponse(props: { response: Promise<ComponentType>; theme: string }) {
  const {
    response,
    theme,
  } = props;
  const [isLoading, setIsLoading] = useState(true);
  const responseRef = useRef<ComponentType | null>(null);
  useEffect(() => {
    response.then((c) => {
      responseRef.current = c;
      setIsLoading(false);
    });
  }, [response]);
  return (!isLoading && responseRef.current ? React.createElement(responseRef.current) : <Warning title="Loading..." theme={theme} />);
}

function preformattedDetails(response: Response) {
  return `
    ok: ${response.ok}
    status: ${response.status}
    statusText: ${response.statusText}
    redirected: ${response.redirected}
    type: ${response.type}
    url: ${response.url}`; // TODO: headers
}

function logConfigUpgrade(prevConfig: { version?: string }, nextConfig: { version?: string }) {
  // eslint-disable-next-line no-console
  console.log(`Upgrade view config schema from ${prevConfig.version} to ${nextConfig.version}`);
  // eslint-disable-next-line no-console
  console.log(prevConfig);
  // eslint-disable-next-line no-console
  console.log(nextConfig);
}

function tryConfigText(configText: string, theme: string, debug: boolean) {
  try {
    const config = JSON.parse(configText);
    return Promise.resolve(() => (
      <Vitessce
        config={config}
        theme={theme}
        onConfigChange={debug ? console.log : undefined}
        onConfigUpgrade={debug ? logConfigUpgrade : undefined}
        validateOnConfigChange={debug}
      />
    ));
  } catch (e) {
    return Promise.resolve(() => (
      <Warning
        title="Error parsing JSON"
        preformatted="Error parsing config JSON."
        unformatted={`${e instanceof Error ? e.message : String(e)}: ${configText}`}
        theme={theme}
      />
    ));
  }
}

function checkResponse(response: Response, theme: string, debug: boolean) {
  if (!response.ok) {
    return Promise.resolve(
      () => (
        <Warning
          title="Fetch response not OK"
          preformatted={preformattedDetails(response)}
          theme={theme}
        />
      ),
    );
  }
  return response.text().then(text => tryConfigText(text, theme, debug));
}

/**
 * Use the theme provided if it is valid, otherwise fall back to the 'dark' theme.
 * @param theme A potentially invalid theme name.
 * @returns A valid theme name.
 */
function validateTheme(theme: string | null): string {
  return (theme && ['light', 'dark', 'light2'].includes(theme) ? theme : 'dark');
}

/**
 * Use the logLevel provided if it is valid, otherwise fall back to 'trace'
 * @param logLevel A potentially invalid value.
 * @returns .
 */
function validateLogLevel(logLevel: string | null): string {
  const upperLogLevel = logLevel?.toUpperCase();
  const match = Object.entries(LogLevel).find(([key]) => key === upperLogLevel);
  return match ? match[1] : DEFAULT_LOG_LEVEL;
}

function AnnotatableVitessce(props: VitessceProps) {
  const {
    config: initialConfig,
  } = props;

  const [config, setConfig] = useState(initialConfig);
  const [areAnnotationsEditable, setAreAnnotationsEditable] = useState(false);

  const handleAnnotating = useCallback(() => {
    const configWithController = hasAnnotationControllerView(config)
      ? config
      : addAnnotationControllerView(config, { closeButtonVisible: false });
    const nextConfig = enableAnnotationEditing(configWithController);
    // Set a new uid so that Vitessce detects the updated config.
    setConfig({ ...nextConfig, uid: `annotating-${Date.now()}` });
    setAreAnnotationsEditable(true);
  }, [config]);

  const handleEditing = useCallback(() => {
    let nextConfig = config;
    if (hasAnnotationControllerView(nextConfig)) {
      nextConfig = disableAnnotationEditing(nextConfig);
      if (!hasAnyAnnotationStory(nextConfig)) {
        nextConfig = removeAnnotationControllerView(nextConfig);
      }
    }
    if (nextConfig !== config) {
      // Set a new uid so that Vitessce detects the updated config.
      setConfig({ ...nextConfig, uid: `editing-${Date.now()}` });
    }
    setAreAnnotationsEditable(false);
  }, [config]);

  return (
    <>
      <Vitessce
        {...props}
        config={config}
        onConfigChange={setConfig}
        remountOnUidChange={false}
        areAnnotationsEditable={areAnnotationsEditable}
      />
      <button type="button" onClick={handleAnnotating}>Annotating</button>
      <button type="button" onClick={handleEditing}>Editing</button>
    </>
  );
}

export function VitessceDemo() {
  const result = useMemo(() => {
    const { rowHeight = null } = {};
    const urlParams = new URLSearchParams(window.location.search);
    const datasetId = urlParams.get('dataset');
    const isComparative = urlParams.get('comparative') === 'true';
    const debug = urlParams.get('debug') === 'true';
    const datasetUrl = urlParams.get('url');
    const datasetGist = urlParams.get('gist');
    const showAll = urlParams.get('show') === 'all';
    const theme = validateTheme(urlParams.get('theme'));
    const isBounded = urlParams.get('isBounded') === 'true';
    const strictMode = urlParams.get('strictMode') === 'true';
    const pageMode = urlParams.get('pageMode') === 'true';
    const debugMode = urlParams.get('debugMode')?.toLowerCase() === 'true';
    const logLevel = validateLogLevel(urlParams.get('logLevel'));
    // When isAnnotating is true, we "simulate" the usage of the cvh-utils
    // functions by rendering a toggle between "Editing" and "Annotating" modes,
    // which use the functions in cvh-utils.
    const isAnnotating = urlParams.get('isAnnotating') === 'true';

    const ContainerComponent = strictMode ? React.StrictMode : React.Fragment;

    if (isComparative) {
      return (
        <ContainerComponent>
          {!pageMode ? (
            <style>{`
            #root .vitessce-container {
              height: max(100%,100vh);
              width: 100%;
              overflow: hidden;
            }
            `}
            </style>
          ) : null}
          <UncontrolledComparative
            singleCellDatasetUrl="https://data-2.vitessce.io/kpmp-atlas-v2/sc-rna-seq/processed/kpmp-aug-2026.adata.zarr"
            singleNucleusDatasetUrl="https://data-2.vitessce.io/kpmp-atlas-v2/sn-rna-seq/processed/kpmp-june-2026.adata.zarr"
          />
        </ContainerComponent>
      );
    }

    if (datasetId) {
      const config = getConfig(datasetId);
      if (!config) {
        // Without this, Vitessce reports a misleading config validation error.
        const matchingIds = listConfigs(true)
          .map(({ id }) => id)
          .filter(id => id.includes(datasetId));
        return (
          <Warning
            title={`No demo named "${datasetId}"`}
            preformatted={matchingIds.length ? 'Demos with similar names:' : null}
            unformatted={(
              <ul>
                {matchingIds.map(id => (
                  <li key={id}><a href={`?dataset=${id}&theme=${theme}`}>{id}</a></li>
                ))}
                <li><a href={`?show=all&theme=${theme}`}>All demos</a></li>
              </ul>
            )}
            theme={theme}
          />
        );
      }
      const pluginProps = getPlugins(datasetId);
      const stores = getStores(datasetId);
      const PageComponent = getPage(datasetId);
      return (
        <ContainerComponent>
          {!pageMode ? (
            <style>{`
            #root .vitessce-container {
              height: max(100%,100vh);
              width: 100%;
              overflow: hidden;
            }
            `}
            </style>
          ) : null}
          {isAnnotating ? (
            <AnnotatableVitessce
              config={config}
              rowHeight={rowHeight}
              theme={theme}
              isBounded={isBounded}
              stores={stores}
              {...pluginProps}
              debugMode={debugMode}
              logLevel={logLevel}
            />
          ) : (
            <Vitessce
              config={config}
              rowHeight={rowHeight}
              theme={theme}
              onConfigChange={debug ? console.log : undefined}
              onConfigUpgrade={debug ? logConfigUpgrade : undefined}
              validateOnConfigChange={debug}
              isBounded={isBounded}
              stores={stores}
              {...pluginProps}
              pageMode={pageMode}
              debugMode={debugMode}
              logLevel={logLevel}
            >
              {pageMode && PageComponent ? <PageComponent /> : null}
            </Vitessce>
          )}
        </ContainerComponent>
      );
    }
    if (datasetUrl || datasetGist) {
      const responsePromise = (
        datasetUrl
          ? fetch(datasetUrl)
            .then(response => checkResponse(response, theme, debug))
          : fetchConfigFromGist(datasetGist ?? '')
            .then(gistResult => tryConfigText(gistResult.configContents ?? '', theme, debug))
      ).catch(error => Promise.resolve(() => (
        <Warning
          title="Error fetching"
          unformatted={error.message}
          theme={theme}
        />
      )));
      return (
        <ContainerComponent>
          {!pageMode ? (
            <style>{`
            #root .vitessce-container {
              height: max(100%,100vh);
              width: 100%;
              overflow: hidden;
            }
            `}
            </style>
          ) : null}
          <AwaitResponse response={responsePromise} theme={theme} />
        </ContainerComponent>
      );
    }
    const configs = listConfigs(showAll);
    return (<Welcome configs={configs} theme={theme} />);
  }, [window.location.search]);
  return (
    <>
      <style>{`
      html, body {
        height: 100%;
      }
      body {
        display: flex;
        flex-direction: column;
      }
      #root {
        flex: 1;
      }
      #root .welcome-container {
        font-family: -apple-system, 'Helvetica Neue', Arial, sans-serif;
        height: max(100%, 100vh);
        width: 100%;
        overflow: scroll;
        background-color: #333333;
      }
      `}
      </style>
      {result}
    </>
  );
}
