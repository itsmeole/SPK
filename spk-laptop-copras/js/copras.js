/**
 * Mesin Perhitungan Metode COPRAS (Complex Proportional Assessment)
 * Mengikuti tahapan Zavadskas, Kaklauskas, & Šarka (1994) + Penyaringan Kondisi Lapangan
 * dan Analisis Sensitivitas ±10%.
 */

const COPRASEngine = (() => {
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
   * Validasi nilai spesifikasi alternatif (> 0)
   */
  function validateScore(value) {
    const num = Number(value);
    if (value === '' || value === null || value === undefined || Number.isNaN(num)) {
      return { valid: false, message: 'Nilai alternatif harus berupa angka.' };
    }
    if (num <= 0) {
      return { valid: false, message: 'Nilai alternatif harus lebih besar dari 0.' };
    }
    return { valid: true, value: num };
  }

  /**
   * Penyaringan kondisional alternatif berdasarkan kondisi kebakaran dan tabel aturan.
   */
  function filterAlternatives(alternatifList, aturanList, kondisiInput) {
    const feasible = [];
    const excluded = [];

    for (const alt of alternatifList) {
      const rules = aturanList.filter(r => r.id_alternatif === alt.id_alternatif);
      const failedRules = [];

      for (const rule of rules) {
        const actualValue = kondisiInput[rule.kondisi];
        const op = rule.operator || 'eq';
        let passed = false;
        if (op === 'gte') {
          passed = Number(actualValue) >= Number(rule.nilai_syarat);
        } else if (op === 'lte') {
          passed = Number(actualValue) <= Number(rule.nilai_syarat);
        } else {
          passed = actualValue === rule.nilai_syarat;
        }
        if (!passed) {
          failedRules.push({
            kondisi: rule.kondisi,
            operator: op,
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
   * Agregasi rata-rata multi-pakar
   */
  function aggregateExpertInputs(db, feasibleAlternatives, selectedExpertIds = null) {
    const pakarList = db.pengguna.filter(u => u.peran === 'pakar');
    const activePakarIds = selectedExpertIds && selectedExpertIds.length
      ? selectedExpertIds
      : pakarList.map(p => p.id_pengguna);

    const missingWeights = [];
    const missingScores = [];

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
   * Inti perhitungan COPRAS dari bobot mentah & matriks nilai alternatif layak.
   */
  function computeFromMatrices(kriteriaList, feasibleAlternatives, rawWeightsMap, valueMatrix) {
    // 1. Normalisasi Bobot Kriteria (w_j = W_j / sum(W_j))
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

    // 2. Jumlah kolom x_ij dan Matriks Ternormalisasi (d_ij = x_ij / sum_i(x_ij))
    const colSums = {};
    for (const k of kriteriaList) {
      colSums[k.id_kriteria] = feasibleAlternatives.reduce(
        (sum, alt) => sum + Number(valueMatrix[alt.id_alternatif][k.id_kriteria]),
        0
      );
    }

    const normalizedMatrix = {};
    const weightedMatrix = {};
    for (const alt of feasibleAlternatives) {
      normalizedMatrix[alt.id_alternatif] = {};
      weightedMatrix[alt.id_alternatif] = {};
      for (const k of normalizedWeights) {
        const val = Number(valueMatrix[alt.id_alternatif][k.id_kriteria]);
        const cSum = colSums[k.id_kriteria];
        const d = cSum > 0 ? val / cSum : 0;
        normalizedMatrix[alt.id_alternatif][k.id_kriteria] = d;
        weightedMatrix[alt.id_alternatif][k.id_kriteria] = d * k.bobot_normal;
      }
    }

    // 3. Jumlah terbobot Manfaat (S_+i) dan Biaya (S_-i)
    const preliminary = feasibleAlternatives.map(alt => {
      let sPlus = 0;
      let sMinus = 0;
      for (const k of normalizedWeights) {
        const dw = weightedMatrix[alt.id_alternatif][k.id_kriteria];
        if (k.atribut === 'biaya') {
          sMinus += dw;
        } else {
          sPlus += dw;
        }
      }
      return {
        ...alt,
        s_plus: sPlus,
        s_minus: sMinus
      };
    });

    // 4. Signifikansi Relatif (Q_i)
    const sumSMinus = preliminary.reduce((acc, item) => acc + item.s_minus, 0);
    const hasPositiveSMinus = preliminary.every(item => item.s_minus > 0) && sumSMinus > 0;
    const sumInvSMinus = hasPositiveSMinus
      ? preliminary.reduce((acc, item) => acc + (1 / item.s_minus), 0)
      : 0;

    const withQ = preliminary.map(item => {
      const qVal = hasPositiveSMinus
        ? item.s_plus + (sumSMinus / (item.s_minus * sumInvSMinus))
        : item.s_plus;
      return {
        ...item,
        q_value: qVal
      };
    });

    // 5. Utilitas Kuantitatif (U_i = Q_i / Q_max * 100%)
    const qMax = Math.max(...withQ.map(item => item.q_value));
    const results = withQ.map(item => ({
      ...item,
      nilai_akhir: qMax > 0 ? (item.q_value / qMax) * 100 : 0
    }));

    // Urutkan menurun berdasarkan Q_i / U_i (tie-break kode alternatif)
    results.sort((a, b) => {
      if (Math.abs(b.q_value - a.q_value) > 1e-12) {
        return b.q_value - a.q_value;
      }
      return a.kode.localeCompare(b.kode);
    });

    results.forEach((item, idx) => {
      item.peringkat = idx + 1;
    });

    return {
      totalRawWeight,
      normalizedWeights,
      colSums,
      normalizedMatrix,
      weightedMatrix,
      sumSMinus,
      sumInvSMinus,
      qMax,
      results
    };
  }

  /**
   * Analisis Sensitivitas: menaikkan & menurunkan bobot tiap kriteria sebesar ±10%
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
          peringkat1Q: top.q_value,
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
   * Eksekusi alur penuh: Penyaringan -> Validasi Kelengkapan -> COPRAS -> Sensitivitas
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
        message: 'Data bobot kriteria atau penilaian alternatif belum lengkap. Lengkapi terlebih dahulu pada menu Bobot & Nilai.',
        details: parts,
        feasible,
        excluded,
        aggregation
      };
    }

    const copras = computeFromMatrices(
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
      copras.results[0].kode
    );

    return {
      status: 'ok',
      kondisiInput: { ...kondisiInput },
      feasible,
      excluded,
      aggregation,
      ...copras,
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
  module.exports = COPRASEngine;
}
