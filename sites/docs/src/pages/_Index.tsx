/* eslint-disable no-nested-ternary */
/* eslint-disable no-console */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { ComponentType } from 'react';
import clsx from 'clsx';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { configs, configPages } from '@vitessce/example-configs';
import { fetchConfigFromGist } from '@vitessce/config';
import { useHashParam, useSetHashParams } from './_use-hash-param.js';
import Home from './_Home.js';
import DemoHeader from './_DemoHeader.js';
import ThemedVitessce from './_ThemedVitessce.js';
import ViewConfigEditor from './_ViewConfigEditor.js';
import type { EditorError } from './_ViewConfigEditor.js';
import { baseJs, baseJson } from './_live-editor-examples.js';

type DemoConfig = Record<string, unknown> & { name?: string; description?: string };

const configsById: Record<string, DemoConfig> = configs;
const pagesById: Record<string, ComponentType> = configPages;

// TODO: remove this when ThreeJS-based XR spatial view is on main branch.
const betaXrKeys = [
  'Figure3a_blood_vessel',
  'Figure3d_tumor_cytoskeleton',
  'Figure6n_cell_community',
];
// End TODO

// TODO: temporary until paper reviews are complete.
const betaMrKeys = [
  'D1',
  'D2',
  '123',
];
// End TODO

function logConfigUpgrade(prevConfig: { version?: string }, nextConfig: { version?: string }) {
  // eslint-disable-next-line no-console
  console.log(`Upgrade view config schema from ${prevConfig.version} to ${nextConfig.version}`);
  // eslint-disable-next-line no-console
  console.log(prevConfig);
  // eslint-disable-next-line no-console
  console.log(nextConfig);
}

function AppStyles(props: { dimNavbar?: boolean }) {
  const {
    dimNavbar = false,
  } = props;
  return (
    <style>{`
        .navbar__brand + a.navbar__item.navbar__link {
          color: var(--ifm-navbar-link-hover-color);
          text-decoration: none;
        }
        ${dimNavbar ? (`
        .footer {
          display: none;
        }
        .navbar__item, .DocSearch-Button {
          opacity: 0.2;
          transition: opacity 0.25s;
        }
        .navbar:hover .navbar__item, .navbar:hover .DocSearch-Button {
          opacity: 1;
        }
        `) : ''}
      `}
    </style>
  );
}

function DemoStyles() {
  return (
    <style>{`
         .navbar__brand + a.navbar__item.navbar__link + a.navbar__item.navbar__link {
            color: var(--ifm-navbar-link-hover-color);
            text-decoration: none;
          }
      `}
    </style>
  );
}

function IndexWithHashParams() {
  const setHashParams = useSetHashParams();
  const [wsCode] = useHashParam('code', undefined, 'string');
  const [demo] = useHashParam('dataset', undefined, 'string');
  const [debug] = useHashParam('debug', false, 'boolean');
  const [url] = useHashParam('url', undefined, 'string');
  const [gist] = useHashParam('gist', undefined, 'string');
  const [edit] = useHashParam('edit', false, 'boolean');
  const [isExpandedFromUrl] = useHashParam('expand', false, 'boolean');
  const [pageMode] = useHashParam('pageMode', false, 'boolean');

  const [error, setError] = useState<EditorError>(null);
  const [loading, setLoading] = useState(true);
  const [validConfig, setValidConfig] = useState<Record<string, unknown> | null>(null);

  const [pendingJson, setPendingJson] = useState(baseJson);
  const [pendingJs, setPendingJs] = useState(baseJs);

  // Holds the most recent view config emitted by Vitessce's onConfigChange,
  const liveConfigRef = useRef<unknown>(null);

  // Capture every live view config update without causing a re-render.
  const handleConfigChange = useCallback((nextConfig: unknown) => {
    liveConfigRef.current = nextConfig;
    if (debug) {
      // eslint-disable-next-line no-console
      console.log(nextConfig);
    }
  }, [debug]);

  // When a genuinely new base config is loaded (new url/demo/validConfig),
  // discard any live state captured from the previous visualization so it
  // cannot leak into the next one.
  useEffect(() => {
    liveConfigRef.current = null;
  }, [validConfig]);

  function clearConfigs() {
    setValidConfig(null);
    setPendingJson(baseJson);
    setPendingJs(baseJs);
  }

  const isDemo = demo && Object.keys(configs).includes(demo);

  // TODO: remove this when ThreeJS-based XR spatial view is on main branch.
  const isBetaXrDemo = demo && betaXrKeys.includes(demo);
  const isBetaMrDemo = demo && betaMrKeys.includes(demo);
  // End TODO

  // Initialize to collapsed if this is a demo.
  // Otherwise, initialize to expanded.
  const [isExpanded, setIsExpanded] = useState(isExpandedFromUrl);

  useEffect(() => {
    if (!isExpandedFromUrl) {
      setIsExpanded(!isDemo);
    }
  }, [isDemo]);

  // TODO: remove this useEffect when ThreeJS-based XR spatial view is on main branch.
  useEffect(() => {
    if (isBetaXrDemo) {
      window.location.href = `http://beta-3d.vitessce.io/?dataset=${demo}`;
    }
  }, [isBetaXrDemo]);
  // End TODO

  // TODO: remove this useEffect when ThreeJS-based XR spatial view is on main branch.
  useEffect(() => {
    if (isBetaMrDemo) {
      if (wsCode) {
        window.location.href = `http://beta-mr.vitessce.io/?dataset=${demo}&code=${wsCode}&ws=true&send=true`;
      }
    }
  }, [isBetaMrDemo, wsCode]);
  // End TODO

  useEffect(() => {
    window.dispatchEvent(new Event('resize'));
  }, [isExpanded]);

  useEffect(() => {
    let unmounted = false;
    async function processParams() {
      if (url) {
        setLoading(true);
        try {
          const response = await fetch(url);
          if (unmounted) {
            return;
          }
          if (response.ok) {
            const responseText = await response.text();
            if (unmounted) {
              return;
            }
            if (edit) {
              // User wants to edit the URL-based config.
              try {
                const responseJson = JSON.parse(responseText);
                setPendingJson(JSON.stringify(responseJson, null, 2));
              } catch (e) {
                // However, this may be an invalid JSON object
                // so we can just let the user edit the unformatted string.
                setPendingJson(responseText);
              }
              setError(null);
            } else {
              try {
                const responseJson = JSON.parse(responseText);
                setValidConfig(responseJson);
              } catch (e) {
                setError({
                  title: 'Error parsing JSON',
                  message: 'Error executing JSON.parse',
                });
              }
            }
            setLoading(false);
          } else {
            setError({
              title: 'Fetch response not OK',
              message: response.statusText,
            });
            setLoading(false);
            clearConfigs();
          }
        } catch (e) {
          setError({
            title: 'Fetch error',
            message: e instanceof Error ? e.message : String(e),
          });
          setLoading(false);
          clearConfigs();
        }
      } else if (gist) {
        setLoading(true);
        try {
          const gistResult = await fetchConfigFromGist(gist);
          if (unmounted) {
            return;
          }
          const responseText = gistResult.configContents ?? '';
          if (edit) {
            // User wants to edit the URL-based config.
            try {
              const responseJson = JSON.parse(responseText);
              setPendingJson(JSON.stringify(responseJson, null, 2));
            } catch (e) {
              // However, this may be an invalid JSON object
              // so we can just let the user edit the unformatted string.
              setPendingJson(responseText);
            }
            setError(null);
          } else {
            try {
              const responseJson = JSON.parse(responseText);
              setValidConfig(responseJson);
            } catch (e) {
              setError({
                title: 'Error parsing JSON',
                message: 'Error executing JSON.parse',
              });
            }
          }
          setLoading(false);
        } catch (e) {
          console.log(e);
          setError({
            title: 'Fetch error',
            message: e instanceof Error ? e.message : String(e),
          });
          setLoading(false);
          clearConfigs();
        }
      } else if (demo && configsById[demo]) {
        setValidConfig(configsById[demo]);
        setPendingJson(JSON.stringify(configsById[demo], null, 2));
        setError(null);
        setLoading(false);
      } else {
        setError(null);
        setLoading(false);
        clearConfigs();
      }
    }
    processParams();
    return () => {
      unmounted = true;
    };
  }, [edit, url, demo, gist]);

  // Open the editor. When `useLiveConfig` is true (the default), prefer the
  // live config reflecting the user's current interactions (gene selections,
  // spatial pan/zoom, etc.). When false, edit the original config as it was
  // loaded, discarding any live interaction state.
  function handleEdit(useLiveConfig = true) {
    const configToEdit = (useLiveConfig && liveConfigRef.current) || validConfig;
    setHashParams({
      dataset: undefined,
      url: `data:,${encodeURIComponent(JSON.stringify(configToEdit))}`,
      edit: true,
    });
  }

  function setUrlFromEditor(nextUrl: string | undefined) {
    setHashParams({
      dataset: undefined,
      url: nextUrl,
      edit: false,
    });
  }

  // PageMode
  const PageComponent = isDemo ? pagesById[demo] : null;

  return (edit ? (
    <>
      <AppStyles />
      <ViewConfigEditor
        pendingJson={pendingJson}
        setPendingJson={setPendingJson}
        pendingJs={pendingJs}
        setPendingJs={setPendingJs}
        error={error}
        setError={setError}
        loading={loading}
        setUrl={setUrlFromEditor}
      />
    </>
  ) : validConfig ? (
    <div>
      {isDemo && !pageMode ? (
        <div className={clsx('demo-header', { 'vitessce-expanded': isExpanded })}>
          <DemoStyles />
          <DemoHeader
            demo={demo}
            config={configsById[demo]}
          />
        </div>
      ) : (
        <AppStyles dimNavbar />
      )}
      <div className={clsx('vitessce-and-toolbar', { 'vitessce-expanded': isExpanded, 'vitessce-page': pageMode })}>
        {!pageMode ? (
          <div className={clsx('vitessce-toolbar', { 'vitessce-expanded': isExpanded })}>
            <div className={clsx('vitessce-toolbar-buttons', { 'vitessce-expanded': isExpanded })}>
              {isDemo ? (
                <button
                  type="button"
                  onClick={() => setIsExpanded(prev => !prev)}
                >
                  { isExpanded ? 'Collapse' : 'Expand' }
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => handleEdit(true)}
                title="Edit the configuration reflecting the current interactions (gene selections, pan/zoom, etc.)"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => handleEdit(false)}
                title="Edit the original configuration as it was initially loaded"
              >
                Edit original
              </button>
            </div>
          </div>
        ) : null}
        <main className={clsx('vitessce-app', { 'vitessce-expanded': isExpanded, 'vitessce-page': pageMode })}>
          {pageMode ? (
            <style>{`
              #root .vitessce-container {
                height: max(100%,100vh);
                width: 100%;
                overflow: hidden;
              }
                .navbar--fixed-top {
                  position: relative;
                }
              `}
            </style>
          ) : null}
          <ThemedVitessce
            validateOnConfigChange={debug}
            onConfigChange={handleConfigChange}
            onConfigUpgrade={debug ? logConfigUpgrade : undefined}
            config={validConfig}
            handleEdit={handleEdit}
            height={isExpanded ? undefined : 800}
            pageMode={pageMode}
          >
            {pageMode && PageComponent ? (<PageComponent />) : null}
          </ThemedVitessce>
        </main>
      </div>
    </div>
  ) : (!loading ? (
    <Home />
  ) : (
    <p>Loading...</p>
  )));
}

export default function Index() {
  // Determine whether query parameters were used.
  // If so, redirect to the hash parameter equivalent.
  // Reference: https://github.com/vitessce/vitessce/pull/810#discussion_r745842290
  const baseUrl = useBaseUrl('/#?');
  const searchParams = new URLSearchParams(window.location.search);
  const demo = searchParams.get('dataset');
  const wsCode = searchParams.get('code');
  const url = searchParams.get('url');
  const gist = searchParams.get('gist');

  useEffect(() => {
    const hasQueryParams = demo || url || gist;
    if (hasQueryParams) {
      const params = (demo ? `dataset=${demo}${(wsCode ? `&code=${wsCode}` : '')}` : (gist ? `gist=${gist}` : `url=${url}`));
      window.location.href = baseUrl + params;
    }
  }, [baseUrl, demo, url, gist]);

  return (<IndexWithHashParams />);
}
