import { FullOptimizationSolution } from '../../types/cutting';

export const buildSolutionSignature = (sol: FullOptimizationSolution): string => {
  const cardKeys = sol.rows
    .map((row) => {
      const lengths: number[] = [];
      for (const p of row.pieces) {
        const qty = Math.max(0, Math.round(p.count || 0));
        for (let i = 0; i < qty; i++) {
          lengths.push(p.length);
        }
      }
      lengths.sort((a, b) => a - b);
      return `${row.barSize}|${lengths.join(',')}|${row.barsCount}|${row.reusableRemnant || 0}|${row.scrapRemnant || 0}`;
    })
    .sort();

  const unplacedMap = new Map<number, number>();
  for (const u of sol.unplacedDemand || []) {
    const qty = Math.max(0, Math.round(u.quantity || 0));
    if (qty > 0) {
      unplacedMap.set(u.length, (unplacedMap.get(u.length) || 0) + qty);
    }
  }
  const unplacedKey = Array.from(unplacedMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([len, qty]) => `${len}:${qty}`)
    .join(',');

  return `${cardKeys.join(';')}||${unplacedKey}`;
};
