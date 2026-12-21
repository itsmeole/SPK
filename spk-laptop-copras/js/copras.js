/* ==========================================================================
   COPRAS Engine — Complex Proportional Assessment (6 Langkah + Sensitivitas)
   100% sesuai rumus SPK COPRAS Pemilihan Laptop.xlsx
   ========================================================================== */

(function (global) {
  'use strict';

  function formatPlainNumber(val) {
    var n = Number(val);
    if (!Number.isFinite(n)) return '-';
    if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
    return String(Number(n.toFixed(4)));
  }

  function normalizeWeights(kriteria) {
    var totalBobot = 0;
    kriteria.forEach(function (k) {
      var b = Number(k.bobot);
      if (Number.isFinite(b) && b > 0) {
        totalBobot += b;
      }
    });

    var list = kriteria.map(function (k) {
      var b = Number(k.bobot);
      var validBobot = Number.isFinite(b) && b > 0 ? b : 0;
      var w = totalBobot > 0 ? validBobot / totalBobot : 0;
      return {
        id: k.id,
        kode: k.kode,
        nama: k.nama,
        satuan: k.satuan || '',
        atribut: k.atribut,
        bobotAwal: validBobot,
        bobotNormal: w
      };
    });

    return {
      totalBobot: totalBobot,
      totalNormal: list.reduce(function (acc, item) {
        return acc + item.bobotNormal;
      }, 0),
      items: list
    };
  }

  function parseFilterValue(raw) {
    if (raw === '' || raw === null || raw === undefined) return null;
    var n = Number(raw);
    if (!Number.isFinite(n) || n <= 0) return null;
    return n;
  }

  function getRangeText(k, skor) {
    if (k && Array.isArray(k.subkriteria)) {
      var found = k.subkriteria.find(function (s) {
        return Number(s.skor) === Number(skor);
      });
      if (found) return found.label + ' (skor ' + formatPlainNumber(skor) + ')';
    }
    var unitSuffix = k && k.satuan ? ' ' + k.satuan : '';
    return formatPlainNumber(skor) + unitSuffix;
  }

  function filterAlternatives(alternatif, kriteria, filters) {
    var activeFilters = filters || {};
    var layak = [];
    var gugur = [];
    var evaluasi = [];

    alternatif.forEach(function (alt) {
      var alasan = [];

      kriteria.forEach(function (k) {
        var rawVal = alt.nilai ? alt.nilai[k.id] : undefined;
        var val = Number(rawVal);

        if (!Number.isFinite(val) || val <= 0) {
          alasan.push('Nilai ' + k.nama + ' (' + k.kode + ') belum valid (> 0)');
          return;
        }

        var threshold = parseFilterValue(activeFilters[k.id]);
        if (threshold !== null) {
          if (k.atribut === 'biaya') {
            if (val > threshold) {
              alasan.push(
                k.nama + ' ' + getRangeText(k, val) + ' > maks ' + getRangeText(k, threshold)
              );
            }
          } else {
            if (val < threshold) {
              alasan.push(
                k.nama + ' ' + getRangeText(k, val) + ' < min ' + getRangeText(k, threshold)
              );
            }
          }
        }
      });

      var status = alasan.length === 0 ? 'Layak' : 'Gugur';
      if (status === 'Layak') {
        layak.push(alt);
      } else {
        gugur.push(alt);
      }

      evaluasi.push({
        alternatif: alt,
        status: status,
        alasan: alasan
      });
    });

    return {
      layak: layak,
      gugur: gugur,
      evaluasi: evaluasi
    };
  }

  function calculateCOPRAS(kriteria, alternatif, filters) {
    var safeKriteria = Array.isArray(kriteria) ? kriteria : [];
    var safeAlternatif = Array.isArray(alternatif) ? alternatif : [];
    var activeFilters = filters || {};

    var bobotInfo = normalizeWeights(safeKriteria);
    var penyaringan = filterAlternatives(safeAlternatif, safeKriteria, activeFilters);

    if (safeKriteria.length === 0) {
      return {
        hasResult: false,
        error: 'Belum ada kriteria penilaian yang didefinisikan.',
        bobotInfo: bobotInfo,
        penyaringan: penyaringan,
        kriteria: safeKriteria
      };
    }

    if (bobotInfo.totalBobot <= 0) {
      return {
        hasResult: false,
        error: 'Total bobot kriteria harus lebih besar dari 0.',
        bobotInfo: bobotInfo,
        penyaringan: penyaringan,
        kriteria: safeKriteria
      };
    }

    if (penyaringan.layak.length === 0) {
      return {
        hasResult: false,
        error: 'Tidak ada alternatif laptop yang memenuhi seluruh batas penyaringan aktif.',
        bobotInfo: bobotInfo,
        penyaringan: penyaringan,
        kriteria: safeKriteria
      };
    }

    var feasible = penyaringan.layak;
    var weightMap = {};
    bobotInfo.items.forEach(function (w) {
      weightMap[w.id] = w.bobotNormal;
    });

    // Langkah 1: Matriks Keputusan (x_ij) & Jumlah per Kolom
    var colSums = {};
    safeKriteria.forEach(function (k) {
      var sum = 0;
      feasible.forEach(function (alt) {
        sum += Number(alt.nilai[k.id]);
      });
      colSums[k.id] = sum;
    });

    var decisionRows = feasible.map(function (alt) {
      var values = {};
      safeKriteria.forEach(function (k) {
        values[k.id] = Number(alt.nilai[k.id]);
      });
      return {
        id: alt.id,
        kode: alt.kode,
        nama: alt.nama,
        values: values
      };
    });

    // Langkah 2: Matriks Normalisasi (r_ij = x_ij / sum(x_ij), cost tidak dibalik)
    var normalizedRows = decisionRows.map(function (row) {
      var values = {};
      safeKriteria.forEach(function (k) {
        var denom = colSums[k.id];
        values[k.id] = denom > 0 ? row.values[k.id] / denom : 0;
      });
      return {
        id: row.id,
        kode: row.kode,
        nama: row.nama,
        values: values
      };
    });

    // Langkah 3: Matriks Normalisasi Terbobot (d_ij = r_ij * w_j)
    var weightedRows = normalizedRows.map(function (row) {
      var values = {};
      safeKriteria.forEach(function (k) {
        values[k.id] = row.values[k.id] * weightMap[k.id];
      });
      return {
        id: row.id,
        kode: row.kode,
        nama: row.nama,
        values: values
      };
    });

    // Langkah 4: Jumlah Manfaat (S_+i) dan Jumlah Biaya (S_-i)
    var benefitCriteria = safeKriteria.filter(function (k) {
      return k.atribut === 'manfaat';
    });
    var costCriteria = safeKriteria.filter(function (k) {
      return k.atribut === 'biaya';
    });

    var sRows = weightedRows.map(function (row) {
      var sPlus = 0;
      var sMinus = 0;
      benefitCriteria.forEach(function (k) {
        sPlus += row.values[k.id];
      });
      costCriteria.forEach(function (k) {
        sMinus += row.values[k.id];
      });
      return {
        id: row.id,
        kode: row.kode,
        nama: row.nama,
        sPlus: sPlus,
        sMinus: sMinus,
        ratio: 0,
        q: 0,
        u: 0,
        peringkat: 0
      };
    });

    var sumSPlus = sRows.reduce(function (acc, r) {
      return acc + r.sPlus;
    }, 0);
    var sumSMinus = sRows.reduce(function (acc, r) {
      return acc + r.sMinus;
    }, 0);

    var hasCost = costCriteria.length > 0 && sumSMinus > 0;
    var sMinusMin = 0;
    var sumRatio = 0;

    // Langkah 5: Signifikansi Relatif (Q_i)
    if (hasCost) {
      sMinusMin = Math.min.apply(
        null,
        sRows.map(function (r) {
          return r.sMinus;
        })
      );

      sRows.forEach(function (r) {
        r.ratio = r.sMinus > 0 ? sMinusMin / r.sMinus : 0;
        sumRatio += r.ratio;
      });

      sRows.forEach(function (r) {
        var costTerm =
          r.sMinus > 0 && sumRatio > 0 ? (sMinusMin * sumSMinus) / (r.sMinus * sumRatio) : 0;
        r.q = r.sPlus + costTerm;
      });
    } else {
      sRows.forEach(function (r) {
        r.ratio = 0;
        r.q = r.sPlus;
      });
    }

    var sumQ = sRows.reduce(function (acc, r) {
      return acc + r.q;
    }, 0);

    // Langkah 6: Utilitas Kuantitatif (U_i) & Peringkat
    var qMax = Math.max.apply(
      null,
      sRows.map(function (r) {
        return r.q;
      })
    );

    sRows.forEach(function (r) {
      r.u = qMax > 0 ? (r.q / qMax) * 100 : 0;
    });

    var ranking = sRows
      .slice()
      .sort(function (a, b) {
        if (Math.abs(b.q - a.q) > 1e-12) return b.q - a.q;
        return String(a.kode).localeCompare(String(b.kode));
      })
      .map(function (r, idx) {
        r.peringkat = idx + 1;
        return r;
      });

    return {
      hasResult: true,
      error: null,
      kriteria: safeKriteria,
      bobotInfo: bobotInfo,
      penyaringan: penyaringan,
      hasCost: hasCost,
      hasBenefit: benefitCriteria.length > 0,
      colSums: colSums,
      decisionRows: decisionRows,
      normalizedRows: normalizedRows,
      weightedRows: weightedRows,
      sRows: sRows,
      summary: {
        sumSPlus: sumSPlus,
        sumSMinus: sumSMinus,
        sMinusMin: sMinusMin,
        sumRatio: sumRatio,
        sumQ: sumQ,
        qMax: qMax
      },
      ranking: ranking,
      terbaik: ranking[0] || null
    };
  }

  function runSensitivityAnalysis(kriteria, alternatif, filters, deltaPct) {
    var pct = typeof deltaPct === 'number' && deltaPct > 0 ? deltaPct : 0.1;
    var baseline = calculateCOPRAS(kriteria, alternatif, filters);

    if (!baseline.hasResult || !baseline.terbaik) {
      return {
        hasResult: false,
        baselineWinner: null,
        scenarios: [],
        stableCount: 0,
        totalScenarios: 0
      };
    }

    var baselineWinnerId = baseline.terbaik.id;
    var scenarios = [];

    kriteria.forEach(function (targetK, index) {
      [
        { label: '+10%', factor: 1 + pct },
        { label: '-10%', factor: 1 - pct }
      ].forEach(function (dir) {
        var modifiedKriteria = kriteria.map(function (k, i) {
          var copy = {
            id: k.id,
            kode: k.kode,
            nama: k.nama,
            satuan: k.satuan,
            atribut: k.atribut,
            bobot: i === index ? Number(k.bobot) * dir.factor : Number(k.bobot),
            syarat_info: k.syarat_info
          };
          return copy;
        });

        var res = calculateCOPRAS(modifiedKriteria, alternatif, filters);
        var winner = res.terbaik;
        var wObj = res.bobotInfo.items[index];
        var stabil = Boolean(winner && winner.id === baselineWinnerId);

        scenarios.push({
          kriteriaId: targetK.id,
          kriteriaKode: targetK.kode,
          kriteriaNama: targetK.nama,
          perubahan: dir.label,
          skenarioLabel: targetK.kode + ' ' + dir.label,
          bobotBaruNormal: wObj ? wObj.bobotNormal : 0,
          winnerId: winner ? winner.id : '-',
          winnerKode: winner ? winner.kode : '-',
          winnerNama: winner ? winner.nama : '-',
          qMax: winner ? winner.q : 0,
          stabil: stabil
        });
      });
    });

    var stableCount = scenarios.filter(function (s) {
      return s.stabil;
    }).length;

    return {
      hasResult: true,
      baselineWinner: baseline.terbaik,
      scenarios: scenarios,
      stableCount: stableCount,
      totalScenarios: scenarios.length
    };
  }

  var api = {
    normalizeWeights: normalizeWeights,
    filterAlternatives: filterAlternatives,
    calculateCOPRAS: calculateCOPRAS,
    runSensitivityAnalysis: runSensitivityAnalysis
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.COPRAS = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
