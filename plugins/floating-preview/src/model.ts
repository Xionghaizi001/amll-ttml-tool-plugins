export type Frame = { left: number; top: number; width: number; height: number };

export function fit(frame: Frame, viewportWidth: number, viewportHeight: number): Frame {
  const width = Math.min(viewportWidth, Math.max(240, frame.width));
  const height = Math.min(viewportHeight, Math.max(160, frame.height));
  return {
    width, height,
    left: Math.max(0, Math.min(frame.left, viewportWidth - width)),
    top: Math.max(0, Math.min(frame.top, viewportHeight - height)),
  };
}
