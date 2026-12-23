import React from 'react';
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';
import CodeBlock from '@theme/CodeBlock';

import styles from './styles.module.css';

function getJsonPrefix(fileType: string, fileName?: string) {
  const urlPart = fileName ? `,
  "url": "https://example.com/${fileName}"` : '';
  return `...,
{
  "fileType": "${fileType}"${urlPart}`;
}
const jsonSuffix = `
},
...`;

const jsPrefix = 'const vc = new VitessceConfig({ schemaVersion: "1.0.15", name: "My config" });';

function getJsSuffix(
  options: string | undefined, cv: string | undefined, fileConst: string, fileName?: string,
) {
  const cvPart = cv ? `,
    coordinationValues` : '';
  const optionsPart = options ? `,
    options` : '';
  const urlPart = fileName ? `,
    url: "https://example.com/${fileName}"` : '';
  return `
const dataset = vc
  .addDataset("My dataset")
  .addFile({
    fileType: ft.${fileConst}${urlPart}${cvPart}${optionsPart},
  });`;
}

function indentObject(obj: string) {
  return obj.split('\n').map((l, i) => (i > 0 ? `  ${l}` : l)).join('\n');
}

function jsonToJs(obj: string) {
  function replacer(_match: string, p1: string) {
    // p1 is non-digits
    return `${p1.substring(1, p1.length - 3)}: `;
  }
  return obj.split('\n').map(l => l.replace(/("[^\d]*": )/, replacer)).join('\n');
}

function formatJsonCv(obj?: string) {
  if (!obj) {
    return '';
  }
  return `,\n  "coordinationValues": ${indentObject(obj)}`;
}

function formatJsonOptions(obj?: string) {
  if (!obj) {
    return '';
  }
  return `,\n  "options": ${indentObject(obj.trim())}`;
}

function formatJsCv(obj?: string) {
  if (!obj) {
    return '';
  }
  return `
const coordinationValues = ${jsonToJs(obj)};`;
}

function formatJsOptions(obj?: string) {
  if (!obj) {
    return '';
  }
  return `
const options = ${jsonToJs(obj)};`;
}

export default function FileDefTabs(props: {
  fileName?: string;
  fileType: string;
  fileConst: string;
  /** JSON text. */
  options?: string;
  /** JSON text. */
  coordinationValues?: string;
}) {
  const {
    fileName,
    fileType,
    fileConst,
    options,
    coordinationValues,
  } = props;

  return (
    <>
      <div className={styles.viewConfigTabs}>
        <Tabs
          defaultValue="json"
          values={[
            { label: 'JSON file definition example', value: 'json' },
            { label: 'JS API example', value: 'js' },
          ]}
        >
          <TabItem value="json">
            <CodeBlock className="language-javascript">{getJsonPrefix(fileType, fileName) + formatJsonCv(coordinationValues) + formatJsonOptions(options) + jsonSuffix}</CodeBlock>
          </TabItem>
          <TabItem value="js">
            <CodeBlock className="language-javascript">{jsPrefix + formatJsCv(coordinationValues) + formatJsOptions(options) + getJsSuffix(options, coordinationValues, fileConst, fileName)}</CodeBlock>
          </TabItem>
        </Tabs>
      </div>
    </>
  );
}
