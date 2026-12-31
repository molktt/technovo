// Apriori Algorithm - Fungsi murni untuk mining aturan asosiasi
// Implementasi manual tanpa library eksternal

// Nilai bawaan parameter Apriori.
// Bawaan ini dipakai seluruh halaman analisis, supaya tabel, grafik, kartu
// ringkasan, dan rekomendasi memakai parameter yang sama.
export const MIN_SUPPORT_BAWAAN = 0.02;
export const MIN_CONFIDENCE_BAWAAN = 0.3;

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
  const sudahAda = new Set();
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

    // Kandidat yang sama bisa muncul lebih dari sekali dari pasangan join berbeda
    const kunci = Array.from(candidate).map(String).sort().join('|');
    if (valid && !sudahAda.has(kunci)) {
      sudahAda.add(kunci);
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
 * Urutkan item dalam satu transaksi.
 * Item bisa id produk (angka) atau nama jenis produk (teks).
 * Urutan dibutuhkan agar gabung kandidat memakai awalan yang sama.
 * @param {Array} items - Item dalam satu transaksi
 * @returns {Array} Item unik yang sudah diurutkan
 */
function urutkanItem(items) {
  return [...new Set(items)].sort((a, b) => {
    if (typeof a === 'number' && typeof b === 'number') return a - b;
    return String(a).localeCompare(String(b), 'id-ID');
  });
}

/**
 * Bangun tid-lists dari daftar transaksi
 * @param {Object[]} transaksi - Array transaksi {id_pesanan, items: number[]}
 * @returns {Map<number, Set>}
 */
export function buildTidLists(transaksi) {
  const tidLists = new Map();
  for (const trx of transaksi) {
    tidLists.set(trx.id_pesanan, new Set(urutkanItem(trx.items)));
  }
  return tidLists;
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
 * Validasi dan normalisasi parameter Apriori
 * Nilai di luar rentang yang sah memakai nilai bawaan
 * @param {Object} options - Opsi mentah
 * @returns {{minSupport: number, minConfidence: number, minCount: number, minLift: number, maxLen: number, maxConsequent: number}}
 */
export function normalisasiParameter(options = {}) {
  const angka = (nilai, bawaan) => {
    const n = Number(nilai);
    return Number.isFinite(n) ? n : bawaan;
  };

  const minSupport = angka(options.minSupport, MIN_SUPPORT_BAWAAN);
  const minConfidence = angka(options.minConfidence, MIN_CONFIDENCE_BAWAAN);
  const minCount = Math.floor(angka(options.minCount, 2));
  const minLift = angka(options.minLift, 1);
  const maxLen = Math.floor(angka(options.maxLen, 3));
  const maxConsequent = Math.floor(angka(options.maxConsequent, 1));

  return {
    minSupport: minSupport >= 0 && minSupport <= 1 ? minSupport : MIN_SUPPORT_BAWAAN,
    minConfidence: minConfidence >= 0 && minConfidence <= 1 ? minConfidence : MIN_CONFIDENCE_BAWAAN,
    minCount: minCount >= 1 ? minCount : 2,
    minLift: minLift >= 0 ? minLift : 1,
    maxLen: maxLen >= 2 ? maxLen : 3,
    maxConsequent: maxConsequent >= 1 ? maxConsequent : 1,
  };
}

/**
 * Algoritma Apriori lengkap
 * @param {Object[]} transaksi - Array transaksi {id_pesanan, items: number[]}
 * @param {Object} options - Opsi {minSupport, minConfidence, minCount, minLift, maxLen, maxConsequent}
 * @returns {Object} {frequentItemsets: Map, rules: Object[]}
 */
export function apriori(transaksi, options = {}) {
  const {
    minSupport,
    minConfidence,
    minCount,
    minLift,
    maxLen,
    maxConsequent,
  } = normalisasiParameter(options);

  // Build tid-lists
  const tidLists = buildTidLists(transaksi);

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
    maxConsequent,
    minLift,
  });

  return {
    frequentItemsets,
    rules,
    stats: {
      totalTransactions,
      minSupportAbs: minCountAbs,
      totalFrequentItemsets: allFrequent.length,
      totalRules: rules.length,
      parameter: { minSupport, minConfidence, minCount, minLift, maxLen, maxConsequent },
    },
  };
}

/**
 * Generate aturan asosiasi dari frequent itemsets
 *
 * Setiap itemset k Frequent menjadi kandidat aturan: antecedent = itemset
 * tanpa consequent, consequent = bagian yang sisanya. Aturan dengan lift
 * di bawah minLift (default 1) dibuang karena tidak menunjukkan
 * hubungan yang lebih kuat dari kebetulan.
 * @param {Object[]} frequentItemsets - Array {itemset, support, count}
 * @param {Map<number, Set>} tidLists - Tid-lists
 * @param {Object} options - Opsi {minConfidence, maxConsequent, minLift}
 * @returns {Object[]}
 */
function generateRulesFromFrequent(frequentItemsets, tidLists, options) {
  const { minConfidence, maxConsequent, minLift = 1 } = options;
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

        if (confidence < minConfidence) continue;

        // Support consequent
        const consequentCount = hitungSupportCount(tidLists, new Set(consequentItems));
        const supportConsequent = consequentCount / totalTransactions;

        // Lift = confidence / support(consequent)
        const lift = supportConsequent > 0 ? confidence / supportConsequent : 0;

        // Hanya aturan dengan lift di atas minLift yang disimpan
        if (lift <= minLift) continue;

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
 * Hitung ulang aturan asosiasi berdasarkan transaksi sebuah segmen
 *
 * Semua metrik dihitung ulang dari transaksi segmen, bukan memakai nilai
 * global dari aturan asal: jumlah transaksi A∪B, support, confidence, dan
 * lift. Batas minimum juga diterapkan pada jumlah transaksi A∪B, bukan
 * hanya pada antecedent.
 * @param {Object[]} rules - Aturan asal (count, support, confidence, lift)
 * @param {Map<number, Set>} tidLists - Tid-lists transaksi segmen
 * @param {Object} options - Opsi {minSupport, minConfidence, minCount, minLift}
 * @returns {Object[]} Aturan dengan metrik hasil hitung ulang
 */
export function filterRulesBySegment(rules, tidLists, options = {}) {
  const {
    minSupport = MIN_SUPPORT_BAWAAN,
    minConfidence = MIN_CONFIDENCE_BAWAAN,
    minCount = 2,
    minLift = 1,
  } = options;

  const totalTransactions = tidLists.size;
  if (!totalTransactions || !rules || rules.length === 0) return [];

  const minCountAbs = Math.max(minCount, Math.ceil(minSupport * totalTransactions));

  const hasil = [];

  for (const rule of rules) {
    const antecedentSet = new Set(rule.antecedent);
    const consequentSet = new Set(rule.consequent);

    // Jumlah transaksi yang memuat A∪B (bukan hanya A)
    const unionSet = new Set([...antecedentSet, ...consequentSet]);
    const unionCount = hitungSupportCount(tidLists, unionSet);

    // Batas minimum berlaku pada jumlah transaksi A∪B
    if (unionCount < minCountAbs) continue;

    const antecedentCount = hitungSupportCount(tidLists, antecedentSet);
    if (antecedentCount === 0) continue;

    // Confidence = support(A∪B) / support(A)
    const confidence = unionCount / antecedentCount;
    if (confidence < minConfidence) continue;

    // Support consequent dan lift dihitung dari transaksi segmen
    const consequentCount = hitungSupportCount(tidLists, consequentSet);
    const supportConsequent = consequentCount / totalTransactions;
    const lift = supportConsequent > 0 ? confidence / supportConsequent : 0;

    if (lift <= minLift) continue;

    hasil.push({
      antecedent: Array.from(antecedentSet),
      consequent: Array.from(consequentSet),
      support: unionCount / totalTransactions,
      confidence,
      lift,
      count: unionCount,
    });
  }

  // Urutkan: lift DESC, confidence DESC
  hasil.sort((a, b) => {
    if (b.lift !== a.lift) return b.lift - a.lift;
    return b.confidence - a.confidence;
  });

  return hasil;
}

/**
 * Ratakan frequent itemsets per level menjadi satu daftar
 * @param {Map<number, Array>} frequentItemsets - Peta level ke array {itemset, support, count}
 * @param {number} minimalItem - Ukuran itemset minimum (1 = semua, 2 = kombinasi produk)
 * @returns {Array} Daftar {level, itemset, support, count} terurut support DESC lalu count DESC
 */
export function flattenFrequentItemsets(frequentItemsets, minimalItem = 1) {
  const list = [];

  if (!frequentItemsets) return list;

  for (const [level, isi] of frequentItemsets) {
    for (const f of isi) {
      const itemset = Array.from(f.itemset);
      if (itemset.length < minimalItem) continue;
      list.push({
        level,
        itemset,
        support: f.support,
        count: f.count,
      });
    }
  }

  list.sort((a, b) => b.support - a.support || b.count - a.count);
  return list;
}

export default {
  MIN_SUPPORT_BAWAAN,
  MIN_CONFIDENCE_BAWAAN,
  generateKandidat,
  hitungSupport,
  apriori,
  normalisasiParameter,
  buildTidLists,
  flattenFrequentItemsets,
  filterRulesBySegment,
};
