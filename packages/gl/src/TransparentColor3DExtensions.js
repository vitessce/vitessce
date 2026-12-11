import { ColorPalette3DExtensions } from '@hms-dbmi/viv';

// Viv's 3D extensions ignore transparentColor, and its maximum and minimum
// intensity projections always write an alpha of 1. VolumeLayer blends with
// (SRC_ALPHA, ONE), so a black fragment adds no color but still makes the
// canvas opaque: empty space in the volume's bounding box hides whatever is
// behind the canvas, e.g. the light background. These subclasses give the
// fragment an alpha of 0 when the projected color equals transparentColor,
// which is what viv's 2D ColorPaletteExtension does with the same props.
// The additive extension is not wrapped, since its alpha already follows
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
};

const APPLY_TRANSPARENT_COLOR = `
  if (color.rgb == transparentColor3D.transparentColor) {
    color.a = 0.0;
  }
`;

function withTransparentColor(Extension) {
  const TransparentColorExtension = class extends Extension {
    constructor(...args) {
      super(...args);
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
    draw(params, extension) {
      super.draw(params, extension);
      const { transparentColor } = this.props;
      this.state.model?.shaderInputs.setProps({
        transparentColor3D: {
          transparentColor: (transparentColor || [0, 0, 0]).map(v => v / 255),
        },
      });
    }
  };
  TransparentColorExtension.extensionName = `TransparentColor${Extension.extensionName}`;
  return TransparentColorExtension;
}

export const TransparentColor3DExtensions = {
  MaximumIntensityProjectionExtension: withTransparentColor(
    ColorPalette3DExtensions.MaximumIntensityProjectionExtension,
  ),
  MinimumIntensityProjectionExtension: withTransparentColor(
    ColorPalette3DExtensions.MinimumIntensityProjectionExtension,
  ),
};
