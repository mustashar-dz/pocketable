import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { rtl } from '@/text';

/** One small set of line icons, drawn on a 24 by 24 grid. */
const PATHS = {
  home: 'M4 10.6 12 4l8 6.6V19a1 1 0 0 1-1 1h-4.6v-5.4H9.6V20H5a1 1 0 0 1-1-1z',
  shop: 'M5.2 8.5h13.6l1 10.4a1 1 0 0 1-1 1.1H5.2a1 1 0 0 1-1-1.1zM8.6 11V7.4a3.4 3.4 0 0 1 6.8 0V11',
  journal: 'M12 6.8C10 5.3 7.4 4.8 4 5v13c3.4-.2 6 .3 8 1.8 2-1.5 4.6-2 8-1.8V5c-3.4-.2-6 .3-8 1.8zm0 0v13',
  pages: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z',
  saved: 'M6.5 4.5h11V20L12 15.8 6.5 20z',
  contact: 'M12 21s6.8-5.7 6.8-11A6.8 6.8 0 0 0 5.2 10c0 5.3 6.8 11 6.8 11zM12 12.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z',
  search: 'M10.8 17.6a6.8 6.8 0 1 0 0-13.6 6.8 6.8 0 0 0 0 13.6zM20 20l-4.3-4.3',
  back: 'M14.5 5 7.5 12l7 7',
  forward: 'M9.5 5l7 7-7 7',
  share: 'M12 15V3.8M7.8 7.6 12 3.6l4.2 4M7.5 11H5.5v9h13v-9h-2',
  call: 'M5 4.5h3.6l1.6 4.3-2.2 1.6a12 12 0 0 0 5.6 5.6l1.6-2.2 4.3 1.6V19a1.3 1.3 0 0 1-1.4 1.3A15 15 0 0 1 3.7 5.9 1.3 1.3 0 0 1 5 4.5z',
  email: 'M3.8 6h16.4v12H3.8zM4.2 6.6 12 12.8l7.8-6.2',
  map: 'M9 5 3.8 7v12.5L9 17.5m0-12.5 6 2.5m-6-2.5v12.5m6-10 5.2-2V17.5L15 19.5m0-12v12m0 0-6-2',
  whatsapp: 'M4 20l1.2-4.1A8 8 0 1 1 8.3 19zM9 8.6c-.6 3 3.4 7 6.4 6.4l.4-1.7-1.9-.9-.9.9c-1-.5-1.7-1.2-2.2-2.2l.9-.9-.9-1.9z',
  close: 'M6 6l12 12M18 6 6 18',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24, color, fill, style }: { name: IconName; size?: number; color: string; fill?: boolean; style?: StyleProp<ViewStyle> }) {
  // Arrows point the other way when the page is read from right to left.
  const flip = rtl && (name === 'back' || name === 'forward');
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={[flip && { transform: [{ scaleX: -1 }] }, style]} accessible={false}>
      <Path d={PATHS[name]} stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" fill={fill ? color : 'none'} />
    </Svg>
  );
}
