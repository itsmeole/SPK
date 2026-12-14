/**
 * Data & Penyimpanan Lokal (LocalStorage)
 * SPK Pemilihan Laptop Mahasiswa Berbasis Kesesuaian Anggaran dan Spesifikasi (Metode COPRAS)
 * Studi kasus sederhana sesuai dataset Excel: SPK COPRAS Pemilihan Laptop.xlsx
 */

const STORAGE_KEY = 'spk_copras_laptop_excel_v1';

const CONDITION_DEFINITIONS = [
  {
    key: 'anggaran',
    label: 'Batas Anggaran Maksimal',
    options: [
      { value: '10', label: 'Maksimal Rp10 Juta (Semua Kandidat)' },
      { value: '8', label: 'Maksimal Rp8 Juta' },
      { value: '6', label: 'Maksimal Rp6 Juta' }
    ]
  },
  {
    key: 'ram_min',
    label: 'Kebutuhan RAM Minimal',
    options: [
      { value: '8', label: 'Minimal 8 GB' },
      { value: '16', label: 'Minimal 16 GB' }
    ]
  }
];

const DEFAULT_SCENARIO = {
  anggaran: '10',
  ram_min: '8'
};

function createDefaultDatabase() {
  return {
    pengguna: [
      { id_pengguna: 1, nama: 'Administrator Sistem', username: 'admin', password: '123', peran: 'admin' },
      { id_pengguna: 2, nama: 'Dr. Hendra Wijaya', username: 'pakar1', password: '123', peran: 'pakar' },
      { id_pengguna: 3, nama: 'Mahasiswa / Penilai', username: 'petugas', password: '123', peran: 'pengguna' }
    ],

    kriteria: [
      { id_kriteria: 1, kode: 'C1', nama: 'Harga (juta Rp)', atribut: 'biaya', keterangan: 'Harga pembelian laptop dalam satuan juta Rupiah' },
      { id_kriteria: 2, kode: 'C2', nama: 'RAM (GB)', atribut: 'manfaat', keterangan: 'Kapasitas memori utama dalam satuan Gigabyte' },
      { id_kriteria: 3, kode: 'C3', nama: 'SSD (GB)', atribut: 'manfaat', keterangan: 'Kapasitas penyimpanan SSD dalam satuan Gigabyte' },
      { id_kriteria: 4, kode: 'C4', nama: 'Baterai (jam)', atribut: 'manfaat', keterangan: 'Ketahanan baterai dalam satuan jam pemakaian' },
      { id_kriteria: 5, kode: 'C5', nama: 'Berat (kg)', atribut: 'biaya', keterangan: 'Bobot fisik laptop dalam satuan kilogram' }
    ],

    alternatif: [
      { id_alternatif: 1, kode: 'A1', nama: 'Laptop A', deskripsi: 'Harga 7 jt, RAM 8 GB, SSD 512 GB, Baterai 8 jam, Berat 1,6 kg' },
      { id_alternatif: 2, kode: 'A2', nama: 'Laptop B', deskripsi: 'Harga 9 jt, RAM 16 GB, SSD 512 GB, Baterai 7 jam, Berat 1,8 kg' },
      { id_alternatif: 3, kode: 'A3', nama: 'Laptop C', deskripsi: 'Harga 6 jt, RAM 8 GB, SSD 256 GB, Baterai 10 jam, Berat 1,4 kg' },
      { id_alternatif: 4, kode: 'A4', nama: 'Laptop D', deskripsi: 'Harga 10 jt, RAM 16 GB, SSD 1024 GB, Baterai 9 jam, Berat 1,5 kg' }
    ],

    // Bobot kriteria sesuai Excel (0.30, 0.25, 0.20, 0.15, 0.10) dalam skala 10-100
    bobot: [
      { id_bobot: 1, id_pengguna: 2, id_kriteria: 1, nilai_bobot: 30 },
      { id_bobot: 2, id_pengguna: 2, id_kriteria: 2, nilai_bobot: 25 },
      { id_bobot: 3, id_pengguna: 2, id_kriteria: 3, nilai_bobot: 20 },
      { id_bobot: 4, id_pengguna: 2, id_kriteria: 4, nilai_bobot: 15 },
      { id_bobot: 5, id_pengguna: 2, id_kriteria: 5, nilai_bobot: 10 }
    ],

    // Matriks keputusan langsung dari nilai riil spesifikasi (sesuai Excel)
    penilaian: [
      // A1 - Laptop A
      { id_penilaian: 1, id_pengguna: 2, id_alternatif: 1, id_kriteria: 1, nilai: 7 },
      { id_penilaian: 2, id_pengguna: 2, id_alternatif: 1, id_kriteria: 2, nilai: 8 },
      { id_penilaian: 3, id_pengguna: 2, id_alternatif: 1, id_kriteria: 3, nilai: 512 },
      { id_penilaian: 4, id_pengguna: 2, id_alternatif: 1, id_kriteria: 4, nilai: 8 },
      { id_penilaian: 5, id_pengguna: 2, id_alternatif: 1, id_kriteria: 5, nilai: 1.6 },

      // A2 - Laptop B
      { id_penilaian: 6, id_pengguna: 2, id_alternatif: 2, id_kriteria: 1, nilai: 9 },
      { id_penilaian: 7, id_pengguna: 2, id_alternatif: 2, id_kriteria: 2, nilai: 16 },
      { id_penilaian: 8, id_pengguna: 2, id_alternatif: 2, id_kriteria: 3, nilai: 512 },
      { id_penilaian: 9, id_pengguna: 2, id_alternatif: 2, id_kriteria: 4, nilai: 7 },
      { id_penilaian: 10, id_pengguna: 2, id_alternatif: 2, id_kriteria: 5, nilai: 1.8 },

      // A3 - Laptop C
      { id_penilaian: 11, id_pengguna: 2, id_alternatif: 3, id_kriteria: 1, nilai: 6 },
      { id_penilaian: 12, id_pengguna: 2, id_alternatif: 3, id_kriteria: 2, nilai: 8 },
      { id_penilaian: 13, id_pengguna: 2, id_alternatif: 3, id_kriteria: 3, nilai: 256 },
      { id_penilaian: 14, id_pengguna: 2, id_alternatif: 3, id_kriteria: 4, nilai: 10 },
      { id_penilaian: 15, id_pengguna: 2, id_alternatif: 3, id_kriteria: 5, nilai: 1.4 },

      // A4 - Laptop D
      { id_penilaian: 16, id_pengguna: 2, id_alternatif: 4, id_kriteria: 1, nilai: 10 },
      { id_penilaian: 17, id_pengguna: 2, id_alternatif: 4, id_kriteria: 2, nilai: 16 },
      { id_penilaian: 18, id_pengguna: 2, id_alternatif: 4, id_kriteria: 3, nilai: 1024 },
      { id_penilaian: 19, id_pengguna: 2, id_alternatif: 4, id_kriteria: 4, nilai: 9 },
      { id_penilaian: 20, id_pengguna: 2, id_alternatif: 4, id_kriteria: 5, nilai: 1.5 }
    ],

    // Aturan penyaringan kondisional opsional berdasarkan harga & RAM
    aturan: [
      { id_aturan: 1, id_alternatif: 1, kondisi: 'anggaran', operator: 'gte', nilai_syarat: '7' },
      { id_aturan: 2, id_alternatif: 1, kondisi: 'ram_min', operator: 'lte', nilai_syarat: '8' },

      { id_aturan: 3, id_alternatif: 2, kondisi: 'anggaran', operator: 'gte', nilai_syarat: '9' },
      { id_aturan: 4, id_alternatif: 2, kondisi: 'ram_min', operator: 'lte', nilai_syarat: '16' },

      { id_aturan: 5, id_alternatif: 3, kondisi: 'anggaran', operator: 'gte', nilai_syarat: '6' },
      { id_aturan: 6, id_alternatif: 3, kondisi: 'ram_min', operator: 'lte', nilai_syarat: '8' },

      { id_aturan: 7, id_alternatif: 4, kondisi: 'anggaran', operator: 'gte', nilai_syarat: '10' },
      { id_aturan: 8, id_alternatif: 4, kondisi: 'ram_min', operator: 'lte', nilai_syarat: '16' }
    ]
  };
}

const DB = {
  load() {
    if (typeof localStorage === 'undefined') return createDefaultDatabase();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createDefaultDatabase();
        this.save(seed);
        return seed;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.kriteria) || !Array.isArray(parsed.alternatif)) {
        const seed = createDefaultDatabase();
        this.save(seed);
        return seed;
      }
      return parsed;
    } catch {
      const seed = createDefaultDatabase();
      this.save(seed);
      return seed;
    }
  },
  save(data) {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  },
  reset() {
    const seed = createDefaultDatabase();
    this.save(seed);
    return seed;
  },
  nextId(list, key) {
    if (!list.length) return 1;
    return Math.max(...list.map(item => Number(item[key]) || 0)) + 1;
  }
};

function getConditionLabel(key) {
  const def = CONDITION_DEFINITIONS.find(c => c.key === key);
  return def ? def.label : key;
}

function getConditionOptionLabel(key, value) {
  const def = CONDITION_DEFINITIONS.find(c => c.key === key);
  if (!def) return value;
  const opt = def.options.find(o => o.value === value);
  return opt ? opt.label : value;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { STORAGE_KEY, CONDITION_DEFINITIONS, DEFAULT_SCENARIO, createDefaultDatabase, DB, getConditionLabel, getConditionOptionLabel };
}
