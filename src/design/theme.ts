// Fluent theme in the look of the TEAMWORK guide: Tahoma, dark red (#C00000) with white text, #333333 body text.
// Everything that is not a Fluent token (bars, section headings, the sidebar) is styled in app/globals.css
// from the same colours.
import { createLightTheme, type BrandVariants, type Theme } from '@fluentui/react-components';

const brand: BrandVariants = {
  10: '#200000', 20: '#380000', 30: '#500000', 40: '#600000', 50: '#700000', 60: '#800000', 70: '#a00000', 80: '#c00000',
  90: '#d11a1a', 100: '#dc3a3a', 110: '#e55a5a', 120: '#ec7a7a', 130: '#f29b9b', 140: '#f7bcbc', 150: '#fbdada', 160: '#fef2f2',
};

export const teamworkTheme: Theme = {
  ...createLightTheme(brand),
  fontFamilyBase: 'Tahoma, Verdana, "Segoe UI", sans-serif',
  colorNeutralForeground1: '#333333',
  colorNeutralForeground2: '#595959',
  colorNeutralStroke1: '#999999',
  colorBrandForegroundLink: '#c00000',
  colorBrandForegroundLinkHover: '#800000',
};
