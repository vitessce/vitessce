import React, { useEffect, useState } from 'react';
import clsx from 'clsx';
import { useColorMode } from '@docusaurus/theme-common';
import { Highlight } from 'prism-react-renderer';
import { getHighlightTheme } from './_highlight-theme.js';
import { JSON_TRANSLATION_KEY } from './_editor-utils.js';

import styles from './styles.module.css';

export default function JsonHighlight(props: { json: unknown }) {
  const { json } = props;
  const { colorMode } = useColorMode();
  const isDarkTheme = (colorMode === 'dark');
  const highlightTheme = getHighlightTheme(isDarkTheme);
  const [showCopied, setShowCopied] = useState(false);

  const jsonCode = JSON.stringify(json, null, 2);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(jsonCode);
    setShowCopied(true);
    setTimeout(() => setShowCopied(false), 2000);
  };

  useEffect(() => {
    // Put the current translation on the window for easy retrieval.
    // There is probably a cleaner way to do this.
    window[JSON_TRANSLATION_KEY] = jsonCode;
  });

  // Adapted from https://github.com/FormidableLabs/prism-react-renderer/blob/master/README.md#usage
  return (
    <Highlight code={jsonCode} language="json" theme={highlightTheme}>
      {({
        className, style, tokens, getLineProps, getTokenProps,
      }) => (
        <div className={styles.copyButtonContainer}>
          <pre className={clsx(className, styles.viewConfigPreviewJSCode)} style={style}>
            {tokens.map((line, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <div key={i} {...getLineProps({ line })}>
                {line.map((token, key) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <span key={key} {...getTokenProps({ token })} />
                ))}
              </div>
            ))}
          </pre>
          <button
            type="button"
            aria-label="Copy code to clipboard"
            className={styles.copyButton}
            onClick={handleCopyCode}
          >
            {showCopied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
    </Highlight>
  );
}
