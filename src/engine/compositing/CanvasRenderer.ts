/**
 * Pure pixel-level alpha compositing function for unit testing and exact math verification.
 * Output = foreground * alpha + base * (1 - alpha)
 * All ImageData arrays must have identical width * height * 4 byte length.
 */
export function compositeAlphaPixels(
  videoPixels: Uint8ClampedArray,
  basePixels: Uint8ClampedArray,
  alphaMask: Uint8ClampedArray,
  foregroundOpacity = 1
): Uint8ClampedArray {
  const pixelCount = alphaMask.length;
  const output = new Uint8ClampedArray(pixelCount * 4);
  const clampedOpacity = Math.max(0, Math.min(1, foregroundOpacity));

  for (let i = 0; i < pixelCount; i++) {
    const a = (alphaMask[i] / 255) * clampedOpacity;
    const invA = 1 - a;
    const offset = i * 4;

    output[offset] = Math.round(videoPixels[offset] * a + basePixels[offset] * invA);
    output[offset + 1] = Math.round(videoPixels[offset + 1] * a + basePixels[offset + 1] * invA);
    output[offset + 2] = Math.round(videoPixels[offset + 2] * a + basePixels[offset + 2] * invA);
    output[offset + 3] = 255;
  }

  return output;
}
