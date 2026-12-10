import React, { useState, useEffect, useRef } from 'react';
import clsx from 'clsx';
import useBaseUrl from '@docusaurus/useBaseUrl';
import { useColorMode } from '@docusaurus/theme-common';

import { EXAMPLE_SECTIONS, getPillsByConfigKey } from './_example-sections.js';
import styles from './styles.module.css';

const pillsByConfigKey = getPillsByConfigKey(EXAMPLE_SECTIONS);

function ExampleCard({ configKey, config, baseUrl, theme }) {
  const imgSrc = useBaseUrl(`/img/examples/${theme}/${configKey}.png`);
  const pills = pillsByConfigKey[configKey] || [];

  return (
    <a href={`${baseUrl}${configKey}`} className={styles.exampleCard}>
      <img
        src={imgSrc}
        alt={config.name}
        className={styles.exampleCardImage}
        loading="lazy"
      />
      <div className={styles.exampleCardBody}>
        <h3 className={styles.exampleCardTitle}>{config.name}</h3>
        <p className={styles.exampleCardDescription}>{config.description}</p>
        <div className={styles.exampleCardTags}>
          {pills.map(pill => (
            <span
              key={pill.label}
              className={clsx(styles.exampleCardPill, styles[pill.className])}
            >
              {pill.label}
            </span>
          ))}
        </div>
      </div>
    </a>
  );
}

// Compact, horizontal card used on the sectioned Examples page.
// Config names follow the format
// "{Technology} {Species} {tissue/organ} ({HuBMAP ID or Last et al., Journal YYYY})".
// Within a technology group, the technology repeats the group heading, so strip it.
// Only strip when the remainder starts a new part of the title (a capitalized
// species or the parenthetical), so that e.g. "10x Genomics Visium + Xenium ..."
// is left intact within the "10x Genomics Visium" group.
function getTitleWithoutPrefix(name, prefix) {
  if (!prefix || !name.startsWith(`${prefix} `)) {
    return name;
  }
  const remainder = name.slice(prefix.length + 1);
  return /^[A-Z(]/.test(remainder) ? remainder : name;
}

function CompactExampleCard({ configKey, config, baseUrl, theme, titlePrefix }) {
  const imgSrc = useBaseUrl(`/img/examples/${theme}/${configKey}.png`);
  const pills = pillsByConfigKey[configKey] || [];
  const imgRef = useRef(null);
  const [hasImageError, setHasImageError] = useState(false);

  useEffect(() => {
    setHasImageError(false);
    // The image may have failed to load before hydration, in which case
    // the onError handler below would not have been called.
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setHasImageError(true);
    }
  }, [imgSrc]);

  return (
    <a
      href={`${baseUrl}${configKey}`}
      className={styles.compactCard}
    >
      {hasImageError ? (
        <span className={clsx(styles.compactCardImage, styles.compactCardImagePlaceholder)}>
          Preview coming soon
        </span>
      ) : (
        <img
          ref={imgRef}
          src={imgSrc}
          alt=""
          className={styles.compactCardImage}
          loading="lazy"
          onError={() => setHasImageError(true)}
        />
      )}
      <div className={styles.compactCardBody}>
        <span className={styles.compactCardTitle}>
          {getTitleWithoutPrefix(config.name, titlePrefix)}
        </span>
        {pills.length > 0 && (
          <span className={styles.compactCardTags}>
            {pills.map(pill => (
              <span
                key={pill.label}
                className={clsx(
                  styles.exampleCardPill,
                  styles.compactCardPill,
                  styles[pill.className],
                )}
              >
                {pill.label}
              </span>
            ))}
          </span>
        )}
      </div>
    </a>
  );
}

// Only keep keys whose config is part of @vitessce/example-configs.
function getAvailableKeys(configKeys, configs) {
  return (configKeys || []).filter(configKey => configs[configKey]);
}

function ExampleGrid({ configKeys, configs, baseUrl, theme, isSmall = false, isCompact = false }) {
  const CardComponent = isCompact ? CompactExampleCard : ExampleCard;
  return (
    <div
      className={clsx({
        [styles.examplesGrid]: !isCompact,
        [styles.examplesGridSmall]: isSmall,
        [styles.compactGrid]: isCompact,
      })}
    >
      {getAvailableKeys(configKeys, configs).map(configKey => (
        <CardComponent
          key={configKey}
          configKey={configKey}
          config={configs[configKey]}
          baseUrl={baseUrl}
          theme={theme}
        />
      ))}
    </div>
  );
}

function ExamplesTableOfContents() {
  return (
    <nav className={styles.examplesToc} aria-label="Example categories">
      {EXAMPLE_SECTIONS.map(section => (
        <div key={section.id} className={styles.examplesTocSection}>
          <a href={`#${section.id}`} className={styles.examplesTocSectionLink}>
            {section.title}
          </a>
          <ul className={styles.examplesTocList}>
            {section.subsections.map(subsection => (
              <li key={subsection.id}>
                <a href={`#${subsection.id}`}>{subsection.title}</a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

// Card for a subsection link (to the app or docs) rather than an example config.
function LinkCard({ link }) {
  // useBaseUrl leaves absolute URLs unchanged and prefixes site-relative paths.
  const href = useBaseUrl(link.href);
  const isExternal = /^https?:\/\//.test(link.href);
  return (
    <a
      href={href}
      className={styles.linkCard}
      {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      <span className={styles.linkCardTitle}>
        {link.title} {isExternal ? '\u2197' : '\u2192'}
      </span>
      {link.description && (
        <span className={styles.linkCardDescription}>{link.description}</span>
      )}
    </a>
  );
}

function ExampleSubsection({ subsection, gridProps }) {
  const { configs } = gridProps;
  const examples = getAvailableKeys(subsection.examples, configs);
  const groups = (subsection.groups || [])
    .map(group => ({ ...group, examples: getAvailableKeys(group.examples, configs) }))
    .filter(group => group.examples.length > 0);
  const links = subsection.links || [];
  const exampleCount = examples.length
    + groups.reduce((sum, group) => sum + group.examples.length, 0);

  if (exampleCount === 0 && links.length === 0) {
    return null;
  }

  return (
    <div className={styles.examplesSubsection}>
      <h3 id={subsection.id} className={styles.examplesSubsectionTitle}>
        {subsection.title}
      </h3>
      {subsection.description && (
        <p className={styles.examplesSubsectionDescription}>{subsection.description}</p>
      )}
      {examples.length > 0 && (
        <ExampleGrid configKeys={examples} isCompact {...gridProps} />
      )}
      {links.length > 0 && (
        <div className={styles.linkCards}>
          {links.map(link => <LinkCard key={link.id} link={link} />)}
        </div>
      )}
      {groups.length > 0 && (
        <div className={styles.examplesGroups}>
          {groups.map(group => (
            <div key={group.id} id={group.id} className={styles.examplesGroup}>
              <h4 className={styles.examplesGroupTitle}>{group.title}</h4>
              {group.description && (
                <p className={styles.examplesGroupDescription}>{group.description}</p>
              )}
              <div className={styles.examplesGroupList}>
                {group.examples.map(configKey => (
                  <CompactExampleCard
                    key={configKey}
                    configKey={configKey}
                    config={configs[configKey]}
                    baseUrl={gridProps.baseUrl}
                    theme={gridProps.theme}
                    titlePrefix={group.prefix}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DemoList(props) {
  const { colorMode } = useColorMode();
  const theme = colorMode === 'dark' ? 'dark' : 'light';
  // When `small` is true (e.g., in blog posts), only the `subset` of examples
  // is shown as a flat grid. Otherwise, the full sectioned Examples page is shown.
  const { configs, small = false, subset = [] } = props;

  const baseUrl = useBaseUrl('/#?dataset=');
  const showcaseUrl = useBaseUrl('/docs/showcase/');
  const gridProps = { configs, baseUrl, theme };

  if (small) {
    return <ExampleGrid configKeys={subset} isSmall {...gridProps} />;
  }

  return (
    <div className={styles.examplesPageContainer}>
      <div className={styles.examplesPageHeader}>
        <div className={styles.examplesPageHeaderText}>
          <h1>Example Visualizations</h1>
          <p>
            Demonstration of Vitessce used to visualize single-cell multi-omics
            and spatial biology datasets.
            Examples are organized by experimental technology, modality,
            data format, and specialized features.
          </p>
        </div>
        <a href={showcaseUrl} className={styles.showcaseButton}>
          <span className={styles.showcaseButtonTitle}>
            Explore more in the Showcase &rarr;
          </span>
          <span className={styles.showcaseButtonSubtitle}>
            Data portals and tools that integrate Vitessce
          </span>
        </a>
      </div>

      <ExamplesTableOfContents />

      {EXAMPLE_SECTIONS.map(section => (
        <section key={section.id} className={styles.examplesSection}>
          <h2 id={section.id} className={styles.examplesSectionTitle}>{section.title}</h2>
          {section.description && (
            <p className={styles.examplesSectionDescription}>{section.description}</p>
          )}
          {section.subsections.map(subsection => (
            <ExampleSubsection
              key={subsection.id}
              subsection={subsection}
              gridProps={gridProps}
            />
          ))}
        </section>
      ))}
    </div>
  );
}

export default DemoList;
