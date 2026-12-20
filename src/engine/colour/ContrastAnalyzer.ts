import { contrastRatio, relativeLuminance } from './ColourUtils';

export interface ContrastEvaluation {
  ratio: number;
  passesLargeText: boolean; // WCAG AA large >= 3.0
  passesNormalText: boolean; // WCAG AA normal >= 4.5
  recommendation: 'good' | 'add-outline-or-shadow' | 'switch-to-light' | 'switch-to-dark';
  suggestedColor: string;
}

export function evaluateColourContrast(
  textHex: string,
  backgroundHex: string
): ContrastEvaluation {
  const ratio = Math.round(contrastRatio(textHex, backgroundHex) * 100) / 100;
  const bgLuma = relativeLuminance(backgroundHex);

  if (ratio >= 4.5) {
    return {
      ratio,
      passesLargeText: true,
      passesNormalText: true,
      recommendation: 'good',
      suggestedColor: textHex,
    };
  }

  if (ratio >= 3.0) {
    return {
      ratio,
      passesLargeText: true,
      passesNormalText: false,
      recommendation: 'add-outline-or-shadow',
      suggestedColor: bgLuma < 0.45 ? '#F7F7F2' : '#111114',
    };
  }

  return {
    ratio,
    passesLargeText: false,
    passesNormalText: false,
    recommendation: bgLuma < 0.45 ? 'switch-to-light' : 'switch-to-dark',
    suggestedColor: bgLuma < 0.45 ? '#F7F7F2' : '#111114',
  };
}

export function recommendTextColour(backgroundHex: string): string {
  return relativeLuminance(backgroundHex) < 0.45 ? '#F7F7F2' : '#111114';
}
