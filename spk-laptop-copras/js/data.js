/**
 * Data & Penyimpanan Lokal (LocalStorage)
 * SPK Pemilihan Laptop Mahasiswa Berbasis Kesesuaian Anggaran dan Spesifikasi (Metode COPRAS)
 * Studi kasus sesuai dataset Excel (SPK COPRAS Pemilihan Laptop.xlsx) dengan nama model nyata & gambar.
 */

const STORAGE_KEY = 'spk_copras_laptop_real_v2';

const CONDITION_DEFINITIONS = [
  {
    key: 'anggaran',
    label: 'Batas Anggaran Maksimal',
    options: [
      { value: '10', label: 'Maksimal Rp10 Juta (Semua)' },
      { value: '9', label: 'Maksimal Rp9 Juta' },
      { value: '7', label: 'Maksimal Rp7 Juta' },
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
  },
  {
    key: 'ssd_min',
    label: 'Kapasitas SSD Minimal',
    options: [
      { value: '256', label: 'Minimal 256 GB' },
      { value: '512', label: 'Minimal 512 GB' },
      { value: '1024', label: 'Minimal 1024 GB (1 TB)' }
    ]
  },
  {
    key: 'berat_max',
    label: 'Batas Berat Maksimal',
    options: [
      { value: '2.0', label: 'Bebas (\u2264 2,0 kg)' },
      { value: '1.6', label: 'Ringan (\u2264 1,6 kg)' },
      { value: '1.4', label: 'Sangat Ringan (\u2264 1,4 kg)' }
    ]
  }
];

const DEFAULT_SCENARIO = {
  anggaran: '10',
  ram_min: '8',
  ssd_min: '256',
  berat_max: '2.0'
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
      {
        id_alternatif: 1,
        kode: 'A1',
        nama: 'ASUS Vivobook Go 14 (E1404FA)',
        gambar: 'img/a1-asus.jpg',
        deskripsi: 'Harga Rp7 juta • RAM 8 GB • SSD 512 GB • Baterai 8 jam • Berat 1,6 kg'
      },
      {
        id_alternatif: 2,
        kode: 'A2',
        nama: 'Lenovo IdeaPad Slim 3i (14IAH8)',
        gambar: 'img/a2-lenovo.jpg',
        deskripsi: 'Harga Rp9 juta • RAM 16 GB • SSD 512 GB • Baterai 7 jam • Berat 1,8 kg'
      },
      {
        id_alternatif: 3,
        kode: 'A3',
        nama: 'Acer Aspire Lite 14 (AL14-31P)',
        gambar: 'img/a3-acer.png',
        deskripsi: 'Harga Rp6 juta • RAM 8 GB • SSD 256 GB • Baterai 10 jam • Berat 1,4 kg'
      },
      {
        id_alternatif: 4,
        kode: 'A4',
        nama: 'HP Pavilion 14 Plus (14-eh1000)',
        gambar: 'img/a4-hp.png',
        deskripsi: 'Harga Rp10 juta • RAM 16 GB • SSD 1024 GB • Baterai 9 jam • Berat 1,5 kg'
      }
    ],

    bobot: [
      { id_bobot: 1, id_pengguna: 2, id_kriteria: 1, nilai_bobot: 30 },
      { id_bobot: 2, id_pengguna: 2, id_kriteria: 2, nilai_bobot: 25 },
      { id_bobot: 3, id_pengguna: 2, id_kriteria: 3, nilai_bobot: 20 },
      { id_bobot: 4, id_pengguna: 2, id_kriteria: 4, nilai_bobot: 15 },
      { id_bobot: 5, id_pengguna: 2, id_kriteria: 5, nilai_bobot: 10 }
    ],

    penilaian: [
      // A1: ASUS Vivobook Go 14
      { id_penilaian: 1, id_pengguna: 2, id_alternatif: 1, id_kriteria: 1, nilai: 7 },
      { id_penilaian: 2, id_pengguna: 2, id_alternatif: 1, id_kriteria: 2, nilai: 8 },
      { id_penilaian: 3, id_pengguna: 2, id_alternatif: 1, id_kriteria: 3, nilai: 512 },
      { id_penilaian: 4, id_pengguna: 2, id_alternatif: 1, id_kriteria: 4, nilai: 8 },
      { id_penilaian: 5, id_pengguna: 2, id_alternatif: 1, id_kriteria: 5, nilai: 1.6 },

      // A2: Lenovo IdeaPad Slim 3i
      { id_penilaian: 6, id_pengguna: 2, id_alternatif: 2, id_kriteria: 1, nilai: 9 },
      { id_penilaian: 7, id_pengguna: 2, id_alternatif: 2, id_kriteria: 2, nilai: 16 },
      { id_penilaian: 8, id_pengguna: 2, id_alternatif: 2, id_kriteria: 3, nilai: 512 },
      { id_penilaian: 9, id_pengguna: 2, id_alternatif: 2, id_kriteria: 4, nilai: 7 },
      { id_penilaian: 10, id_pengguna: 2, id_alternatif: 2, id_kriteria: 5, nilai: 1.8 },

      // A3: Acer Aspire Lite 14
      { id_penilaian: 11, id_pengguna: 2, id_alternatif: 3, id_kriteria: 1, nilai: 6 },
      { id_penilaian: 12, id_pengguna: 2, id_alternatif: 3, id_kriteria: 2, nilai: 8 },
      { id_penilaian: 13, id_pengguna: 2, id_alternatif: 3, id_kriteria: 3, nilai: 256 },
      { id_penilaian: 14, id_pengguna: 2, id_alternatif: 3, id_kriteria: 4, nilai: 10 },
      { id_penilaian: 15, id_pengguna: 2, id_alternatif: 3, id_kriteria: 5, nilai: 1.4 },

      // A4: HP Pavilion 14 Plus
      { id_penilaian: 16, id_pengguna: 2, id_alternatif: 4, id_kriteria: 1, nilai: 10 },
      { id_penilaian: 17, id_pengguna: 2, id_alternatif: 4, id_kriteria: 2, nilai: 16 },
      { id_penilaian: 18, id_pengguna: 2, id_alternatif: 4, id_kriteria: 3, nilai: 1024 },
      { id_penilaian: 19, id_pengguna: 2, id_alternatif: 4, id_kriteria: 4, nilai: 9 },
      { id_penilaian: 20, id_pengguna: 2, id_alternatif: 4, id_kriteria: 5, nilai: 1.5 }
    ],

    // Aturan penyaringan kondisional dinamis
    aturan: [
      { id_aturan: 1, id_alternatif: 1, kondisi: 'anggaran', operator: 'gte', nilai_syarat: '7' },
      { id_aturan: 2, id_alternatif: 1, kondisi: 'ram_min', operator: 'lte', nilai_syarat: '8' },
      { id_aturan: 3, id_alternatif: 1, kondisi: 'ssd_min', operator: 'lte', nilai_syarat: '512' },
      { id_aturan: 4, id_alternatif: 1, kondisi: 'berat_max', operator: 'gte', nilai_syarat: '1.6' },

      { id_aturan: 5, id_alternatif: 2, kondisi: 'anggaran', operator: 'gte', nilai_syarat: '9' },
      { id_aturan: 6, id_alternatif: 2, kondisi: 'ram_min', operator: 'lte', nilai_syarat: '16' },
      { id_aturan: 7, id_alternatif: 2, kondisi: 'ssd_min', operator: 'lte', nilai_syarat: '512' },
      { id_aturan: 8, id_alternatif: 2, kondisi: 'berat_max', operator: 'gte', nilai_syarat: '1.8' },

      { id_aturan: 9, id_alternatif: 3, kondisi: 'anggaran', operator: 'gte', nilai_syarat: '6' },
      { id_aturan: 10, id_alternatif: 3, kondisi: 'ram_min', operator: 'lte', nilai_syarat: '8' },
      { id_aturan: 11, id_alternatif: 3, kondisi: 'ssd_min', operator: 'lte', nilai_syarat: '256' },
      { id_aturan: 12, id_alternatif: 3, kondisi: 'berat_max', operator: 'gte', nilai_syarat: '1.4' },

      { id_aturan: 13, id_alternatif: 4, kondisi: 'anggaran', operator: 'gte', nilai_syarat: '10' },
      { id_aturan: 14, id_alternatif: 4, kondisi: 'ram_min', operator: 'lte', nilai_syarat: '16' },
      { id_aturan: 15, id_alternatif: 4, kondisi: 'ssd_min', operator: 'lte', nilai_syarat: '1024' },
      { id_aturan: 16, id_alternatif: 4, kondisi: 'berat_max', operator: 'gte', nilai_syarat: '1.5' }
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
