import React, { useCallback } from 'react';
import {
  handleImportJSON,
  handleImportTabular,

  MIME_TYPE_JSON,
  MIME_TYPE_TABULAR,
} from '@vitessce/sets-utils';
import { SetUnionSVG, SetIntersectionSVG, SetComplementSVG } from '@vitessce/icons';
import type { SetsTree } from '@vitessce/types';
import type { Theme } from '@vitessce/utils';
import PopoverMenu from './PopoverMenu.js';
import { useStyles } from './styles.js';

/**
 * A plus button for creating or importing set hierarchies.
 * @param props.datatype The data type to validate imported hierarchies against.
 * @param props.theme The theme, for the default color of imported sets.
 * @param props.onError A callback to pass error message strings.
 * @param props.onImportTree A callback to pass successfully-validated tree objects.
 * @param props.onCreateLevelZeroNode A callback to create a new empty
 * level zero node.
 * @param props.importable Is importing allowed?
 * If not, the import button will not be rendered.
 * @param props.editable Is editing allowed?
 * If not, the create button will not be rendered.
 */
export function PlusButton(props: {
  datatype: string;
  theme: Theme;
  onError: (message: string | null) => void;
  onImportTree: (tree: SetsTree) => void;
  onCreateLevelZeroNode: () => void;
  importable: boolean;
  editable: boolean;
}) {
  const {
    datatype, theme, onError, onImportTree, onCreateLevelZeroNode,
    importable, editable,
  } = props;

  const { classes } = useStyles();

  /**
   * Import a file, then process the imported data via the supplied handler function.
   * @param importHandler The function to process the imported data.
   * @param mimeType The accepted mime type for the file upload input.
   * @returns An import function corresponding to the supplied parameters.
   */
  const onImport = useCallback((
    importHandler: (result: string, datatype: string, theme: Theme) => SetsTree,
    mimeType: string,
  ) => () => {
    const uploadInputNode = document.createElement('input');
    uploadInputNode.setAttribute('type', 'file');
    uploadInputNode.setAttribute('accept', mimeType);
    document.body.appendChild(uploadInputNode); // required for firefox
    uploadInputNode.click();
    uploadInputNode.addEventListener('change', (event) => {
      if (!(window.File && window.FileReader && window.FileList && window.Blob)) {
        onError('Local file reading APIs are not fully supported in this browser.');
        return;
      }
      const { files } = uploadInputNode;
      if (!files || files.length !== 1) {
        onError('Incorrect number of files selected.');
        return;
      }
      const reader = new FileReader();
      reader.addEventListener('load', () => {
        const { result } = reader;
        if (typeof result !== 'string') {
          return;
        }
        try {
          const treeToImport = importHandler(result, datatype, theme);
          onError(null); // Clear any previous import error.
          onImportTree(treeToImport);
        } catch (e) {
          onError(e instanceof Error ? e.message : String(e));
        }
      }, false);
      reader.readAsText(files[0]);
    });
    uploadInputNode.remove();
  }, [datatype, theme, onError, onImportTree]);

  const menuConfig = [
    ...(editable ? [
      {
        title: 'Create hierarchy',
        handler: onCreateLevelZeroNode,
        handlerKey: 'n',
      },
    ] : []),
    ...(importable ? [
      {
        title: 'Import hierarchy',
        subtitle: '(from CSV file)',
        handler: onImport(handleImportTabular, MIME_TYPE_TABULAR),
        handlerKey: 'c',
      },
      {
        title: 'Import hierarchy',
        subtitle: '(from JSON file)',
        handler: onImport(handleImportJSON, MIME_TYPE_JSON),
        handlerKey: 'j',
      },
    ] : []),
  ];

  return (menuConfig.length > 0 ? (
    <PopoverMenu
      menuConfig={menuConfig}
    >
      <button className={classes.plusButton} type="submit">+</button>
    </PopoverMenu>
  ) : null);
}

/**
 * Set operations buttons (union, intersection, complement)
 * and a view checked sets button.
 * @param props.onUnion A callback for the union button.
 * @param props.onIntersection A callback for the intersection button.
 * @param props.onComplement A callback for the complement button.
 * @param props.operatable Are set operations allowed?
 * If not, the union, intersection, and complement buttons will not be rendered.
 */
export function SetOperationButtons(props: {
  onUnion: () => void;
  onIntersection: () => void;
  onComplement: () => void;
  operatable: boolean;
  hasCheckedSetsToUnion: boolean;
  hasCheckedSetsToIntersect: boolean;
  hasCheckedSetsToComplement: boolean;
}) {
  const unionText = 'New set from union of checked sets';
  const intersectionText = 'New set from intersection of checked sets';
  const complementText = 'New set from complement of checked sets';

  const {
    onUnion,
    onIntersection,
    onComplement,
    operatable,
    hasCheckedSetsToUnion,
    hasCheckedSetsToIntersect,
    hasCheckedSetsToComplement,
  } = props;

  return (
    <>
      {operatable && (
        <>
          <button
            onClick={onUnion}
            title={unionText}
            type="submit"
            disabled={!hasCheckedSetsToUnion}
          >
            <SetUnionSVG />
          </button>
          <button
            onClick={onIntersection}
            title={intersectionText}
            type="submit"
            disabled={!hasCheckedSetsToIntersect}
          >
            <SetIntersectionSVG />
          </button>
          <button
            onClick={onComplement}
            title={complementText}
            type="submit"
            disabled={!hasCheckedSetsToComplement}
          >
            <SetComplementSVG />
          </button>
        </>
      )}
    </>
  );
}
