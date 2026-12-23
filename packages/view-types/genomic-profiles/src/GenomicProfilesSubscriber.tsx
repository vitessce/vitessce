/* eslint-disable no-nested-ternary */
import React, { useMemo } from 'react';
import { isEqual } from 'lodash-es';
import { sum } from 'd3-array';
import {
  TitleInfo,
  useReady, useUrls, useGridItemSize,
  useCoordination, useLoaders,
  useGenomicProfilesData,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import HiGlassLazy, { setStoreRootForHiGlass } from './HiGlassLazy.js';
import { useStyles, HiglassGlobalStyles } from './styles.js';

const REFERENCE_TILESETS = {
  hg38: {
    chromosomes: 'NyITQvZsS_mOFNlz5C2LJg',
    genes: 'P0PLbQMwTYGy-5uPIQid7A',
  },
  hg19: {
    chromosomes: 'N12wVGG9SPiTkk03yUayUw',
    genes: 'OHJakQICQD6gTD7skx4EWA',
  },
  mm9: {
    chromosomes: 'WAVhNHYxQVueq6KulwgWiQ',
    genes: 'GUm5aBiLRCyz2PsBea7Yzg',
  },
  mm10: {
    chromosomes: 'EtrWT0VtScixmsmwFSd7zg',
    genes: 'QDutvmyiSrec5nX4pA5WGQ',
  },
};

const REFERENCE_STATIC_FILES = {
  hg38: {
    chromosomes: 'https://raw.githubusercontent.com/vitessce/negspy/master/negspy/data/hg38/chromSizes.tsv',
  },
  hg19: {
    chromosomes: 'https://raw.githubusercontent.com/vitessce/negspy/master/negspy/data/hg19/chromSizes.tsv',
  },
  mm9: {
    chromosomes: 'https://raw.githubusercontent.com/vitessce/negspy/master/negspy/data/mm9/chromSizes.tsv',
  },
  mm10: {
    chromosomes: 'https://raw.githubusercontent.com/vitessce/negspy/master/negspy/data/mm10/chromSizes.tsv',
  },
};

type Assembly = keyof typeof REFERENCE_TILESETS;

/** The data of the genomic-profiles.zarr loader. */
type GenomicProfilesData = {
  genomicProfiles?: {
    storeRoot: unknown;
    // The attributes of the Zarr store, as written to the file.
    attrs: Record<string, unknown>;
  };
};

type GenomicProfilesSubscriberProps = ViewProps & {
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  profileTrackUidKey?: string;
  profileTrackNameKey?: string | null;
  higlassServer?: string;
  assembly?: Assembly;
  title?: string;
  showGeneAnnotations?: boolean;
  helpText?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * A component for visualization of genomic profiles
 * with genome-wide bar plots.
 * @param props The component props.
 * @param props.theme The current theme name, from the grid.
 * @param props.coordinationScopes The mapping from coordination types to coordination
 * scopes.
 * @param props.removeGridComponent The callback function to pass to TitleInfo,
 * to call when the component has been removed from the grid.
 * @param props.profileTrackUidKey The key in the genomic profiles row_info that identifies
 * each track. By default, 'path'.
 * @param props.profileTrackNameKey The key in the genomic profiles row_info that
 * gives a name for each track. By default, null. When null is provided, uses the
 * profileTrackUidKey for both UID and name. If UID values are path arrays,
 * they will be converted to name strings.
 * @param props.higlassServer The URL for the higlass server used to retreive
 * reference tilesets for the chromosome and gene annotations.
 * @param props.assembly The genome assembly to use for the reference
 * tilesets for the chromosome and gene annotations.
 * @param props.title The title of the component.
 */
export function GenomicProfilesSubscriber(props: GenomicProfilesSubscriberProps) {
  const {
    coordinationScopes: coordinationScopesRaw,
    theme,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    profileTrackUidKey = 'path',
    profileTrackNameKey = null,
    higlassServer = 'https://higlass.io/api/v1',
    assembly = 'hg38',
    title = 'Genomic Profiles',
    showGeneAnnotations = true,
    helpText = ViewHelpMapping.GENOMIC_PROFILES,
    helpViewTypes,
  } = props;

  const [, height, containerRef] = useGridItemSize();
  const loaders = useLoaders();
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  // Get "props" from the coordination space.
  const [{
    dataset,
    obsSetColor: cellSetColor,
    obsSetSelection: cellSetSelection,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.GENOMIC_PROFILES],
    coordinationScopes,
  );

  const [
    genomicProfilesData, genomicProfilesStatus,
    genomicProfilesUrls,
    genomicProfilesError,
  ] = useGenomicProfilesData(
    loaders, dataset, true, {}, {},
    {},
  );
  const errors = [
    genomicProfilesError,
  ];
  const isReady = useReady([genomicProfilesStatus]);
  const urls = useUrls([genomicProfilesUrls]);

  const hgViewConfig = useMemo(() => {
    // The genomic-profiles.zarr loader returns this data.
    const { genomicProfiles } = genomicProfilesData as GenomicProfilesData;
    if (!genomicProfiles) {
      return null;
    }
    const { attrs: genomicProfilesAttrs, storeRoot: genomicProfilesStoreRoot } = genomicProfiles;

    if (!genomicProfilesAttrs || !genomicProfilesStoreRoot) {
      return null;
    }
    const rowInfos = genomicProfilesAttrs.row_infos;
    if (!Array.isArray(rowInfos) || height === undefined) {
      return null;
    }
    // Get the URL to the data file from the downloadable URLs array.
    const { url } = urls[0];

    // Set up the colors to use in the HiGlass view config based on the current theme.
    const foregroundColor = (theme === 'dark' ? '#C0C0C0' : '#000000');
    const backgroundColor = (theme === 'dark' ? '#000000' : (
      theme === 'light' ? '#f1f1f1' : '#ffffff'
    ));
    const dimColor = (theme === 'dark' ? 'dimgray' : 'silver');

    // Define the "reference tracks" for chromosome labels and gene annotations.
    const referenceTracks = [
      {
        type: 'horizontal-chromosome-labels',
        server: higlassServer,
        chromInfoPath: REFERENCE_STATIC_FILES[assembly].chromosomes,
        uid: 'chromosome-labels',
        options: {
          color: foregroundColor,
          fontSize: 12,
          fontIsLeftAligned: false,
          showMousePosition: true,
          mousePositionColor: foregroundColor,
        },
        height: 30,
      },
      ...(showGeneAnnotations
        ? [
          {
            type: 'horizontal-gene-annotations',
            server: higlassServer,
            tilesetUid: REFERENCE_TILESETS[assembly].genes,
            uid: 'gene-annotations',
            options: {
              name: 'Gene Annotations (hg38)',
              fontSize: 10,
              labelPosition: 'hidden',
              labelLeftMargin: 0,
              labelRightMargin: 0,
              labelTopMargin: 0,
              labelBottomMargin: 0,
              minHeight: 24,
              geneAnnotationHeight: 16,
              geneLabelPosition: 'outside',
              geneStrandSpacing: 4,
              showMousePosition: true,
              mousePositionColor: foregroundColor,
              plusStrandColor: foregroundColor,
              minusStrandColor: foregroundColor,
              labelColor: 'black',
              labelBackgroundColor: backgroundColor,
              trackBorderWidth: 0,
              trackBorderColor: 'black',
            },
            height: 70,
          },
        ] : []
      ),
    ];
    // Determine the heights of each profile track by subtracting the
    // reference track heights from the component height, then
    // dividing by the number of profiles.
    const referenceTracksHeightSum = sum(referenceTracks.map(t => t.height));
    const profileTracksHeightSum = height - referenceTracksHeightSum - 10;
    const profileTrackHeight = profileTracksHeightSum / rowInfos.length;
    const profileTracks = rowInfos.map((rowInfo: unknown, i) => {
      const rowInfoObj = isRecord(rowInfo) ? rowInfo : {};
      // Get the uid for the HiGlass track.
      const trackUid = rowInfoObj[profileTrackUidKey];
      // When profiles correspond to cell sets, the profile UID will be the cell set path array.
      const isPath = Array.isArray(trackUid);
      // Get the name for the HiGlass track: try the name key first,
      // then try the tail of the path, and otherwise the track UID.
      // eslint-disable-next-line no-nested-ternary
      const trackName = profileTrackNameKey
        ? rowInfoObj[profileTrackNameKey]
        : (isPath ? trackUid[trackUid.length - 1] : trackUid);
      // If the uid is a path, then try to get the corresponding cell set's color,
      // if it is currently selected.
      const setInSelection = isPath ? cellSetSelection?.find(s => isEqual(s, trackUid)) : false;
      const setColor = isPath ? cellSetColor?.find(s => isEqual(s.path, trackUid))?.color : null;
      // Get the track UID as a string before passing to HiGlass.
      const trackUidString = isPath ? trackUid.join('__') : String(trackUid);

      // Store the storeRoot on the global to make it available to the HiGlass data fetcher.
      // This is not ideal, but it is our current workaround because we cannot pass the storeRoot
      // object via the HiGlass config, as the config must be serializable to JSON.
      // Reference: https://github.com/higlass/higlass-zarr-datafetchers/pull/6
      setStoreRootForHiGlass(url, genomicProfilesStoreRoot);

      // Create the HiGlass track definition for this profile.
      const track = {
        type: 'horizontal-bar',
        uid: `bar-track-${trackUidString}`,
        data: {
          type: 'zarr-multivec',
          url,
          // The storeRoot takes precedence over the URL.
          hasStoreRoot: true,
          row: i,
        },
        options: {
          name: trackName,
          showMousePosition: true,
          mousePositionColor: foregroundColor,
          labelColor: (theme === 'dark' ? 'white' : 'black'),
          labelBackgroundColor: (theme === 'dark' ? 'black' : 'white'),
          labelShowAssembly: false,
          // Use the set color if it is available.
          barFillColor: (setColor && setInSelection)
            ? `rgb(${setColor[0]},${setColor[1]},${setColor[2]})`
            : dimColor,
        },
        height: profileTrackHeight,
      };
      return track;
    });

    // Create the higlass view.
    // The HiGlassLazy component will fill in the fields 'uid',
    // 'initialXDomain', and 'initialYDomain'.
    const hgView = {
      chromInfoPath: REFERENCE_STATIC_FILES[assembly].chromosomes,
      tracks: {
        top: [
          ...referenceTracks,
          ...profileTracks,
        ],
        left: [],
        center: [],
        right: [],
        bottom: [],
        whole: [],
        gallery: [],
      },
      layout: {
        w: 12,
        h: 12,
        x: 0,
        y: 0,
        static: false,
      },
    };
    return hgView;
  }, [genomicProfilesData, urls, theme, height, profileTrackUidKey,
    profileTrackNameKey, cellSetSelection, cellSetColor,
    higlassServer, assembly]);

  const { classes } = useStyles();

  return (
    <div className={classes.higlassTitleWrapper}>
      <TitleInfo
        title={title}
        closeButtonVisible={closeButtonVisible}
        downloadButtonVisible={downloadButtonVisible}
        removeGridComponent={removeGridComponent}
        isReady={isReady}
        urls={urls}
        helpText={helpText}
        errors={errors}
        helpViewTypes={helpViewTypes}
        viewType={ViewType.GENOMIC_PROFILES}
      >
        <div className={classes.higlassLazyWrapper} ref={containerRef}>
          <HiglassGlobalStyles classes={classes} />
          {hgViewConfig ? (
            <HiGlassLazy
              coordinationScopes={coordinationScopes}
              theme={theme}
              hgViewConfig={hgViewConfig}
              height={height}
            />
          ) : null}
        </div>
      </TitleInfo>
    </div>
  );
}
