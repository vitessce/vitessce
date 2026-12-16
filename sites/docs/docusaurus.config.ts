import type { Config } from '@docusaurus/types';
import prismLightTheme from './src/pages/_prism-light-theme';
import prismDarkTheme from './src/pages/_prism-dark-theme';

const config: Config = {
  title: 'Vitessce',
  tagline: 'Visual integration tool for exploration of spatial single cell experiments',
  url: 'https://vitessce.io',
  baseUrl: process.env.VITESSCE_DOCS_BASE_URL || '/',
  // The links to the app (e.g. `/#?edit=true`) are reported as broken.
  onBrokenLinks: 'warn',
  favicon: 'img/favicon.ico',
  trailingSlash: true,
  organizationName: 'vitessce', // Usually your GitHub org/user name.
  projectName: 'vitessce', // Usually your repo name.
  future: {
    // Opt in to the Docusaurus v4 defaults, which include
    // building with Rspack and SWC (Docusaurus Faster).
    // Reference: https://docusaurus.io/docs/api/docusaurus-config#future
    v4: {
      removeLegacyPostBuildHeadAttribute: true,
      // Keep CSS cascade layers disabled: when enabled, the production build
      // boosts the specificity of the theme (Infima) CSS, which then overrides
      // our custom.css and CSS module styles (e.g., the primary color,
      // the highlighted code line colors, and paragraph margins).
      // Reference: https://github.com/vitessce/vitessce/issues/2792
      useCssCascadeLayers: false,
      siteStorageNamespacing: true,
      fasterByDefault: true,
      mdx1CompatDisabledByDefault: true,
    },
    faster: true,
  },
  themes: ['@docusaurus/theme-live-codeblock'],
  themeConfig: {
    colorMode: {
      defaultMode: 'light',
      respectPrefersColorScheme: true,
      disableSwitch: false,
    },
    prism: {
      additionalLanguages: ['bash', 'diff', 'json'],
      theme: prismLightTheme,
      darkTheme: prismDarkTheme,
    },
    algolia: {
      appId: 'VM9PGXT4A9',
      indexName: 'vitessce',
      apiKey: process.env.ALGOLIA_API_KEY || 'none',
      contextualSearch: true,
    },
    navbar: {
      title: 'Vitessce',
      logo: {
        href: '/',
        alt: 'Vitessce Logo',
        src: 'img/logo-v.png',
      },
      items: [
         {
          href: '/#?edit=true',
          label: 'App',
          position: 'left',
        },
        {
          to: 'examples',
          label: 'Examples',
          position: 'left',
        },
        {
          type: 'doc',
          docId: 'introduction',
          label: 'Docs',
          position: 'left',
        },
        /*{
          type: 'doc',
          docId: 'tutorials',
          label: 'Tutorials',
          position: 'left',
        },*/
        {
          href: 'https://python-docs.vitessce.io/',
          label: 'For Python',
          position: 'left',
        },
        {
          href: 'https://r-docs.vitessce.io/',
          label: 'For R',
          position: 'left',
        },
        {
          href: 'https://github.com/vitessce/easy_vitessce',
          label: 'EasyVitessce',
          position: 'left',
        },
        {
          type: 'doc',
          docId: 'feedback',
          label: 'Feedback',
          position: 'right',
        },
        {
          to: 'blog',
          label: 'Blog',
          position: 'right',
        },
        {
          href: 'https://ipa-reader.com/?text=v%C9%AAt-%C9%9Bs',
          position: 'right',
          className: 'header-pronunciation-link',
          'aria-label': 'Pronunciation',
        },
        {
          href: 'https://github.com/vitessce/',
          position: 'right',
          className: 'header-github-link',
          'aria-label': 'GitHub repository',
        },
        {
          type: 'search',
          position: 'right',
        },
      ],
    },
    footer: {
      links: [
        {
          title: 'Ecosystem',
          items: [
            {
              label: 'JavaScript',
              to: 'docs',
            },
            {
              label: 'Python',
              href: 'https://github.com/vitessce/vitessce-python',
            },
            {
              label: 'R',
              href: 'https://github.com/vitessce/vitessceR',
            },
          ],
        },
        {
          title: 'Built with',
          items: [
            {
              label: 'Viv',
              href: 'http://viv.gehlenborglab.org/',
            },
            {
              label: 'HiGlass',
              href: 'http://higlass.io',
            },
          ],
        },
      ],
    },
  },
  presets: [
    [
      '@docusaurus/preset-classic',
      {
        docs: {
          sidebarPath: './sidebars.ts',
          editUrl: 'https://github.com/vitessce/vitessce/edit/main/sites/docs/',
          showLastUpdateTime: false,
        },
        blog: {
          showReadingTime: true,
        },
        theme: {
          customCss: [
            './src/css/custom.css',
          ],
        },
        gtag: {
          trackingID: 'G-HB3MZQWHP5',
        },
      },
    ],
  ],
  plugins: [
    './plugins/vitessce-plugin',
  ],
};

export default config;
