/* eslint-disable global-require, @typescript-eslint/no-require-imports */
import React from 'react';
import Layout from '@theme/Layout';
import BrowserOnly from '@docusaurus/BrowserOnly';
import { PageMetadata } from '@docusaurus/theme-common';

// Reference: https://github.com/mac-s-g/react-json-view/issues/121#issuecomment-670431408
export default function WrappedDemos() {
  return (
    <Layout
      title="Examples"
      description="Interactive demonstrations of Vitessce across spatial biology, multi-omics, and 3D tissue visualization datasets."
    >
      <PageMetadata image="http://beta.vitessce.io/img/logo-card.png" />
      <BrowserOnly>
        {() => {
          const Demos = require('./_Demos.js').default;
          return (
            <Demos />
          );
        }}
      </BrowserOnly>
    </Layout>
  );
}
