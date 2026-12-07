(function () {
  'use strict';

  const groupSize = 5;
  const largestNumber = 16;
  let catalog;

  function solveGroup(group) {
    if (!Array.isArray(group) || group.length !== groupSize) return null;
    const values = new Set(group);
    if (values.size !== groupSize) return null;
    for (const value of values) {
      if (!Number.isSafeInteger(value) || value <= 0) return null;
    }

    let solution = null;
    for (let a = 0; a < group.length; a++) {
      for (let b = a + 1; b < group.length; b++) {
        const answer = group[a] + group[b];
        if (!values.has(answer)) continue;
        if (solution) return null;
        solution = { answer, pair: [group[a], group[b]] };
      }
    }
    return solution;
  }

  function buildCatalog() {
    const byAnswer = new Map();
    const validGroups = [];
    // Visit each of the 4,368 five-number combinations once. Drawing a new
    // puzzle from this catalog never needs to retry random candidates.
    function enumerate(group, nextValue) {
      if (group.length === groupSize) {
        const solution = solveGroup(group);
        if (solution) {
          if (!byAnswer.has(solution.answer)) byAnswer.set(solution.answer, []);
          byAnswer.get(solution.answer).push(group);
          validGroups.push(group);
        }
        return;
      }
      const lastPossible = largestNumber - (groupSize - group.length) + 1;
      for (let value = nextValue; value <= lastPossible; value++) {
        enumerate([...group, value], value + 1);
      }
    }
    enumerate([], 1);
    // Keep an alternative for every target, even after excluding the final
    // template itself from the five opening groups.
    const finals = validGroups.filter(group =>
      group.every(value => byAnswer.get(value)?.length > 1)
    );
    return { byAnswer, finals };
  }

  function seededRandom(seed) {
    // Hash the seed into 32 bits (FNV-1a), then draw with Mulberry32.
    let state = 2166136261;
    const key = String(seed);
    for (let i = 0; i < key.length; i++) {
      state = Math.imul(state ^ key.charCodeAt(i), 16777619);
    }
    return function nextRandom() {
      state = (state + 0x6d2b79f5) >>> 0;
      let bits = Math.imul(state ^ (state >>> 15), state | 1);
      bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
      return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(group, random) {
    const result = [...group];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function createPuzzle(seed = Math.random()) {
    if (!catalog) catalog = buildCatalog();
    const random = seededRandom(seed);
    const pick = groups => groups[Math.floor(random() * groups.length)];

    // Build backwards: choose a solvable final first, then work out which
    // five groups will award its numbers in the player's display order.
    const finalTemplate = pick(catalog.finals);
    const final = shuffle(finalTemplate, random);
    const groups = final.map(answer => {
      const choices = catalog.byAnswer.get(answer).filter(group => group !== finalTemplate);
      return shuffle(pick(choices), random);
    });
    return { groups, final };
  }

  const api = Object.freeze({ createPuzzle, solveGroup });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.SumaEngine = api;
})();
