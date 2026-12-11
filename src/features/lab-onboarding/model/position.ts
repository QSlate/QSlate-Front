export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

interface CardPlacement {
  readonly left: number;
  readonly top: number;
  readonly spotlight: Rect | null;
}

const EDGE = 12;
const GAP = 12;

export function clipRect(rect: Rect, bounds: Rect): Rect | null {
  const left = Math.max(rect.left, bounds.left);
  const top = Math.max(rect.top, bounds.top);
  const right = Math.min(rect.right, bounds.right);
  const bottom = Math.min(rect.bottom, bounds.bottom);
  return right - left < 12 || bottom - top < 12
    ? null
    : { left, top, right, bottom };
}

export function placeCard(
  viewport: Rect,
  card: { width: number; height: number },
  target: Rect | null,
  alignment: 'start' | 'end' | 'side'
): CardPlacement {
  const minX = viewport.left + EDGE;
  const minY = viewport.top + EDGE;
  const maxX = Math.max(minX, viewport.right - EDGE - card.width);
  const maxY = Math.max(minY, viewport.bottom - EDGE - card.height);
  const centerX = (minX + maxX) / 2;

  if (!target) {
    return { left: centerX, top: maxY, spotlight: null };
  }

  const anchorX = alignment === 'end' ? target.right - card.width : target.left;
  const alignedX = Math.max(minX, Math.min(maxX, anchorX));
  const alignedY = Math.max(minY, Math.min(maxY, target.top));
  const below = { left: alignedX, top: target.bottom + GAP };
  const above = { left: alignedX, top: target.top - card.height - GAP };
  const right = { left: target.right + GAP, top: alignedY };
  const left = { left: target.left - card.width - GAP, top: alignedY };
  const fits = (point: { left: number; top: number }) =>
    point.left >= minX &&
    point.left <= maxX &&
    point.top >= minY &&
    point.top <= maxY;

  const compact = viewport.right - viewport.left < 600;
  const candidates =
    alignment === 'side'
      ? [right, left, below, above]
      : [below, above, right, left];
  const adjacent = compact ? undefined : candidates.find(fits);
  if (adjacent) return { ...adjacent, spotlight: target };

  // A broad workspace can fill the viewport. Leave its upper area in view
  // above the bottom card. For a small control near the bottom, dock above it.
  const cropped = clipRect(target, {
    ...viewport,
    bottom: maxY - GAP,
  });
  const tallTarget = target.bottom - target.top > card.height;
  if (cropped && (target.bottom <= maxY - GAP || tallTarget || !fits(above))) {
    return { left: centerX, top: maxY, spotlight: cropped };
  }
  if (fits(above)) return { ...above, spotlight: target };
  return { left: centerX, top: maxY, spotlight: null };
}
