import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" fill="none" accessibilityLabel="MiseMate">
      <Rect width={32} height={32} rx={9} fill="#FC8019" />
      <Path
        d="M16 6.5C11.8 6.5 8.5 9.8 8.5 13.9C8.5 19.3 15.2 25.1 15.5 25.4C15.8 25.6 16.2 25.6 16.5 25.4C16.8 25.1 23.5 19.3 23.5 13.9C23.5 9.8 20.2 6.5 16 6.5Z"
        fill="#FFFFFF"
      />
      <Path
        d="M13 13.4C13 11.9 14.3 11 16 11C17.6 11 18.7 11.7 18.8 12.9H16.9C16.8 12.4 16.5 12.1 15.9 12.1C15.3 12.1 14.9 12.4 14.9 12.9C14.9 13.4 15.4 13.6 16.4 13.8C17.9 14.1 19 14.7 19 16.1C19 17.6 17.7 18.6 15.9 18.6C14.1 18.6 12.9 17.7 12.8 16.3H14.7C14.8 17 15.3 17.4 16 17.4C16.7 17.4 17.1 17 17.1 16.5C17.1 16 16.6 15.7 15.6 15.5C14.1 15.2 13 14.7 13 13.4Z"
        fill="#FC8019"
      />
    </Svg>
  );
}
