import { Color } from 'three';

import { COLOR_PALETTE } from '../core/palette';

export function toColor(colorId: string): Color {
  return new Color(COLOR_PALETTE[colorId] ?? colorId);
}

export function brighten(color: Color, amount: number): Color {
  return color.clone().lerp(new Color('#ffffff'), amount);
}
