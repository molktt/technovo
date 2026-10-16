// Apriori Algorithm - Fungsi murni untuk mining aturan asosiasi
// Implementasi manual tanpa library eksternal

/**
 * Generate semua subset dari sebuah itemset (kecuali kosong dan whole)
 * @param {Set} itemset
 * @returns {Set[]} Array dari subset
 */
function getSubsets(itemset) {
  const items = Array.from(itemset);
  const subsets = [];
  const n = items.length;

  for (let mask = 1; mask < (1 << n) - 1; mask++) {
    const subset = new Set();
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) {
        subset.add(items[i]);
      }
    }
    subsets.push(subset);
  }

  return subsets;
}

/**
 * Generate kandidat untuk level k dari frequent itemsets level k-1
 * Menggunakan join: prefix + prefix, lalu prune subset yang tidak frequent
 * @param {Set[]} frequentKMinus1 - Frequent itemsets level k-1
 * @param {number} k - Level yang ingin dihasilkan
 * @returns {Set[]}
 */
export function generateKandidat(frequentKMinus1, k) {
  if (k === 1) {
    // Kandidat 1-itemset: semua item unik
    const items = new Set();
    for (const itemset of frequentKMinus1) {
      for (const item of itemset) {
        items.add(item);
      }
    }
    return Array.from(items).map(item => new Set([item]));
  }

  const kandidat = [];
  const n = frequentKMinus1.length;

  // Join: gabungkan itemset dengan prefix sama
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const itemset1 = frequentKMinus1[i];
      const itemset2 = frequentKMinus1[j];

      // Cek apakah bisa di-join
      // Untuk k > 2: items[0..k-3] harus sama, items[k-2] < items[k-1]
      const arr1 = Array.from(itemset1);
      const arr2 = Array.from(itemset2);

      let canJoin = true;
      for (let m = 0; m < k - 2; m++) {
        if (arr1[m] !== arr2[m]) {
          canJoin = false;
          break;
        }
      }

      if (canJoin && arr1[k - 2] !== arr2[k - 2]) {
        // Join: gabungkan dengan item terakhir dari arr2
        const newSet = new Set(itemset1);
        newSet.add(arr2[k - 2]);
        kandidat.push(newSet);
      }
    }
  }

  // Prune: hapus kandidat yang memiliki subset yang tidak frequent
  const kandidatTerfilter = [];
  for (const candidate of kandidat) {
    let valid = true;
    const subsets = getSubsets(candidate);

    // Cek setiap (k-1)-subset
    for (const subset of subsets) {
      if (subset.size === k - 1) {
        const isFrequent = frequentKMinus1.some(f =>
          f.size === k - 1 &&
          Array.from(subset).every(item => f.has(item))
        );

        if (!isFrequent) {
          valid = false;
          break;
        }
      }
    }

    if (valid) {
      kandidatTerfilter.push(candidate);
    }
  }

  return kandidatTerfilter;
}

/**
 * Hitung support count untuk sebuah itemset menggunakan tid-list
 * @param {Map<number, Set>} tidLists - Mapping transaksi ID ke set item
 * @param {Set} itemset - Itemset yang akan dihitung
 * @returns {number} Jumlah transaksi yang mengandung itemset
 */
function hitungSupportCount(tidLists, itemset) {
  let count = 0;
  const items = Array.from(itemset);

  for (const [, transactionItems] of tidLists) {
    // Cek apakah semua item ada dalam transaksi
    if (items.every(item => transactionItems.has(item))) {
      count++;
    }
  }

  return count;
}

/**
 * Hitung support untuk sebuah itemset
 * @param {Map<number, Set>} tidLists - Mapping transaksi ID ke set item
 * @param {Set} itemset - Itemset yang akan dihitung
 * @returns {number} Nilai support (0-1)
 */
export function hitungSupport(tidLists, itemset) {
  const totalTransactions = tidLists.size;
  if (totalTransactions === 0) return 0;

  const count = hitungSupportCount(tidLists, itemset);
  return count / totalTransactions;
}

/**
 * Algoritma Apriori lengkap
 * @param {Object[]} transaksi - Array transaksi {id_pesanan, items: number[]}
 * @param {Object} options - Opsi
 * @returns {Object} {frequentItemsets: Map, rules: Object[]}
 */
export function apriori(transaksi, options = {}) {
  const {
    minSupport = 0.02,
    minConfidence = 0.5,
    minCount = 2,
    maxLen = 3,
    maxConsequent = 1,
  } = options;

  // Build tid-lists
  const tidLists = new Map();
  for (const trx of transaksi) {
    tidLists.set(trx.id_pesanan, new Set(trx.items));
  }

  const totalTransactions = tidLists.size;
  const minCountAbs = Math.max(minCount, Math.ceil(minSupport * totalTransactions));

  let frequentItemsets = new Map(); // key: size, value: array of {itemset, support, count}
  let allFrequent = []; // Semua frequent itemsets untuk generate rules

  // Level 1: Frequent 1-itemsets
  const itemCount = new Map();
  for (const [, items] of tidLists) {
    for (const item of items) {
      itemCount.set(item, (itemCount.get(item) || 0) + 1);
    }
  }

  let currentLevel = [];
  for (const [item, count] of itemCount) {
    const support = count / totalTransactions;
    if (count >= minCountAbs) {
      const itemset = new Set([item]);
      currentLevel.push({ itemset, support, count });
      allFrequent.push({ itemset, support, count });
    }
  }
  frequentItemsets.set(1, currentLevel);

  // Level 2+: Apriori generation
  let k = 2;
  while (currentLevel.length > 0 && k <= maxLen) {
    // Generate kandidat
    const kandidat = generateKandidat(currentLevel.map(f => f.itemset), k);

    // Hitung support untuk kandidat
    const newLevel = [];
    for (const itemset of kandidat) {
      const count = hitungSupportCount(tidLists, itemset);
      const support = count / totalTransactions;

      if (count >= minCountAbs) {
        newLevel.push({ itemset, support, count });
        allFrequent.push({ itemset, support, count });
      }
    }

    frequentItemsets.set(k, newLevel);
    currentLevel = newLevel;
    k++;
  }

  // Generate rules
  const rules = generateRulesFromFrequent(allFrequent, tidLists, {
    minConfidence,
    minCount: minCountAbs,
    maxConsequent,
  });

  return {
    frequentItemsets,
    rules,
    stats: {
      totalTransactions,
      minSupportAbs: minCountAbs,
      totalFrequentItemsets: allFrequent.length,
      totalRules: rules.length,
    },
  };
}

/**
 * Generate aturan asosiasi dari frequent itemsets
 * @param {Object[]} frequentItemsets - Array {itemset, support, count}
 * @param {Map<number, Set>} tidLists - Tid-lists
 * @param {Object} options - Opsi
 * @returns {Object[]}
 */
function generateRulesFromFrequent(frequentItemsets, tidLists, options) {
  const { minConfidence, minCount, maxConsequent } = options;
  const totalTransactions = tidLists.size;
  const rules = [];

  // Filter hanya itemsets dengan size >= 2
  const candidates = frequentItemsets.filter(f => f.itemset.size >= 2);

  for (const { itemset, support: supportAntecedent, count } of candidates) {
    // Generate semua kemungkinan consequent
    const items = Array.from(itemset);

    // Subsets sebagai consequent (kecuali kosong dan whole)
    for (let consequentSize = 1;
         consequentSize <= Math.min(maxConsequent, itemset.size - 1);
         consequentSize++) {

      // Generate semua kombinasi consequent dari items
      const consequentCombinations = getCombinations(items, consequentSize);

      for (const consequentItems of consequentCombinations) {
        const antecedentSet = new Set(itemset);
        consequentItems.forEach(item => antecedentSet.delete(item));

        // Hitung support antecedent
        const antecedentCount = hitungSupportCount(tidLists, antecedentSet);
        if (antecedentCount === 0) continue;

        // Confidence = support(A∪B) / support(A)
        const confidence = count / antecedentCount;

        if (confidence >= minConfidence) {
          // Support consequent
          const consequentCount = hitungSupportCount(tidLists, new Set(consequentItems));
          const supportConsequent = consequentCount / totalTransactions;

          // Lift = confidence / support(consequent)
          const lift = supportConsequent > 0 ? confidence / supportConsequent : 0;

          // Filter: antecedent dan consequent harus berbeda
          if (antecedentSet.size > 0 && consequentItems.length > 0) {
            rules.push({
              antecedent: Array.from(antecedentSet),
              consequent: consequentItems,
              support: count / totalTransactions,
              confidence,
              lift,
              count,
            });
          }
        }
      }
    }
  }

  // Urutkan: lift DESC, confidence DESC
  rules.sort((a, b) => {
    if (b.lift !== a.lift) return b.lift - a.lift;
    return b.confidence - a.confidence;
  });

  return rules;
}

/**
 * Generate kombinasi item untuk consequent
 * @param {any[]} items - Array item
 * @param {number} k - Ukuran kombinasi
 * @returns {any[][]}
 */
function getCombinations(items, k) {
  const results = [];
  const n = items.length;

  function backtrack(start, current) {
    if (current.length === k) {
      results.push([...current]);
      return;
    }

    for (let i = start; i < n; i++) {
      current.push(items[i]);
      backtrack(i + 1, current);
      current.pop();
    }
  }

  backtrack(0, []);
  return results;
}

/**
 * Filter aturan berdasarkan segmen
 * @param {Object[]} rules - Semua aturan
 * @param {Map<number, Set>} tidLists - Tid-lists untuk segmen
 * @param {number} minSupport
 * @param {number} minConfidence
 * @returns {Object[]}
 */
export function filterRulesBySegment(rules, tidLists, minSupport, minConfidence) {
  const totalTransactions = tidLists.size;
  const minCountAbs = Math.max(2, Math.ceil(minSupport * totalTransactions));

  return rules.filter(rule => {
    // Hitung ulang confidence untuk segmen ini
    const antecedentSet = new Set(rule.antecedent);
    const antecedentCount = hitungSupportCount(tidLists, antecedentSet);

    if (antecedentCount < minCountAbs) return false;

    // Confidence dihitung ulang
    const confidence = rule.count / antecedentCount;
    if (confidence < minConfidence) return false;

    return true;
  });
}

export default {
  generateKandidat,
  hitungSupport,
  apriori,
  filterRulesBySegment,
};
