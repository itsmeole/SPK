/* ==========================================================================
   Data Model & Default Dataset — SPK Pemilihan Laptop Mahasiswa (COPRAS)
   Sumber data kanonis: SPK COPRAS Pemilihan Laptop.xlsx
   ========================================================================== */

(function (global) {
  'use strict';

  var STORAGE_KEY = 'spk_copras_laptop_v3';

  var DEFAULT_KRITERIA = [
    {
      id: 'C1',
      kode: 'C1',
      nama: 'Harga',
      satuan: 'juta Rp',
      atribut: 'biaya',
      bobot: 30,
      syarat_info: 'Semakin rendah semakin baik (batas maksimal anggaran)'
    },
    {
      id: 'C2',
      kode: 'C2',
      nama: 'RAM',
      satuan: 'GB',
      atribut: 'manfaat',
      bobot: 25,
      syarat_info: 'Semakin besar semakin baik (kapasitas minimal memori)'
    },
    {
      id: 'C3',
      kode: 'C3',
      nama: 'SSD',
      satuan: 'GB',
      atribut: 'manfaat',
      bobot: 20,
      syarat_info: 'Semakin besar semakin baik (kapasitas minimal penyimpanan)'
    },
    {
      id: 'C4',
      kode: 'C4',
      nama: 'Baterai',
      satuan: 'jam',
      atribut: 'manfaat',
      bobot: 15,
      syarat_info: 'Semakin lama semakin baik (daya tahan pemakaian)'
    },
    {
      id: 'C5',
      kode: 'C5',
      nama: 'Berat',
      satuan: 'kg',
      atribut: 'biaya',
      bobot: 10,
      syarat_info: 'Semakin ringan semakin baik (batas maksimal bobot fisik)'
    }
  ];

  var DEFAULT_ALTERNATIF = [
    {
      id: 'A1',
      kode: 'A1',
      nama: 'ASUS Vivobook Go 14 (E1404FA)',
      nilai: { C1: 7, C2: 8, C3: 512, C4: 8, C5: 1.6 }
    },
    {
      id: 'A2',
      kode: 'A2',
      nama: 'Lenovo IdeaPad Slim 3i (14IAH8)',
      nilai: { C1: 9, C2: 16, C3: 512, C4: 7, C5: 1.8 }
    },
    {
      id: 'A3',
      kode: 'A3',
      nama: 'Acer Aspire Lite 14 (AL14-31P)',
      nilai: { C1: 6, C2: 8, C3: 256, C4: 10, C5: 1.4 }
    },
    {
      id: 'A4',
      kode: 'A4',
      nama: 'HP Pavilion 14 Plus (14-eh1000)',
      nilai: { C1: 10, C2: 16, C3: 1024, C4: 9, C5: 1.5 }
    }
  ];

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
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
        Number(k.bobot) > 0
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
      // Fallback to canonical default dataset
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
      // Ignore storage quota errors in restricted environments
    }
  }

  function resetData() {
    var defaults = getDefaultData();
    saveData(defaults);
    return defaults;
  }

  function generateNextCode(items, prefix) {
    var maxNum = 0;
    items.forEach(function (item) {
      var match = String(item.kode || item.id || '').match(new RegExp('^' + prefix + '(\\d+)$', 'i'));
      if (match) {
        var n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return prefix + (maxNum + 1);
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_KRITERIA: DEFAULT_KRITERIA,
    DEFAULT_ALTERNATIF: DEFAULT_ALTERNATIF,
    getDefaultData: getDefaultData,
    loadData: loadData,
    saveData: saveData,
    resetData: resetData,
    generateNextCode: generateNextCode,
    deepClone: deepClone
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.SPKData = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
