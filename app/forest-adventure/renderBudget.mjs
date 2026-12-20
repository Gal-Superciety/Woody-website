/** Canvas raster size and visual culling only; physics keeps world coordinates. */
export function forestViewport(width, height, worldHeight = 540, minimumWorldWidth = 960) {
  const hasSize = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;
  const logicalWidth = hasSize
    ? Math.max(minimumWorldWidth, Math.min(2400, Math.round(worldHeight * width / height)))
    : minimumWorldWidth;
  const backingWidth = hasSize && width < 650
    ? Math.min(logicalWidth, Math.max(480, Math.round(width * 1.5)))
    : logicalWidth;
  return { logicalWidth, backingWidth, backingHeight: Math.round(worldHeight * backingWidth / logicalWidth) };
}

export function visibleForestSpan(x, width, camera, viewWidth, padding = 96) {
  return x + width >= camera - padding && x <= camera + viewWidth + padding;
}
