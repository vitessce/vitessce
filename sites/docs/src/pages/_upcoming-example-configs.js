// Placeholder metadata for demo configs that are being added via the
// vitessce-python demos pipeline (https://github.com/vitessce/vitessce-python/pull/532)
// but are not yet part of @vitessce/example-configs. Names and descriptions
// come from each demo's README.md.
//
// Real configs take precedence (see _Demos.js), so entries can be removed
// from this file once the corresponding configs are available.

export const UPCOMING_EXAMPLE_CONFIGS = {
  'anndata-chromium-pbmc': {
    name: '10x Chromium PBMCs from a healthy donor',
    description: 'Single-cell RNA-seq of about 10,000 PBMCs from a healthy donor, profiled with 10x Genomics Chromium (Universal 3\').',
  },
  'anndata-parse-pbmc': {
    name: 'Parse Biosciences Evercode WT human PBMCs',
    description: 'Single-cell RNA-seq of human peripheral blood mononuclear cells (PBMCs), profiled with Parse Biosciences Evercode Whole Transcriptome (WT v1, split-pool combinatorial barcoding).',
  },
  'mudata-cite-seq-pbmc': {
    name: '10x Flex v2 PBMC CITE-seq (TotalSeq-C)',
    description: 'Paired gene expression and cell surface protein (antibody-derived tag) profiling of about 12k human PBMCs.',
  },
  'mudata-pbmc-multiome-10x': {
    name: '10x Multiome PBMC (granulocytes removed, 10k)',
    description: '10x Genomics Single Cell Multiome ATAC + Gene Expression of human PBMC nuclei from a healthy donor.',
  },
  'mudata-snareseq2-lung-hubmap': {
    name: 'SNARE-seq2 human lung (HuBMAP HBM582.RKVK.974)',
    description: 'Joint single-nucleus RNA + chromatin accessibility (SNARE-seq2) of human left lung from HuBMAP, as processed by the HuBMAP Salmon + ArchR + Muon pipeline.',
  },
  'ome-zarr-lightsheet-hubmap-spleen': {
    name: 'Light-sheet human spleen (HuBMAP HBM759.DQHR.327)',
    description: '3D light-sheet fluorescence microscopy of cleared human spleen stained for Iba1, from HuBMAP (University of Florida TMC).',
  },
  'spatialdata-atera-kidney': {
    name: 'Atera WTA non-diseased human kidney (FFPE)',
    description: '10x Genomics Atera whole-transcriptome in situ gene expression of a non-diseased FFPE human kidney section (399,120 cells), converted to a SpatialData Zarr store.',
  },
  'spatialdata-aviti24-teton-hela-tnfa': {
    name: 'AVITI24 Teton CytoProfiling of TNF-alpha-stimulated HeLa cells',
    description: 'Element Biosciences AVITI24 (Teton CytoProfiling) per-cell targeted transcript counts and cell paint morphology features for HeLa cells stimulated with TNF-alpha over a time course.',
  },
  'spatialdata-codex-hubmap-large-intestine': {
    name: 'CODEX human large intestine (HuBMAP HBM996.CGFD.228)',
    description: 'Akoya CODEX (now PhenoCycler) multiplexed immunofluorescence image of human large intestine from HuBMAP, with its cell segmentation and SPRM cell-by-marker table.',
  },
  'spatialdata-cosmx-nsclc': {
    name: 'CosMx SMI non-small-cell lung cancer (Lung9_Rep1)',
    description: 'Bruker (NanoString) CosMx Spatial Molecular Imager data of a formalin-fixed paraffin-embedded (FFPE) human non-small-cell lung cancer (NSCLC) section, profiled with a 960-gene RNA panel.',
  },
  'spatialdata-dbit-seq-mouse-embryo': {
    name: 'DBiT-seq E10 mouse embryo, mRNA + protein (Liu et al., 2020)',
    description: 'DBiT-seq (Deterministic Barcoding in Tissue) of an embryonic day 10 mouse embryo section with 50 µm pixels, co-profiling the whole transcriptome and 22 proteins (antibody-derived tags).',
  },
  'spatialdata-geomx-mouse-embryo': {
    name: 'GeoMx DSP mouse embryo (E11)',
    description: 'Bruker (NanoString) GeoMx Digital Spatial Profiler data, Mouse Whole Transcriptome Atlas, from a fixed-frozen sagittal section of an E11 C57BL/6 mouse embryo (scan mu_dev_E11_004).',
  },
  'spatialdata-illumina-stratamap-mouse-kidney': {
    name: 'Illumina StrataMap Spatial Transcriptome mouse kidney',
    description: 'Illumina StrataMap Spatial Transcriptome data of a normal fresh-frozen mouse kidney section (8-week-old male C57BL/6, 10 µm, H&E stained), processed with DRAGEN Spatial Transcriptome.',
  },
  'spatialdata-maldi-msi-timstof-mouse-brain': {
    name: 'MALDI-MSI sagittal mouse brain (Bruker timsTOF)',
    description: 'MALDI mass spectrometry imaging (MSI) of a sagittal mouse brain section, acquired on a Bruker timsTOF fleX: positive mode, 250–1200 Da, 5 µm raster, 1007 x 1469 pixels.',
  },
  'spatialdata-merfish-zhuang-abca-4': {
    name: 'MERFISH whole mouse brain (Zhuang-ABCA-4)',
    description: 'MERFISH spatial transcriptomics (1,122-gene panel) of 3 sagittal sections of an adult mouse brain, from the Zhuang lab, with cell type labels from the Allen whole mouse brain taxonomy.',
  },
  'spatialdata-merscope-mouse-brain': {
    name: 'MERSCOPE mouse brain receptor map (slice 2, replicate 1)',
    description: 'Vizgen MERSCOPE (MERFISH) data of a coronal mouse brain slice, profiled with a 483-gene panel.',
  },
  'spatialdata-mibi-hubmap-uterus': {
    name: 'MIBI human maternal-fetal interface (HuBMAP HBM957.GCWC.626)',
    description: 'Ionpath MIBIscope (multiplexed ion beam imaging) image of human decidua basalis (uterus, maternal-fetal interface) from HuBMAP, with its cell segmentation and SPRM cell-by-marker table.',
  },
  'spatialdata-opendvp-tnbc': {
    name: 'openDVP tutorial dataset (TNBC, Deep Visual Proteomics)',
    description: 'Deep Visual Proteomics (DVP) pairs multiplexed imaging with laser microdissection (LMD) and mass-spectrometry proteomics.',
  },
  'spatialdata-openst-mouse-hippocampus': {
    name: 'Open-ST adult mouse hippocampus (Schott et al. 2024)',
    description: 'Open-ST is a sequencing-based spatial transcriptomics method with 0.6 µm capture spots.',
  },
  'spatialdata-slide-seq-hubmap-kidney': {
    name: 'Slide-seq human kidney (HuBMAP HBM537.GVTL.683)',
    description: 'Slide-seq (Slide-seqV2) spatial transcriptomics of human kidney (right kidney cortex) from HuBMAP. The data is converted to a SpatialData store in which each bead is a circle shape.',
  },
  'spatialdata-spatial-atac-rna-mouse-brain': {
    name: 'Spatial ATAC-RNA-seq of mouse brain (Zhang et al., 2023)',
    description: 'Spatial ATAC-RNA-seq, a DBiT-seq-based method that co-profiles chromatin accessibility and gene expression in the same 20 µm pixels (50 x 50 grid), on a postnatal day 21 (P21) mouse brain section.',
  },
  'spatialdata-spatial-cut-and-tag-rna-mouse-brain': {
    name: 'Spatial CUT&Tag-RNA-seq of mouse brain, H3K27me3 (Zhang et al., 2023)',
    description: 'Spatial CUT&Tag-RNA-seq, a DBiT-based method, on a postnatal day 22 (P22) mouse brain section.',
  },
  'spatialdata-stellaromics-pyxa-small': {
    name: 'Stellaromics Pyxa (small demo region)',
    description: '3D in situ spatial transcriptomics from the Stellaromics Pyxa platform: the small/ demo region, about 1310 x 443 x 130 µm, with 4,372 cells and 395,667 transcripts.',
  },
  'spatialdata-visium-hd-3.0.0': {
    name: 'Visium HD mouse small intestine, Space Ranger 3.0.0 (SpatialData sandbox)',
    description: '10x Genomics Visium HD spatial gene expression of an FFPE mouse small intestine (Swiss roll), stored as a SpatialData Zarr store.',
  },
  'spatialdata-visium-hd-4.0.1': {
    name: 'Visium HD 3\' mouse brain, Space Ranger 4.0.1 (SpatialData sandbox)',
    description: '10x Genomics Visium HD 3\' spatial gene expression of a fresh frozen mouse brain section, stored as a SpatialData Zarr store.',
  },
  'spatialdata-xenium-rep1': {
    name: 'Xenium human breast cancer, replicate 1 (SpatialData sandbox)',
    description: '10x Genomics Xenium In Situ data of an FFPE human breast cancer section ("In Situ Sample 1, Replicate 1"), stored as a SpatialData Zarr store.',
  },
};
