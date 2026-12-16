import React, { useState } from 'react';
import { uniqBy } from 'lodash-es';
import {
  Grid, Button,
  Typography,
  Dialog,
  Info as InfoIcon,
  SimpleAutocomplete,
} from '@vitessce/styles';
import type { AutocompleteItem } from '@vitessce/styles';
import type { KgNode } from '@vitessce/types';
import type { GetEdges } from './utils.js';

/** The selected biomarker, as stored in the view config props (e.g., from URL params). */
export type BiomarkerSelection = { label: string; nodeType: string };

export type AutocompleteBiomarker = (
  inputValue: string,
) => Promise<AutocompleteItem<KgNode | BiomarkerSelection>[]>;

/**
 * Check whether an item is a full knowledge graph node
 * (rather than only the label and nodeType of a biomarkerSelection).
 */
function isKgNode(item: KgNode | BiomarkerSelection): item is KgNode {
  return 'kgId' in item;
}

/**
 * Check whether a knowledge graph node matches a biomarkerSelection value.
 */
function isSameBiomarker(
  node: BiomarkerSelection | null, biomarkerSelection: BiomarkerSelection | null,
): boolean {
  return Boolean(node && biomarkerSelection
    && node.label === biomarkerSelection.label
    && node.nodeType === biomarkerSelection.nodeType);
}

/**
 * Autocomplete input for selecting a single modality-agnostic
 * item (e.g., a gene or pathway). Upon confirmation of the selection,
 * the item is transformed into the corresponding list of genes,
 * which is used as the featureSelection.
 * The currently-selected item (e.g., from URL params).
 * @param props.resolvedBiomarker The full knowledge graph node
 * corresponding to the biomarkerSelection, once looked up.
 */
export function BiomarkerSelectAltGeneAutocomplete(props: {
  setFeatureSelection: (featureSelection: string[] | null) => void;
  autocompleteNode: AutocompleteBiomarker;
  getEdges: GetEdges;
  biomarkerSelection: BiomarkerSelection | null;
  setBiomarkerSelection: (biomarkerSelection: BiomarkerSelection | null) => void;
  resolvedBiomarker: KgNode | null;
}) {
  const {
    setFeatureSelection,
    autocompleteNode,
    getEdges,
    biomarkerSelection,
    setBiomarkerSelection,
    resolvedBiomarker,
  } = props;

  // An item that has been chosen in the autocomplete but not yet confirmed.
  const [pendingItem, setPendingItem] = useState<KgNode | BiomarkerSelection | null>(null);

  const [biomarkerInfoOpen, setBiomarkerInfoOpen] = useState(false);

  // The confirmed item. Prior to the lookup of the full node,
  // fall back to the label and nodeType (e.g., from URL params).
  const confirmedItem = isSameBiomarker(resolvedBiomarker, biomarkerSelection)
    ? resolvedBiomarker
    : biomarkerSelection;
  const displayedItem = pendingItem ?? confirmedItem ?? null;
  const hasPendingChange = Boolean(pendingItem)
    && !isSameBiomarker(pendingItem, biomarkerSelection);
  // The ontology term is needed to display the info dialog.
  const displayedTerm = displayedItem && isKgNode(displayedItem) ? displayedItem.term : undefined;

  async function confirmPendingItem() {
    // Only the items from the autocomplete results (which are knowledge graph nodes)
    // can be pending changes.
    if (hasPendingChange && pendingItem && isKgNode(pendingItem)) {
      const matchingGenes = await getEdges(pendingItem, 'gene');
      const nextFeatureSelection = uniqBy(matchingGenes, 'label').map(d => d.label);
      setBiomarkerSelection({ label: pendingItem.label, nodeType: pendingItem.nodeType });
      setFeatureSelection(nextFeatureSelection);
    }
    setPendingItem(null);
  }

  function clearBiomarkerSelection() {
    setPendingItem(null);
    setBiomarkerSelection(null);
    setFeatureSelection(null);
  }

  function handleChange(item: AutocompleteItem<KgNode | BiomarkerSelection> | null) {
    if (item) {
      setPendingItem(item.data);
    } else {
      // The autocomplete input was cleared.
      clearBiomarkerSelection();
    }
  }

  return (
    <>
      <Grid container size={12}>
        <Grid size={hasPendingChange ? 8 : 12}>
          <SimpleAutocomplete
            value={displayedItem ? { label: displayedItem.label, data: displayedItem } : null}
            getMatches={autocompleteNode}
            onChange={handleChange}
            textInputLabel="Enter a gene"
            getItemLabel={item => `${item.label} (${item.data.nodeType})`}
          />
        </Grid>
        {hasPendingChange ? (
          <Grid size={4}>
            &nbsp;
            <Button
              variant="contained"
              onClick={confirmPendingItem}
            >
              Select
            </Button>
          </Grid>
        ) : null}
      </Grid>
      {displayedItem && displayedTerm ? (
        <>
          <Grid
            container
            size={12}
            sx={{
              flexDirection: 'row',
            }}
          >
            <Button onClick={() => setBiomarkerInfoOpen(true)}>
              View {displayedItem.nodeType} info
            </Button>
          </Grid>
          <Dialog open={biomarkerInfoOpen} onClose={() => setBiomarkerInfoOpen(false)} maxWidth="md">
            <Typography variant="h4" title={displayedTerm}>
              {displayedItem.label}
            </Typography>
            <Grid container size={12}>
              <InfoIcon />
              <Typography variant="h6">About this {displayedItem.nodeType}</Typography>
            </Grid>
            <Grid container size={12} key={displayedTerm} sx={{ width: '800px' }}>
              <iframe
                title={`Embedded metadata page for ontology term ${displayedTerm}`}
                src={`https://identifiers.org/${displayedTerm}`}
                width="100%"
                height="500"
                style={{ border: 0 }}
              />
            </Grid>
          </Dialog>
        </>
      ) : null}
    </>
  );
}
