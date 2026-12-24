import type { Layer, LayerExtension } from '@deck.gl/core';
import type { Model } from '@luma.gl/engine';
import type { ShaderModule } from '@luma.gl/shadertools';

// Viv's 3D extensions ignore transparentColor, and its maximum and minimum
// intensity projections always write an alpha of 1. VolumeLayer blends with
// (SRC_ALPHA, ONE), so a black fragment adds no color but still makes the
// canvas opaque: empty space in the volume's bounding box hides whatever is
// behind the canvas, e.g. the light background. withTransparentColor returns
// a subclass that gives the fragment an alpha of 0 when the projected color
// equals transparentColor, which is what viv's 2D ColorPaletteExtension does
// with the same props.
// The additive extension does not need it, since its alpha already follows
// the intensity.
const transparentColorModule = {
  name: 'transparentColor3D',
  uniformTypes: {
    transparentColor: 'vec3<f32>',
  },
  fs: `uniform transparentColor3DUniforms {
  vec3 transparentColor;
} transparentColor3D;
`,
} satisfies ShaderModule;

const APPLY_TRANSPARENT_COLOR = `
  if (color.rgb == transparentColor3D.transparentColor) {
    color.a = 0.0;
  }
`;

/** The layer that draws a 3D projection extension (viv's XR3DLayer). */
type ProjectionLayer = Layer<{ transparentColor?: number[] | null }> & {
  state: { model?: Model };
};

/** The members of viv's ColorPalette3DExtensions that the subclass uses. */
type ProjectionExtension = LayerExtension & {
  rendering: { _BEFORE_RENDER: string; _RENDER: string; _AFTER_RENDER: string };
  getVivShaderTemplates(): { modules?: ShaderModule[] };
};

/** A viv ColorPalette3DExtensions class. */
export type ProjectionExtensionClass = {
  new (options?: unknown): ProjectionExtension;
  extensionName: string;
};

function createTransparentColorExtension(
  Extension: ProjectionExtensionClass,
): ProjectionExtensionClass {
  return class TransparentColorExtension extends Extension {
    static extensionName = `TransparentColor${Extension.extensionName}`;

    constructor(options?: unknown) {
      super(options);
      // XR3DLayer reads the shader snippets from the extension instance.
      this.rendering = {
        ...this.rendering,
        // eslint-disable-next-line no-underscore-dangle
        _AFTER_RENDER: `${this.rendering._AFTER_RENDER}${APPLY_TRANSPARENT_COLOR}`,
      };
    }

    // viv calls this with the layer as `this`, like deck.gl's getShaders.
    getVivShaderTemplates() {
      const templates = super.getVivShaderTemplates() || {};
      return {
        ...templates,
        modules: [...(templates.modules || []), transparentColorModule],
      };
    }

    // deck.gl draws the extensions before the layer, so the uniform is set
    // on the model that XR3DLayer then draws.
    draw(this: ProjectionLayer, params: unknown, extension: this) {
      super.draw.call(this, params, extension);
      const { transparentColor } = this.props;
      this.state.model?.shaderInputs.setProps({
        transparentColor3D: {
          transparentColor: (transparentColor || [0, 0, 0]).map(v => v / 255),
        },
      });
    }
  };
}

// deck.gl only keeps a layer's shaders when its extensions have the same
// constructors as before, so each viv extension must always map to the same
// subclass. Otherwise XR3DLayer would recompile its shaders on every render.
const transparentColorExtensions = new WeakMap<
  ProjectionExtensionClass, ProjectionExtensionClass
>();

/**
 * Wrap one of viv's 3D projection extensions so that fragments whose
 * projected color equals the layer's transparentColor get an alpha of 0.
 * Returns the same subclass every time it is called with the same extension.
 * @param Extension A viv ColorPalette3DExtensions class.
 * @returns The wrapped extension class.
 */
export function withTransparentColor(
  Extension: ProjectionExtensionClass,
): ProjectionExtensionClass {
  let Wrapped = transparentColorExtensions.get(Extension);
  if (!Wrapped) {
    Wrapped = createTransparentColorExtension(Extension);
    transparentColorExtensions.set(Extension, Wrapped);
  }
  return Wrapped;
}
