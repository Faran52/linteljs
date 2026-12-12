// Each axis is a key and its value; a key a case lacks gives it no pairs on that axis.
export const coveringSubset = <T>(cases: T[], axesOf: (item: T) => Record<string, string>): T[] => {
  // Each axis value as a small integer and each pair as left * count + right, so a case costs one lookup per axis
  // rather than a string per pair, and a round scores a candidate by array reads.
  const valueIds = new Map<string, number>();

  const idOf = (value: string): number => {
    const known = valueIds.get(value) ?? valueIds.size;

    valueIds.set(value, known);

    return known;
  };

  const interned = cases
    .map((item) => {
      const named = axesOf(item);
      const axes = Object.entries(named)
        .map(([axis, value]) => {
          return idOf(`${axis}:${value}`);
        });
      const internedCase = {
        item,
        axes,
      };

      return internedCase;
    });
  const valueCount = valueIds.size;
  const scored = interned
    .map(({ item, axes }) => {
      const pairs = axes
        .flatMap((left, axis) => {
          return axes
            .slice(axis + 1)
            .map((right) => {
              return left * valueCount + right;
            });
        });

      // A gain only falls as pairs are covered, so a stale one bounds it.
      const scoredCase = {
        item,
        pairs,
        staleGain: pairs.length,
      };

      return scoredCase;
    });
  const uncovered = new Uint8Array(valueCount * valueCount)
    .fill(1);

  const gainOf = (pairs: number[]): number => {
    return pairs
      .filter((pair) => {
        return uncovered[pair] === 1;
      }).length;
  };

  type Scored = (typeof scored)[number];

  // A candidate that cannot beat the leader is not rescored, and the picks match a full rescore.
  const bestCandidate = (): Scored | undefined => {
    let best: Scored | undefined;
    let bestGain = 0;

    for (const candidate of scored) {
      if (candidate.staleGain > bestGain) {
        candidate.staleGain = gainOf(candidate.pairs);

        // Strictly greater, so a tie goes to the earlier case and a label names the same case every run.
        if (candidate.staleGain > bestGain) {
          best = candidate;
          bestGain = candidate.staleGain;
        }
      }
    }

    return best;
  };

  const chosen: T[] = [];
  let picked = bestCandidate();

  while (picked !== undefined) {
    for (const pair of picked.pairs) {
      uncovered[pair] = 0;
    }

    chosen.push(picked.item);
    picked = bestCandidate();
  }

  return chosen;
};
