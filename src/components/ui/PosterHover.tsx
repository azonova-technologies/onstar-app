/**
 * Poster hover is lift-only (`useMouseHover` on the card). No gradient bloom / sheen overlay.
 * Kept as a no-op export so call sites stay stable.
 */
export function PosterHover(_props: { hovered: boolean; radius?: number }) {
  return null;
}
