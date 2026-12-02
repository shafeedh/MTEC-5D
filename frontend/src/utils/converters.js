/**
 * Unit conversion utilities between Inches and Centimetres
 * 1 inch = 2.54 cm
 */

export function roundTo2(num) {
  if (num === null || num === undefined || num === '' || isNaN(Number(num))) {
    return null;
  }
  return Math.round(Number(num) * 100) / 100;
}

export function inchesToCm(inches) {
  const val = roundTo2(inches);
  if (val === null) return '';
  return (Math.round(val * 2.54 * 100) / 100).toFixed(2);
}

export function cmToInches(cm) {
  const val = roundTo2(cm);
  if (val === null) return '';
  return (Math.round((val / 2.54) * 100) / 100).toFixed(2);
}

export function formatDisplaySize(inches, cm) {
  if (inches && cm) {
    return `${inches}" (${cm} cm)`;
  }
  if (inches) {
    return `${inches}" (${inchesToCm(inches)} cm)`;
  }
  if (cm) {
    return `${cmToInches(cm)}" (${cm} cm)`;
  }
  return 'Not specified';
}
