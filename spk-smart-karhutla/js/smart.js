/**
 * Mesin Perhitungan Metode SMART (Simple Multi-Attribute Rating Technique)
 * Mengikuti Persamaan (1), (2), (3), (4) dan Analisis Sensitivitas ±10%
 * sesuai Bab II & Bab III Proposal Skripsi Leonard Putra Sanjaya.
 */

const SMARTEngine = (() => {
  /**
   * Validasi rentang bobot kriteria: 10 sampai 100
   */
  function validateWeight(value) {
    const num = Number(value);
    if (value === '' || value === null || value === undefined || Number.isNaN(num)) {
      return { valid: false, message: 'Bobot harus berupa angka.' };
    }
    if (num < 10 || num > 100) {
      return { valid: false, message: 'Bobot kriteria harus berada pada rentang 10 sampai 100.' };
    }
    return { valid: true, value: num };
  }

  /**
   * Validasi skala nilai alternatif: 1 sampai 5
   */
  function validateScore(value) {
    const num = Number(value);
    if (value === '' || value === null || value === undefined || Number.isNaN(num)) {
      return { valid: false, message: 'Nilai alternatif harus berupa angka.' };
    }
    if (num < 1 || num > 5) {
      return { valid: false, message: 'Nilai alternatif harus berada pada skala 1 sampai 5.' };
    }
    return { valid: true, value: num };
  }

  /**
   * Penyaringan alternatif berdasarkan kondisi kebakaran dan tabel aturan.
   */
  function filterAlternatives(alternatifList, aturanList, kondisiInput) {
    const feasible = [];
    const excluded = [];

    for (const alt of alternatifList) {
      const rules = aturanList.filter(r => r.id_alternatif === alt.id_alternatif);
      const failedRules = [];

      for (const rule of rules) {
        const actualValue = kondisiInput[rule.kondisi];
        if (actualValue !== rule.nilai_syarat) {
          failedRules.push({
            kondisi: rule.kondisi,
            expected: rule.nilai_syarat,
            actual: actualValue
          });
        }
      }

      if (failedRules.length === 0) {
        feasible.push({
          ...alt,
          rules,
          status: 'layak'
        });
      } else {
        excluded.push({
          ...alt,
          rules,
          failedRules,
          status: 'tidak_layak'
        });
      }
    }

    return { feasible, excluded };
  }

  /**
   * Agregasi rata-rata multi-pakar (Persamaan 4)
   * Mengembalikan bobot rata-rata per kriteria dan matriks nilai rata-rata per alternatif-kriteria.
   */
  function aggregateExpertInputs(db, feasibleAlternatives, selectedExpertIds = null) {
    const pakarList = db.pengguna.filter(u => u.peran === 'pakar');
    const activePakarIds = selectedExpertIds && selectedExpertIds.length
      ? selectedExpertIds
      : pakarList.map(p => p.id_pengguna);

    const missingWeights = [];
    const missingScores = [];

    // 1. Agregasi bobot per kriteria
    const aggregatedWeights = {};
    for (const k of db.kriteria) {
      const entries = db.bobot.filter(
        b => b.id_kriteria === k.id_kriteria && activePakarIds.includes(b.id_pengguna)
      );
      if (entries.length === 0) {
        missingWeights.push(`${k.kode} (${k.nama})`);
        aggregatedWeights[k.id_kriteria] = null;
      } else {
        const sum = entries.reduce((acc, item) => acc + Number(item.nilai_bobot), 0);
        aggregatedWeights[k.id_kriteria] = sum / entries.length;
      }
    }

    // 2. Agregasi nilai alternatif per kriteria (untuk alternatif yang layak)
    const aggregatedMatrix = {};
    for (const alt of feasibleAlternatives) {
      aggregatedMatrix[alt.id_alternatif] = {};
      for (const k of db.kriteria) {
        const entries = db.penilaian.filter(
          p =>
            p.id_alternatif === alt.id_alternatif &&
            p.id_kriteria === k.id_kriteria &&
            activePakarIds.includes(p.id_pengguna)
        );
        if (entries.length === 0) {
          missingScores.push(`${alt.kode} - ${k.kode}`);
          aggregatedMatrix[alt.id_alternatif][k.id_kriteria] = null;
        } else {
          const sum = entries.reduce((acc, item) => acc + Number(item.nilai), 0);
          aggregatedMatrix[alt.id_alternatif][k.id_kriteria] = sum / entries.length;
        }
      }
    }

    return {
      pakarCount: activePakarIds.length,
      aggregatedWeights,
      aggregatedMatrix,
      missingWeights,
      missingScores,
      isComplete:
        db.kriteria.length > 0 &&
        missingWeights.length === 0 &&
        missingScores.length === 0
    };
  }

  /**
   * Inti perhitungan SMART dari bobot mentah & matriks nilai alternatif layak.
   */
  function computeFromMatrices(kriteriaList, feasibleAlternatives, rawWeightsMap, valueMatrix) {
    // Persamaan (1): Normalisasi Bobot
    const totalRawWeight = kriteriaList.reduce(
      (sum, k) => sum + Number(rawWeightsMap[k.id_kriteria]),
      0
    );

    const normalizedWeights = kriteriaList.map(k => {
      const raw = Number(rawWeightsMap[k.id_kriteria]);
      return {
        ...k,
        bobot_awal: raw,
        bobot_normal: totalRawWeight > 0 ? raw / totalRawWeight : 0
      };
    });

    // Cari Cmin dan Cmax untuk tiap kriteria dari alternatif yang lolos penyaringan
    const minMax = {};
    for (const k of kriteriaList) {
      const values = feasibleAlternatives.map(alt => Number(valueMatrix[alt.id_alternatif][k.id_kriteria]));
      minMax[k.id_kriteria] = {
        min: Math.min(...values),
        max: Math.max(...values)
      };
    }

    // Persamaan (2): Nilai Utilitas (0 sampai 100)
    // Jika Cmax == Cmin (seluruh alternatif punya nilai sama), utilitas = 100 untuk menghindari pembagian dengan nol.
    const utilityMatrix = {};
    for (const alt of feasibleAlternatives) {
      utilityMatrix[alt.id_alternatif] = {};
      for (const k of kriteriaList) {
        const val = Number(valueMatrix[alt.id_alternatif][k.id_kriteria]);
        const { min, max } = minMax[k.id_kriteria];
        let utility = 100;
        if (max !== min) {
          if (k.atribut === 'biaya') {
            utility = ((max - val) / (max - min)) * 100;
          } else {
            utility = ((val - min) / (max - min)) * 100;
          }
        }
        utilityMatrix[alt.id_alternatif][k.id_kriteria] = utility;
      }
    }

    // Persamaan (3): Nilai Akhir
    const results = feasibleAlternatives.map(alt => {
      const contributions = {};
      let finalScore = 0;

      for (const k of normalizedWeights) {
        const u = utilityMatrix[alt.id_alternatif][k.id_kriteria];
        const contrib = k.bobot_normal * u;
        contributions[k.id_kriteria] = contrib;
        finalScore += contrib;
      }

      return {
        ...alt,
        nilai_akhir: finalScore,
        contributions
      };
    });

    // Urutkan menurun berdasarkan nilai akhir (tie-break kode alternatif)
    results.sort((a, b) => {
      if (Math.abs(b.nilai_akhir - a.nilai_akhir) > 1e-9) {
        return b.nilai_akhir - a.nilai_akhir;
      }
      return a.kode.localeCompare(b.kode);
    });

    // Beri peringkat (1, 2, 3, ...)
    results.forEach((item, idx) => {
      item.peringkat = idx + 1;
    });

    return {
      totalRawWeight,
      normalizedWeights,
      minMax,
      utilityMatrix,
      results
    };
  }

  /**
   * Analisis Sensitivitas: menaikkan & menurunkan bobot tiap kriteria sebesar ±10%
   * secara bergantian, menormalkan kembali, dan mengecek apakah peringkat pertama berubah.
   */
  function runSensitivityAnalysis(kriteriaList, feasibleAlternatives, rawWeightsMap, valueMatrix, baselineTopCode) {
    const scenarios = [];

    for (const k of kriteriaList) {
      for (const delta of [0.10, -0.10]) {
        const modifiedWeights = { ...rawWeightsMap };
        const original = Number(rawWeightsMap[k.id_kriteria]);
        const adjusted = original * (1 + delta);
        modifiedWeights[k.id_kriteria] = adjusted;

        const sim = computeFromMatrices(
          kriteriaList,
          feasibleAlternatives,
          modifiedWeights,
          valueMatrix
        );

        const top = sim.results[0];
        const runnerUp = sim.results[1] || null;
        const changed = top.kode !== baselineTopCode;

        scenarios.push({
          kriteriaKode: k.kode,
          kriteriaNama: k.nama,
          perubahanLabel: delta > 0 ? '+10%' : '-10%',
          delta,
          bobotAwal: original,
          bobotBaru: adjusted,
          peringkat1Kode: top.kode,
          peringkat1Nama: top.nama,
          peringkat1Skor: top.nilai_akhir,
          peringkat2Kode: runnerUp ? runnerUp.kode : '-',
          peringkat2Skor: runnerUp ? runnerUp.nilai_akhir : null,
          berubah: changed
        });
      }
    }

    const totalScenarios = scenarios.length;
    const stableCount = scenarios.filter(s => !s.berubah).length;

    return {
      baselineTopCode,
      totalScenarios,
      stableCount,
      isStable: stableCount === totalScenarios,
      scenarios
    };
  }

  /**
   * Eksekusi alur penuh: Penyaringan -> Validasi Kelengkapan -> SMART -> Sensitivitas
   */
  function evaluate(db, kondisiInput, selectedExpertIds = null) {
    if (!db.kriteria.length) {
      return {
        status: 'incomplete',
        message: 'Belum ada kriteria yang terdaftar pada sistem.'
      };
    }

    if (!db.alternatif.length) {
      return {
        status: 'incomplete',
        message: 'Belum ada alternatif metode pemadaman yang terdaftar.'
      };
    }

    const { feasible, excluded } = filterAlternatives(db.alternatif, db.aturan, kondisiInput);

    if (feasible.length === 0) {
      return {
        status: 'no_feasible',
        message: 'Tidak ada metode pemadaman yang memenuhi syarat kelayakan untuk kondisi kebakaran yang dimasukkan.',
        feasible,
        excluded
      };
    }

    const aggregation = aggregateExpertInputs(db, feasible, selectedExpertIds);
    if (!aggregation.isComplete) {
      const parts = [];
      if (aggregation.missingWeights.length) {
        parts.push(`Bobot kriteria belum diisi: ${aggregation.missingWeights.join(', ')}`);
      }
      if (aggregation.missingScores.length) {
        parts.push(`Nilai alternatif belum lengkap (${aggregation.missingScores.length} sel): ${aggregation.missingScores.slice(0, 6).join(', ')}${aggregation.missingScores.length > 6 ? ', ...' : ''}`);
      }
      return {
        status: 'incomplete',
        message: 'Data bobot kriteria atau penilaian alternatif belum lengkap. Lengkapi terlebih dahulu pada menu Bobot & Penilaian Pakar.',
        details: parts,
        feasible,
        excluded,
        aggregation
      };
    }

    const smart = computeFromMatrices(
      db.kriteria,
      feasible,
      aggregation.aggregatedWeights,
      aggregation.aggregatedMatrix
    );

    const sensitivity = runSensitivityAnalysis(
      db.kriteria,
      feasible,
      aggregation.aggregatedWeights,
      aggregation.aggregatedMatrix,
      smart.results[0].kode
    );

    return {
      status: 'ok',
      kondisiInput: { ...kondisiInput },
      feasible,
      excluded,
      aggregation,
      ...smart,
      sensitivity
    };
  }

  return {
    validateWeight,
    validateScore,
    filterAlternatives,
    aggregateExpertInputs,
    computeFromMatrices,
    runSensitivityAnalysis,
    evaluate
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = SMARTEngine;
}
