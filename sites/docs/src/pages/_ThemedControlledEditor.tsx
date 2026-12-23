import React from 'react';
// Loads Monaco from a CDN (jsDelivr) on first use, so it needs no bundler configuration.
// Reference: https://github.com/suren-atoyan/monaco-react#loader-config
import Editor from '@monaco-editor/react';
import type { BeforeMount, OnMount } from '@monaco-editor/react';
import { useColorMode } from '@docusaurus/theme-common';

const beforeMount: BeforeMount = (monaco) => {
  // We want to use custom syntax highlighting themes
  // which match closest to our custom Prism highlighting theme,
  // but the built-in JS tokenizer for Monaco is very coarse.

  // References:
  // - https://microsoft.github.io/monaco-editor/monarch.html
  // - https://github.com/microsoft/monaco-editor/blob/ae158a25246af016a0c56e2b47df83bd4b1c2426/src/basic-languages/typescript/typescript.ts#L224
  // - https://github.com/microsoft/monaco-editor/blob/ae158a25246af016a0c56e2b47df83bd4b1c2426/src/language/json/tokenization.ts#L24
  monaco.editor.defineTheme('custom-dark', {
    colors: {},
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'identifier', foreground: '9cdcfe' },
      { token: 'keyword', foreground: '569cd6' },
    ],
  });
  monaco.editor.defineTheme('custom-light', {
    colors: {},
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'string.key.json', foreground: '36acaa' },
      { token: 'string.value.json', foreground: 'e3116c' },
      { token: 'delimiter.bracket.json', foreground: '393A34' },
      { token: 'delimiter.array.json', foreground: '393A34' },
      { token: 'delimiter.colon.json', foreground: '393A34' },
      { token: 'delimiter.comma.json', foreground: '393A34' },
      { token: 'string', foreground: 'e3116c' },
      { token: 'keyword', foreground: '00009f' },
      { token: 'identifier', foreground: '36acaa' },
      { token: 'type.identifier', foreground: '393A34' },
      { token: 'comment', foreground: '999988' },
      { token: 'number', foreground: '36acaa' },
    ],
  });
};

const onMount: OnMount = (editor) => {
  editor.focus();
};

function ThemedControlledEditor(props: {
  value: string;
  onChange: (value: string) => void;
  language: string;
}) {
  const { value, onChange, language } = props;
  const { colorMode } = useColorMode();
  const isDarkTheme = (colorMode === 'dark');
  return (
    <Editor
      value={value}
      // Called with (value, event); pass only the value.
      onChange={newValue => onChange(newValue ?? '')}
      language={language}
      beforeMount={beforeMount}
      onMount={onMount}
      theme={(isDarkTheme ? 'custom-dark' : 'custom-light')}
      height="60vh"
      options={{
        automaticLayout: true,
        fontSize: 14,
        minimap: {
          enabled: false,
        },
        contextmenu: false,
      }}
    />
  );
}

export default ThemedControlledEditor;
