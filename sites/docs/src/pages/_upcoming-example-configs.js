// Placeholder metadata for demo configs that are being added via the
// vitessce-python demos pipeline (https://github.com/vitessce/vitessce-python/pull/532)
// but are not yet part of @vitessce/example-configs. Names and descriptions
// come from each demo's README.md.
//
// Names follow the format "{Technology} {Species} {tissue/organ} ({HuBMAP ID or
// Last et al., Journal YYYY})", where the technology matches the `prefix` of the
// technology group in _example-sections.js.
//
// Real configs take precedence (see _Demos.js), so entries can be removed
// from this file once the corresponding configs are available.

export const UPCOMING_EXAMPLE_CONFIGS = {
  'anndata-chromium-pbmc': {
    name: '10x Genomics Chromium Human PBMCs',
    description: 'Single-cell RNA-seq of about 10,000 PBMCs from a healthy donor, profiled with 10x Genomics Chromium (Universal 3\').',
  },
  'anndata-parse-pbmc': {
    name: 'Parse Evercode Human PBMCs (Tran et al., bioRxiv 2022)',
    description: 'Single-cell RNA-seq of human peripheral blood mononuclear cells (PBMCs), profiled with Parse Biosciences Evercode Whole Transcriptome (WT v1, split-pool combinatorial barcoding).',
  },
  'mudata-cite-seq-pbmc': {
    name: '10x Genomics Flex Human PBMCs',
    description: 'Paired gene expression and cell surface protein (antibody-derived tag) profiling of about 12k human PBMCs.',
  },
  'mudata-pbmc-multiome-10x': {
    name: '10x Genomics Multiome Human PBMCs',
    description: '10x Genomics Single Cell Multiome ATAC + Gene Expression of human PBMC nuclei from a healthy donor.',
  },
  'mudata-snareseq2-lung-hubmap': {
    name: 'SNARE-seq2 Human lung (HBM582.RKVK.974)',
    description: 'Joint single-nucleus RNA + chromatin accessibility (SNARE-seq2) of human left lung from HuBMAP, as processed by the HuBMAP Salmon + ArchR + Muon pipeline.',
  },
  'ome-zarr-lightsheet-hubmap-spleen': {
    name: 'Light-sheet microscopy Human spleen (HBM759.DQHR.327)',
    description: '3D light-sheet fluorescence microscopy of cleared human spleen stained for Iba1, from HuBMAP (University of Florida TMC).',
  },
  'spatialdata-atera-kidney': {
    name: '10x Genomics Atera Human kidney',
    description: '10x Genomics Atera whole-transcriptome in situ gene expression of a non-diseased FFPE human kidney section (399,120 cells), converted to a SpatialData Zarr store.',
  },
  'spatialdata-aviti24-teton-hela-tnfa': {
    name: 'Element AVITI24 Human HeLa cells (Lopez et al., bioRxiv 2025)',
    description: 'Element Biosciences AVITI24 (Teton CytoProfiling) per-cell targeted transcript counts and cell paint morphology features for HeLa cells stimulated with TNF-alpha over a time course.',
  },
  'spatialdata-codex-hubmap-large-intestine': {
    name: 'Akoya PhenoCycler Human large intestine (HBM996.CGFD.228)',
    description: 'Akoya CODEX (now PhenoCycler) multiplexed immunofluorescence image of human large intestine from HuBMAP, with its cell segmentation and SPRM cell-by-marker table.',
  },
  'spatialdata-cosmx-nsclc': {
    name: 'Bruker CosMx Human non-small-cell lung cancer (He et al., Nature Biotechnology 2022)',
    description: 'Bruker (NanoString) CosMx Spatial Molecular Imager data of a formalin-fixed paraffin-embedded (FFPE) human non-small-cell lung cancer (NSCLC) section, profiled with a 960-gene RNA panel.',
  },
  'spatialdata-dbit-seq-mouse-embryo': {
    name: 'DBiT-seq Mouse embryo (Liu et al., Cell 2020)',
    description: 'DBiT-seq (Deterministic Barcoding in Tissue) of an embryonic day 10 mouse embryo section with 50 µm pixels, co-profiling the whole transcriptome and 22 proteins (antibody-derived tags).',
  },
  'spatialdata-geomx-mouse-embryo': {
    name: 'Bruker GeoMx Mouse embryo',
    description: 'Bruker (NanoString) GeoMx Digital Spatial Profiler data, Mouse Whole Transcriptome Atlas, from a fixed-frozen sagittal section of an E11 C57BL/6 mouse embryo (scan mu_dev_E11_004).',
  },
  'spatialdata-illumina-stratamap-mouse-kidney': {
    name: 'Illumina StrataMap Mouse kidney',
    description: 'Illumina StrataMap Spatial Transcriptome data of a normal fresh-frozen mouse kidney section (8-week-old male C57BL/6, 10 µm, H&E stained), processed with DRAGEN Spatial Transcriptome.',
  },
  'spatialdata-maldi-msi-timstof-mouse-brain': {
    name: 'Bruker timsTOF Mouse brain (Visvikis et al., bioRxiv 2026)',
    description: 'MALDI mass spectrometry imaging (MSI) of a sagittal mouse brain section, acquired on a Bruker timsTOF fleX: positive mode, 250–1200 Da, 5 µm raster, 1007 x 1469 pixels.',
  },
  'spatialdata-merfish-zhuang-abca-4': {
    name: 'MERFISH Mouse brain (Zhang et al., Nature 2023)',
    description: 'MERFISH spatial transcriptomics (1,122-gene panel) of 3 sagittal sections of an adult mouse brain, from the Zhuang lab, with cell type labels from the Allen whole mouse brain taxonomy.',
  },
  'spatialdata-merscope-mouse-brain': {
    name: 'Vizgen MERSCOPE Mouse brain',
    description: 'Vizgen MERSCOPE (MERFISH) data of a coronal mouse brain slice, profiled with a 483-gene panel.',
  },
  'spatialdata-mibi-hubmap-uterus': {
    name: 'Ionpath MIBIscope Human uterus (HBM957.GCWC.626)',
    description: 'Ionpath MIBIscope (multiplexed ion beam imaging) image of human decidua basalis (uterus, maternal-fetal interface) from HuBMAP, with its cell segmentation and SPRM cell-by-marker table.',
  },
  'spatialdata-opendvp-tnbc': {
    name: 'Deep Visual Proteomics Human breast cancer',
    description: 'Deep Visual Proteomics (DVP) pairs multiplexed imaging with laser microdissection (LMD) and mass-spectrometry proteomics.',
  },
  'spatialdata-openst-mouse-hippocampus': {
    name: 'Open-ST Mouse hippocampus (Schott et al., Cell 2024)',
    description: 'Open-ST is a sequencing-based spatial transcriptomics method with 0.6 µm capture spots.',
  },
  'spatialdata-slide-seq-hubmap-kidney': {
    name: 'Slide-seqV2 Human kidney (HBM537.GVTL.683)',
    description: 'Slide-seq (Slide-seqV2) spatial transcriptomics of human kidney (right kidney cortex) from HuBMAP. The data is converted to a SpatialData store in which each bead is a circle shape.',
  },
  'spatialdata-spatial-atac-rna-mouse-brain': {
    name: 'Spatial ATAC-RNA-seq Mouse brain (Zhang et al., Nature 2023)',
    description: 'Spatial ATAC-RNA-seq, a DBiT-seq-based method that co-profiles chromatin accessibility and gene expression in the same 20 µm pixels (50 x 50 grid), on a postnatal day 21 (P21) mouse brain section.',
  },
  'spatialdata-spatial-cut-and-tag-rna-mouse-brain': {
    name: 'Spatial CUT&Tag-RNA-seq Mouse brain (Zhang et al., Nature 2023)',
    description: 'Spatial CUT&Tag-RNA-seq, a DBiT-based method, on a postnatal day 22 (P22) mouse brain section.',
  },
  'spatialdata-stellaromics-pyxa-small': {
    name: 'Stellaromics Pyxa',
    description: '3D in situ spatial transcriptomics from the Stellaromics Pyxa platform: the small/ demo region, about 1310 x 443 x 130 µm, with 4,372 cells and 395,667 transcripts.',
  },
  'spatialdata-visium-hd-3.0.0': {
    name: '10x Genomics Visium HD Mouse small intestine',
    description: '10x Genomics Visium HD spatial gene expression of an FFPE mouse small intestine (Swiss roll), stored as a SpatialData Zarr store.',
  },
  'spatialdata-visium-hd-4.0.1': {
    name: '10x Genomics Visium HD Mouse brain',
    description: '10x Genomics Visium HD 3\' spatial gene expression of a fresh frozen mouse brain section, stored as a SpatialData Zarr store.',
  },
  'spatialdata-xenium-rep1': {
    name: '10x Genomics Xenium Human breast cancer (Janesick et al., Nature Communications 2023)',
    description: '10x Genomics Xenium In Situ data of an FFPE human breast cancer section ("In Situ Sample 1, Replicate 1"), stored as a SpatialData Zarr store.',
  },
};
