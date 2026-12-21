/* ==========================================================================
   Data Model & Default Dataset — SPK Pemilihan Laptop Mahasiswa (COPRAS)
   Skema Opsi 1: Sub-Kriteria Range -> Skor Konversi 1–5
   ========================================================================== */

(function (global) {
  'use strict';

  var STORAGE_KEY = 'spk_copras_laptop_v4';

  var DEFAULT_SUBKRITERIA_TEMPLATE = [
    { skor: 1, label: 'Sangat Rendah (1)' },
    { skor: 2, label: 'Rendah (2)' },
    { skor: 3, label: 'Sedang (3)' },
    { skor: 4, label: 'Tinggi (4)' },
    { skor: 5, label: 'Sangat Tinggi (5)' }
  ];

  var DEFAULT_KRITERIA = [
    {
      id: 'C1',
      kode: 'C1',
      nama: 'Harga',
      satuan: 'juta Rp',
      atribut: 'biaya',
      bobot: 30,
      syarat_info: 'Semakin rendah semakin baik (skor 1 = termurah, skor 5 = termahal)',
      subkriteria: [
        { skor: 1, label: '< 6 jt' },
        { skor: 2, label: '6 – 7,9 jt' },
        { skor: 3, label: '8 – 9,9 jt' },
        { skor: 4, label: '10 – 11,9 jt' },
        { skor: 5, label: '≥ 12 jt' }
      ]
    },
    {
      id: 'C2',
      kode: 'C2',
      nama: 'RAM',
      satuan: 'GB',
      atribut: 'manfaat',
      bobot: 25,
      syarat_info: 'Semakin besar semakin baik (kapasitas memori)',
      subkriteria: [
        { skor: 1, label: '≤ 4 GB' },
        { skor: 2, label: '8 GB' },
        { skor: 3, label: '12 GB' },
        { skor: 4, label: '16 GB' },
        { skor: 5, label: '≥ 32 GB' }
      ]
    },
    {
      id: 'C3',
      kode: 'C3',
      nama: 'SSD',
      satuan: 'GB',
      atribut: 'manfaat',
      bobot: 20,
      syarat_info: 'Semakin besar semakin baik (kapasitas penyimpanan)',
      subkriteria: [
        { skor: 1, label: '≤ 128 GB' },
        { skor: 2, label: '256 GB' },
        { skor: 3, label: '512 GB' },
        { skor: 4, label: '1 TB' },
        { skor: 5, label: '≥ 2048 GB' }
      ]
    },
    {
      id: 'C4',
      kode: 'C4',
      nama: 'Baterai',
      satuan: 'jam',
      atribut: 'manfaat',
      bobot: 15,
      syarat_info: 'Semakin lama semakin baik (ketahanan pemakaian)',
      subkriteria: [
        { skor: 1, label: '< 6 jam' },
        { skor: 2, label: '6 – 7 jam' },
        { skor: 3, label: '8 – 9 jam' },
        { skor: 4, label: '10 – 12 jam' },
        { skor: 5, label: '> 12 jam' }
      ]
    },
    {
      id: 'C5',
      kode: 'C5',
      nama: 'Berat',
      satuan: 'kg',
      atribut: 'biaya',
      bobot: 10,
      syarat_info: 'Semakin ringan semakin baik (skor 1 = paling ringan, skor 5 = terberat)',
      subkriteria: [
        { skor: 1, label: '≤ 1,3 kg' },
        { skor: 2, label: '1,31 – 1,5 kg' },
        { skor: 3, label: '1,51 – 1,7 kg' },
        { skor: 4, label: '1,71 – 2,0 kg' },
        { skor: 5, label: '> 2,0 kg' }
      ]
    }
  ];

  // Nilai matriks menggunakan skor konversi sub-kriteria (1–5)
  var DEFAULT_ALTERNATIF = [
    {
      id: 'A1',
      kode: 'A1',
      nama: 'ASUS Vivobook Go 14 (E1404FA)',
      nilai: { C1: 2, C2: 2, C3: 3, C4: 3, C5: 3 }
    },
    {
      id: 'A2',
      kode: 'A2',
      nama: 'Lenovo IdeaPad Slim 3i (14IAH8)',
      nilai: { C1: 3, C2: 4, C3: 3, C4: 2, C5: 4 }
    },
    {
      id: 'A3',
      kode: 'A3',
      nama: 'Acer Aspire Lite 14 (AL14-31P)',
      nilai: { C1: 2, C2: 2, C3: 2, C4: 4, C5: 2 }
    },
    {
      id: 'A4',
      kode: 'A4',
      nama: 'HP Pavilion 14 Plus (14-eh1000)',
      nilai: { C1: 4, C2: 4, C3: 4, C4: 3, C5: 2 }
    }
  ];

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getDefaultSubkriteria() {
    return deepClone(DEFAULT_SUBKRITERIA_TEMPLATE);
  }

  function getSubkriteriaLabel(kriteriaObj, skor) {
    var num = Number(skor);
    if (!Number.isFinite(num)) return '—';
    if (kriteriaObj && Array.isArray(kriteriaObj.subkriteria)) {
      var found = kriteriaObj.subkriteria.find(function (s) {
        return Number(s.skor) === num;
      });
      if (found) return found.label;
    }
    return 'Skor ' + num;
  }

  function getDefaultData() {
    return {
      kriteria: deepClone(DEFAULT_KRITERIA),
      alternatif: deepClone(DEFAULT_ALTERNATIF)
    };
  }

  function isValidDataset(parsed) {
    if (!parsed || typeof parsed !== 'object') return false;
    if (!Array.isArray(parsed.kriteria) || !Array.isArray(parsed.alternatif)) return false;
    if (parsed.kriteria.length === 0 || parsed.alternatif.length === 0) return false;
    var validKriteria = parsed.kriteria.every(function (k) {
      return (
        k &&
        typeof k.id === 'string' &&
        typeof k.kode === 'string' &&
        typeof k.nama === 'string' &&
        (k.atribut === 'biaya' || k.atribut === 'manfaat') &&
        Number.isFinite(Number(k.bobot)) &&
        Number(k.bobot) > 0 &&
        Array.isArray(k.subkriteria) &&
        k.subkriteria.length > 0
      );
    });
    var validAlternatif = parsed.alternatif.every(function (a) {
      return (
        a &&
        typeof a.id === 'string' &&
        typeof a.kode === 'string' &&
        typeof a.nama === 'string' &&
        a.nilai &&
        typeof a.nilai === 'object'
      );
    });
    return validKriteria && validAlternatif;
  }

  function loadData() {
    try {
      if (typeof localStorage !== 'undefined') {
        var raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (isValidDataset(parsed)) {
            return parsed;
          }
        }
      }
    } catch (err) {
      // Fallback to default dataset
    }
    var defaults = getDefaultData();
    saveData(defaults);
    return defaults;
  }

  function saveData(data) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      }
    } catch (err) {
      // Ignore storage quota errors
    }
  }

  function resetData() {
    var defaults = getDefaultData();
    saveData(defaults);
    return defaults;
  }

  function generateNextCode(items, prefix) {
    var maxNum = 0;
    (items || []).forEach(function (item) {
      var code = String(item.kode || item.id || '');
      var match = code.match(/(\d+)$/);
      if (match) {
        var num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    return prefix + (maxNum + 1);
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_KRITERIA: DEFAULT_KRITERIA,
    DEFAULT_ALTERNATIF: DEFAULT_ALTERNATIF,
    getDefaultData: getDefaultData,
    getDefaultSubkriteria: getDefaultSubkriteria,
    getSubkriteriaLabel: getSubkriteriaLabel,
    loadData: loadData,
    saveData: saveData,
    resetData: resetData,
    generateNextCode: generateNextCode
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.SPKData = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
