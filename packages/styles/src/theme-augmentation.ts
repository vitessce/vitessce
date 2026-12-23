// Declares the custom palette colors and theme values of the Vitessce themes
// (defined in @vitessce/vit-s shared-mui/styles.ts), so that makeStyles callbacks
// can read them from the theme with types.
// Reference: https://mui.com/material-ui/customization/palette/#typescript

type VitessceColors = {
  primaryBackground: string;
  primaryBackgroundHighlight: string;
  primaryBackgroundInput: string;
  primaryBackgroundDim: string;
  primaryBackgroundLight: string;
  primaryForeground: string;
  primaryForegroundL5: string;
  primaryForegroundL10: string;
  primaryForegroundD15: string;
  primaryForegroundDim: string;
  primaryForegroundActive: string;
  secondaryBackground: string;
  secondaryBackgroundDim: string;
  secondaryForeground: string;
  gridLayoutBackground: string;
  paperBackground: string;
  cardBorder: string;
  cardInfoBorder: string;
  tooltipText: string;
  white: string;
  grayLight: string;
  grayMid: string;
  grayDark: string;
  black: string;
  grayDarkL5: string;
  grayDarkD15: string;
  grayMidL10: string;
  grayLightL10: string;
};

declare module '@mui/material/styles' {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Palette extends VitessceColors {}
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface PaletteOptions extends Partial<VitessceColors> {}
  interface Theme {
    cardBorderSize: string;
  }
  interface ThemeOptions {
    cardBorderSize?: string;
  }
}

export {};
