import React from 'react';
import { useColorMode } from '@docusaurus/theme-common';
import type { ComponentProps } from 'react';
import { Vitessce } from '@vitessce/all';

export default function ThemedVitessce(props: ComponentProps<typeof Vitessce>) {
  const { colorMode } = useColorMode();
  const isDarkTheme = (colorMode === 'dark');

  return (
    <>
      <Vitessce
        theme={isDarkTheme ? 'dark' : 'light2'}
        {...props}
      />
    </>
  );
}
