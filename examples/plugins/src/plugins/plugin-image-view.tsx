/* eslint-disable react/button-has-type */
/* eslint-disable react-refresh/only-export-components */
import React from 'react';
import type { ComponentType } from 'react';
import {
  TitleInfo,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import {
  PluginViewType,
} from '@vitessce/plugins';

type PluginImageViewSubscriberProps = ViewProps & {
  title?: string;
  imgSrc?: string;
  imgAlt?: string;
};

function PluginImageViewSubscriber(props: PluginImageViewSubscriberProps) {
  const {
    removeGridComponent,
    title = 'Figure',
    imgSrc,
    imgAlt,
  } = props;

  return (
    <TitleInfo
      title={title}
      removeGridComponent={removeGridComponent}
      isReady
    >
      <img src={imgSrc} alt={imgAlt} />
    </TitleInfo>
  );
}

export const pluginImageViewProps = {
  pluginViewTypes: [
    new PluginViewType(
      'staticImage',
      // VitS provides the view props.
      PluginImageViewSubscriber as ComponentType,
      [],
    ),
  ],
};

// Use the plugin view in the configuration.
export const pluginImageView = {
  name: 'Test plugin image view',
  version: '1.0.9',
  description: 'Demonstration of a basic plugin view implementation.',
  datasets: [],
  initStrategy: 'auto',
  coordinationSpace: {
  },
  layout: [
    {
      component: 'staticImage',
      props: {
        imgSrc: 'http://localhost:8000/test.png',
      },
      x: 0,
      y: 0,
      w: 6,
      h: 6,
    },
  ],
};
