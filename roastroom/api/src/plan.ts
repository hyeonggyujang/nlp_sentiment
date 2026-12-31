export function planBean(orderedG: number, stockG: number, sizeG: number) {
  const need = Math.max(0, orderedG - stockG);
  const batches = Math.ceil(need / sizeG);   // 정수 g이라 부동소수점 보정 불필요
  return { need, batches, leftover: stockG + batches * sizeG - orderedG };
}