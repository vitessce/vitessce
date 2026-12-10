// Organization of the Examples page (https://vitessce.io/examples/).
//
// Each section is always shown, in this order. A subsection either lists
// its `examples` (config keys from @vitessce/example-configs) directly,
// or contains `groups` (e.g., one group per experimental technology).
// Alternatively, a subsection can list `links` (to the app or docs) instead of
// example configs; `href` values starting with `/` are relative to the site base URL.
// The same example may appear in multiple sections.
//
// Config names follow the format
// "{Technology} {Species} {tissue/organ} ({HuBMAP ID or Last et al., Journal YYYY})".
// Each technology group has a `prefix`: the technology name with which the
// names of its configs begin. Within the technology section the prefix is
// redundant with the group heading, so it is stripped from card titles there
// (but not in the other sections).
//
// Subsections with a `pill` contribute a tag pill to each of their example
// cards (`className` must match an `.exampleCardPill.<className>` style).

export const EXAMPLE_SECTIONS = [
  {
    id: 'technology',
    title: 'By experimental technology',
    description: 'Datasets grouped by platforms, instruments, and assay types.',
    subsections: [
      {
        id: 'technology-commercial',
        title: 'Commercial platforms',
        groups: [
          {
            id: 'tech-10x-chromium',
            title: '10x Genomics Chromium',
            prefix: '10x Genomics Chromium',
            description: 'Droplet-based single-cell RNA-seq.',
            examples: ['anndata-chromium-pbmc', 'satija-2020'],
          },
          {
            id: 'tech-10x-multiome',
            title: '10x Genomics Single Cell Multiome ATAC + Gene Expression',
            prefix: '10x Genomics Multiome',
            description: 'Paired chromatin accessibility and gene expression from the same nuclei.',
            examples: ['mudata-pbmc-multiome-10x'],
          },
          {
            id: 'tech-10x-flex',
            title: '10x Genomics GEM-X Flex',
            prefix: '10x Genomics Flex',
            description: 'Probe-based single-cell gene expression, paired with TotalSeq-C antibodies for surface protein.',
            examples: ['mudata-cite-seq-pbmc'],
          },
          {
            id: 'tech-parse-evercode',
            title: 'Parse Biosciences Evercode WT',
            prefix: 'Parse Evercode',
            description: 'Single-cell RNA-seq via split-pool combinatorial barcoding.',
            examples: ['anndata-parse-pbmc'],
          },
          {
            id: 'tech-10x-visium',
            title: '10x Genomics Visium',
            prefix: '10x Genomics Visium',
            description: 'Spot-based spatial transcriptomics.',
            examples: [
              'human-lymph-node-10x-visium',
              'spatialdata-visium',
              'spatialdata-visium_io',
              'maynard-2021',
              'kuppe-2022',
              'spatialdata-aligned_visium_xenium',
            ],
          },
          {
            id: 'tech-10x-visium-hd',
            title: '10x Genomics Visium HD',
            prefix: '10x Genomics Visium HD',
            description: 'High-definition spatial transcriptomics with 2 µm bins.',
            examples: [
              'spatialdata-visium-hd-3.0.0',
              'spatialdata-visium-hd-4.0.1',
              'spatialdata-visium_hd',
            ],
          },
          {
            id: 'tech-10x-xenium',
            title: '10x Genomics Xenium',
            prefix: '10x Genomics Xenium',
            description: 'Imaging-based in situ gene expression with subcellular resolution.',
            examples: [
              'spatialdata-xenium-rep1',
              'sdata-xenium_rep1_io',
              'spatialdata-aligned_visium_xenium',
            ],
          },
          {
            id: 'tech-10x-atera',
            title: '10x Genomics Atera',
            prefix: '10x Genomics Atera',
            description: 'Whole-transcriptome in situ gene expression.',
            examples: ['spatialdata-atera-kidney'],
          },
          {
            id: 'tech-vizgen-merscope',
            title: 'Vizgen MERSCOPE',
            prefix: 'Vizgen MERSCOPE',
            description: 'Commercial MERFISH platform for imaging-based spatial transcriptomics.',
            examples: ['spatialdata-merscope-mouse-brain'],
          },
          {
            id: 'tech-bruker-cosmx',
            title: 'Bruker Spatial Biology (NanoString) CosMx SMI',
            prefix: 'Bruker CosMx',
            description: 'Spatial Molecular Imager for in situ RNA and protein profiling.',
            examples: ['spatialdata-cosmx-nsclc'],
          },
          {
            id: 'tech-bruker-geomx',
            title: 'Bruker Spatial Biology (NanoString) GeoMx DSP',
            prefix: 'Bruker GeoMx',
            description: 'Digital Spatial Profiler for region-of-interest-level spatial profiling.',
            examples: ['spatialdata-geomx-mouse-embryo'],
          },
          {
            id: 'tech-akoya-phenocycler',
            title: 'Akoya PhenoCycler (formerly CODEX)',
            prefix: 'Akoya PhenoCycler',
            description: 'Highly multiplexed immunofluorescence imaging.',
            examples: ['spatialdata-codex-hubmap-large-intestine', 'codex-2023'],
          },
          {
            id: 'tech-ionpath-mibi',
            title: 'Ionpath MIBIscope',
            prefix: 'Ionpath MIBIscope',
            description: 'Multiplexed ion beam imaging (MIBI) of metal-tagged antibodies.',
            examples: ['spatialdata-mibi-hubmap-uterus'],
          },
          {
            id: 'tech-bruker-timstof',
            title: 'Bruker timsTOF fleX',
            prefix: 'Bruker timsTOF',
            description: 'MALDI mass spectrometry imaging (MSI).',
            examples: ['spatialdata-maldi-msi-timstof-mouse-brain'],
          },
          {
            id: 'tech-element-aviti24',
            title: 'Element Biosciences AVITI24',
            prefix: 'Element AVITI24',
            description: 'In situ cytoprofiling of targeted transcripts together with cell paint morphology.',
            examples: ['spatialdata-aviti24-teton-hela-tnfa'],
          },
          {
            id: 'tech-illumina-stratamap',
            title: 'Illumina StrataMap',
            prefix: 'Illumina StrataMap',
            description: 'Sequencing-based spatial transcriptomics.',
            examples: ['spatialdata-illumina-stratamap-mouse-kidney'],
          },
          {
            id: 'tech-stellaromics-pyxa',
            title: 'Stellaromics Pyxa',
            prefix: 'Stellaromics Pyxa',
            description: '3D in situ spatial transcriptomics.',
            examples: ['spatialdata-stellaromics-pyxa-small'],
          },
        ],
      },
      {
        id: 'technology-academic',
        title: 'Academic methods',
        groups: [
          {
            id: 'tech-merfish',
            title: 'MERFISH',
            prefix: 'MERFISH',
            description: 'Multiplexed error-robust fluorescence in situ hybridization.',
            examples: ['wang-2018', 'spatialdata-merfish-zhuang-abca-4', 'sdata-merfish'],
          },
          {
            id: 'tech-osmfish',
            title: 'osmFISH',
            prefix: 'osmFISH',
            description: 'Cyclic single-molecule fluorescence in situ hybridization.',
            examples: ['codeluppi-2018', 'codeluppi-2018-via-zarr'],
          },
          {
            id: 'tech-seqfish-plus',
            title: 'seqFISH+',
            prefix: 'seqFISH+',
            description: 'Sequential fluorescence in situ hybridization at transcriptome scale.',
            examples: ['eng-2019'],
          },
          {
            id: 'tech-slide-seq',
            title: 'Slide-seqV2',
            prefix: 'Slide-seqV2',
            description: 'Sequencing-based spatial transcriptomics on barcoded bead arrays.',
            examples: ['marshall-2022', 'spatialdata-slide-seq-hubmap-kidney'],
          },
          {
            id: 'tech-open-st',
            title: 'Open-ST',
            prefix: 'Open-ST',
            description: 'Open, sequencing-based spatial transcriptomics with sub-micrometer capture spots.',
            examples: ['spatialdata-openst-mouse-hippocampus'],
          },
          {
            id: 'tech-dbit-seq',
            title: 'DBiT-seq',
            prefix: 'DBiT-seq',
            description: 'Deterministic barcoding in tissue for co-profiling of mRNA and protein.',
            examples: ['spatialdata-dbit-seq-mouse-embryo'],
          },
          {
            id: 'tech-spatial-atac-rna',
            title: 'Spatial ATAC-RNA-seq',
            prefix: 'Spatial ATAC-RNA-seq',
            description: 'Spatial co-profiling of chromatin accessibility and gene expression.',
            examples: ['spatialdata-spatial-atac-rna-mouse-brain'],
          },
          {
            id: 'tech-spatial-cut-and-tag-rna',
            title: 'Spatial CUT&Tag-RNA-seq',
            prefix: 'Spatial CUT&Tag-RNA-seq',
            description: 'Spatial co-profiling of histone modifications and gene expression.',
            examples: ['spatialdata-spatial-cut-and-tag-rna-mouse-brain'],
          },
          {
            id: 'tech-cycif',
            title: 'CyCIF',
            prefix: 'CyCIF',
            description: 'Cyclic immunofluorescence imaging.',
            examples: ['sorger-2024-2', 'sorger-2024-4', 'spatialdata-mcmicro_io'],
          },
          {
            id: 'tech-dvp',
            title: 'Deep Visual Proteomics',
            prefix: 'Deep Visual Proteomics',
            description: 'Multiplexed imaging combined with laser microdissection and mass spectrometry-based proteomics.',
            examples: ['spatialdata-opendvp-tnbc'],
          },
          {
            id: 'tech-maldi-ims',
            title: 'MALDI imaging mass spectrometry',
            prefix: 'MALDI IMS',
            description: 'Label-free molecular imaging, here paired with microscopy.',
            examples: ['neumann-2020'],
          },
          {
            id: 'tech-light-sheet',
            title: 'Light-sheet fluorescence microscopy',
            prefix: 'Light-sheet microscopy',
            description: '3D imaging of cleared tissue.',
            examples: ['ome-zarr-lightsheet-hubmap-spleen'],
          },
          {
            id: 'tech-fluorescence-microscopy',
            title: 'Fluorescence microscopy',
            prefix: 'Fluorescence microscopy',
            description: 'Multi-channel, multi-resolution fluorescence imaging.',
            examples: ['blin-2019', 'spraggins-2020'],
          },
          {
            id: 'tech-dronc-seq',
            title: 'DroNc-seq',
            prefix: 'DroNc-seq',
            description: 'Droplet-based single-nucleus RNA-seq.',
            examples: ['habib-2017'],
          },
          {
            id: 'tech-cite-seq',
            title: 'CITE-seq',
            prefix: 'CITE-seq',
            description: 'Single-cell RNA-seq paired with antibody-derived surface protein measurements.',
            examples: ['combat-2022'],
          },
          {
            id: 'tech-snare-seq2',
            title: 'SNARE-seq2',
            prefix: 'SNARE-seq2',
            description: 'Joint single-nucleus RNA and chromatin accessibility profiling.',
            examples: ['mudata-snareseq2-lung-hubmap'],
          },
          {
            id: 'tech-snatac-seq',
            title: 'snATAC-seq',
            prefix: 'snATAC-seq',
            description: 'Single-nucleus chromatin accessibility profiling.',
            examples: ['sn-atac-seq-hubmap-2020'],
          },
        ],
      },
    ],
  },
  {
    id: 'modality',
    title: 'By modality',
    description: 'Datasets grouped by whether they contain spatial information, and by the number of measured modalities.',
    subsections: [
      {
        id: 'modality-spatial',
        title: 'Spatial',
        description: 'Images, segmentations, spots, and molecules in their tissue context.',
        pill: { label: 'Spatial', className: 'spatial' },
        examples: [
          'spatialdata-xenium-rep1',
          'spatialdata-visium-hd-4.0.1',
          'spatialdata-merscope-mouse-brain',
          'spatialdata-cosmx-nsclc',
          'spatialdata-atera-kidney',
          'spatialdata-codex-hubmap-large-intestine',
          'spatialdata-mibi-hubmap-uterus',
          'spatialdata-merfish-zhuang-abca-4',
          'spatialdata-slide-seq-hubmap-kidney',
          'spatialdata-openst-mouse-hippocampus',
          'spatialdata-geomx-mouse-embryo',
          'spatialdata-maldi-msi-timstof-mouse-brain',
          'spatialdata-illumina-stratamap-mouse-kidney',
          'spatialdata-stellaromics-pyxa-small',
          'spatialdata-visium-hd-3.0.0',
          'spatialdata-visium',
          'ome-zarr-lightsheet-hubmap-spleen',
          'codeluppi-2018',
          'codeluppi-2018-via-zarr',
          'eng-2019',
          'wang-2018',
          'spraggins-2020',
          'blin-2019',
          'human-lymph-node-10x-visium',
          'marshall-2022',
          'maynard-2021',
          'spatialdata-visium_io',
          'spatialdata-mcmicro_io',
          'spatialdata-visium_hd',
          'sdata-xenium_rep1_io',
          'sdata-merfish',
          'codex-2023',
          'jain-2024',
          'sorger-2024-2',
          'sorger-2024-4',
        ],
      },
      {
        id: 'modality-multi-modal',
        title: 'Multi-modal',
        description: 'Multiple measurement types from the same cells or tissue, such as RNA with protein or chromatin accessibility.',
        pill: { label: 'Multi-modal', className: 'multimodal' },
        examples: [
          'mudata-cite-seq-pbmc',
          'mudata-pbmc-multiome-10x',
          'mudata-snareseq2-lung-hubmap',
          'combat-2022',
          'spatialdata-dbit-seq-mouse-embryo',
          'spatialdata-spatial-atac-rna-mouse-brain',
          'spatialdata-spatial-cut-and-tag-rna-mouse-brain',
          'spatialdata-aviti24-teton-hela-tnfa',
          'spatialdata-opendvp-tnbc',
          'spatialdata-aligned_visium_xenium',
          'kuppe-2022',
          'neumann-2020',
        ],
      },
      {
        id: 'modality-non-spatial',
        title: 'Non-spatial',
        description: 'Dissociated single-cell or single-nucleus data, visualized with embeddings, heatmaps, and other plots.',
        pill: { label: 'Non-spatial', className: 'nonspatial' },
        examples: [
          'anndata-chromium-pbmc',
          'anndata-parse-pbmc',
          'satija-2020',
          'habib-2017',
          'sn-atac-seq-hubmap-2020',
          'meta-2022-azimuth',
          'salcher-2022',
        ],
      },
    ],
  },
  {
    id: 'data-format',
    title: 'By data format',
    description: 'Datasets grouped by the file format that Vitessce loads directly.',
    subsections: [
      {
        id: 'format-anndata',
        title: 'AnnData',
        pill: { label: 'AnnData', className: 'anndata' },
        examples: [
          'anndata-chromium-pbmc',
          'anndata-parse-pbmc',
          'habib-2017',
          'satija-2020',
          'combat-2022',
          'meta-2022-azimuth',
          'salcher-2022',
          'codeluppi-2018-via-zarr',
          'human-lymph-node-10x-visium',
          'marshall-2022',
          'kuppe-2022',
          'codex-2023',
        ],
      },
      {
        id: 'format-mudata',
        title: 'MuData',
        pill: { label: 'MuData', className: 'mudata' },
        examples: [
          'mudata-cite-seq-pbmc',
          'mudata-pbmc-multiome-10x',
          'mudata-snareseq2-lung-hubmap',
        ],
      },
      {
        id: 'format-spatialdata',
        title: 'SpatialData',
        pill: { label: 'SpatialData', className: 'spatialdata' },
        examples: [
          'spatialdata-xenium-rep1',
          'spatialdata-visium-hd-4.0.1',
          'spatialdata-visium-hd-3.0.0',
          'spatialdata-visium',
          'spatialdata-merscope-mouse-brain',
          'spatialdata-cosmx-nsclc',
          'spatialdata-atera-kidney',
          'spatialdata-codex-hubmap-large-intestine',
          'spatialdata-mibi-hubmap-uterus',
          'spatialdata-merfish-zhuang-abca-4',
          'spatialdata-slide-seq-hubmap-kidney',
          'spatialdata-openst-mouse-hippocampus',
          'spatialdata-geomx-mouse-embryo',
          'spatialdata-maldi-msi-timstof-mouse-brain',
          'spatialdata-illumina-stratamap-mouse-kidney',
          'spatialdata-stellaromics-pyxa-small',
          'spatialdata-dbit-seq-mouse-embryo',
          'spatialdata-spatial-atac-rna-mouse-brain',
          'spatialdata-spatial-cut-and-tag-rna-mouse-brain',
          'spatialdata-aviti24-teton-hela-tnfa',
          'spatialdata-opendvp-tnbc',
          'spatialdata-aligned_visium_xenium',
          'spatialdata-visium_io',
          'spatialdata-mcmicro_io',
          'spatialdata-visium_hd',
          'sdata-xenium_rep1_io',
          'sdata-merfish',
          'maynard-2021',
        ],
      },
      {
        id: 'format-ome',
        title: 'OME-TIFF / OME-Zarr',
        pill: { label: 'OME-TIFF/Zarr', className: 'ometiff' },
        examples: [
          'ome-zarr-lightsheet-hubmap-spleen',
          'blin-2019',
          'neumann-2020',
          'codex-2023',
          'jain-2024',
          'sorger-2024-2',
          'sorger-2024-4',
        ],
      },
    ],
  },
  {
    id: 'specialized-features',
    title: 'By specialized features',
    description: 'Examples that highlight specific Vitessce capabilities.',
    subsections: [
      {
        id: 'feature-3d-spatial-accelerated',
        title: 'Accelerated volume rendering',
        description: 'Large 3D image volumes rendered with spatially-accelerated data structures.',
        examples: [
          's-a-hubmap-spleen-tiff',
          's-a-hubmap-lymph-node-tiff',
          's-a-hubmap-thymus-tiff',
          's-a-washu-kidney-tiff',
          's-a-kingsnake',
          's-a-idr0062A',
        ],
      },
      {
        id: 'feature-3d-tissue-maps',
        title: '3D Tissue Maps',
        description: '3D segmentations and meshes of cells and anatomical structures, including Neuroglancer-based views of precomputed meshes.',
        examples: [
          'jain-2024',
          'sorger-2024-2',
          'sorger-2024-4',
          'tian-2024',
          // Neuroglancer: cell meshes + transcript points, colored by gene or cell type,
          // with linked heatmap and scatterplot (SpatialData).
          'neuroglancer-merfish',
          // Neuroglancer: 3D cell meshes linked with a 2D OME-TIFF image and an embedding.
          'neuroglancer-sorger-mis',
          // Neuroglancer: multiple segmentation types (glomeruli and nerves) with an image.
          'neuroglancer-washu-kidney',
          // Neuroglancer: tissue-class meshes with custom colors, alongside an image.
          'neuroglancer-kiemen-tissue-classes',
          // Neuroglancer: cell-pair (interaction) types as separate observation types.
          'neuroglancer-mis-gzmb',
          // Neuroglancer: marker selection with centroids, meshes, and an image.
          'neuroglancer-metastatic',
          // Neuroglancer: brain region meshes with points, colored by gene or region.
          'neuroglancer-macosko',
        ],
      },
      {
        id: 'feature-annotation',
        title: 'Annotation and storytelling',
        description: 'Draw and edit annotations directly on top of the data.',
        examples: [
          'annotations-demo-spraggins',
          'annotations-demo-neumann-2',
          'annotations-demo-codeluppi',
          'annotations-demo-minerva-orion',
        ],
      },
      {
        id: 'feature-multi-obs-type-segmentations',
        title: 'Functional tissue units',
        description: 'Segmentations of several kinds of observations, corresponding to different types of functional tissue units, in a single configuration.',
        examples: ['sdata-kpmp-2023'],
      },
      {
        id: 'feature-comparative',
        title: 'Comparative analysis',
        description: 'Compare groups of samples, for example disease versus healthy reference, with views such as volcano plots.',
        // Comparative features are linked rather than listed as example configs.
        links: [
          {
            id: 'comparative-demo',
            title: 'Try the comparative demo',
            description: 'Open Vitessce with comparative analysis views enabled.',
            href: 'https://dev.vitessce.io/?comparative=true',
          },
          {
            id: 'comparative-docs',
            title: 'Comparative analysis documentation',
            description: 'Learn how to prepare data and configure comparative views.',
            href: '/docs/data-comparative/',
          },
        ],
      },
    ],
  },
];

// Returns { [configKey]: [{ label, className }, ...] } based on the
// subsections that define a `pill`.
export function getPillsByConfigKey(sections) {
  const result = {};
  sections.forEach((section) => {
    section.subsections.forEach((subsection) => {
      if (!subsection.pill) return;
      (subsection.examples || []).forEach((configKey) => {
        if (!result[configKey]) result[configKey] = [];
        result[configKey].push(subsection.pill);
      });
    });
  });
  return result;
}
