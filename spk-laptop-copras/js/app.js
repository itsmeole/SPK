/* ==========================================================================
   UI Controller — SPK Pemilihan Laptop Mahasiswa (Metode COPRAS)
   Zero Auth · Dynamic Filtering · Direct Inline CRUD · Formal Print Ready
   ========================================================================== */

(function () {
  'use strict';

  var VALID_VIEWS = ['ringkasan', 'perhitungan', 'kriteria', 'alternatif'];

  var state = {
    db: window.SPKData.loadData(),
    activeView: 'ringkasan',
    filters: {},
    activePreset: 'default',
    // Kriteria CRUD state
    kriteriaFormMode: null, // null | 'add' | 'edit'
    editingKriteriaId: null,
    deletingKriteriaId: null,
    kriteriaError: '',
    kriteriaSuccess: '',
    // Alternatif CRUD state
    alternatifFormMode: null, // null | 'add' | 'edit'
    editingAlternatifId: null,
    deletingAlternatifId: null,
    alternatifError: '',
    alternatifSuccess: '',
    // Global reset confirm state
    resetConfirmOpen: false,
    globalNotice: ''
  };

  /* ---------- Formatters & Escaping ---------- */

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtFixed(val, digits) {
    var n = Number(val);
    if (!Number.isFinite(n)) return '—';
    var factor = Math.pow(10, digits);
    var rounded = Math.round((n + (n >= 0 ? 1e-12 : -1e-12)) * factor) / factor;
    return rounded.toFixed(digits).replace('.', ',');
  }

  function fmtSpec(val) {
    var n = Number(val);
    if (!Number.isFinite(n)) return '—';
    if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
    return String(Number(n.toFixed(4))).replace('.', ',');
  }

  function fmtPercent(val) {
    var n = Number(val);
    if (!Number.isFinite(n)) return '—';
    return fmtFixed(n, 2) + '%';
  }

  function formatDateID() {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(new Date());
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  function hasActiveFilters() {
    return Object.keys(state.filters).some(function (kId) {
      var v = state.filters[kId];
      return v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v)) && Number(v) > 0;
    });
  }

  function describeActiveFilters() {
    var parts = [];
    state.db.kriteria.forEach(function (k) {
      var raw = state.filters[k.id];
      if (raw !== '' && raw !== null && raw !== undefined && Number.isFinite(Number(raw)) && Number(raw) > 0) {
        var op = k.atribut === 'biaya' ? '≤' : '≥';
        var rangeLbl = window.SPKData.getSubkriteriaLabel(k, raw);
        parts.push(k.nama + ' ' + op + ' ' + rangeLbl + ' (skor ' + fmtSpec(raw) + ')');
      }
    });
    return parts.length > 0 ? parts.join(' · ') : 'Semua alternatif (tanpa batas penyaringan)';
  }

  /* ---------- Navigation & Hash Routing ---------- */

  function getViewFromHash() {
    var raw = (window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
    if (VALID_VIEWS.indexOf(raw) !== -1) return raw;
    return 'ringkasan';
  }

  function setView(viewName, updateHash) {
    if (VALID_VIEWS.indexOf(viewName) === -1) viewName = 'ringkasan';
    state.activeView = viewName;
    state.kriteriaError = '';
    state.kriteriaSuccess = '';
    state.alternatifError = '';
    state.alternatifSuccess = '';
    state.deletingKriteriaId = null;
    state.deletingAlternatifId = null;

    if (updateHash !== false) {
      if (window.location.hash !== '#' + viewName) {
        try {
          history.replaceState(null, '', '#' + viewName);
        } catch (e) {
          window.location.hash = viewName;
        }
      }
    }

    updateSidebarActive();
    closeMobileSidebar();
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function updateSidebarActive() {
    var buttons = document.querySelectorAll('#sidebarNav .nav-item[data-view]');
    buttons.forEach(function (btn) {
      var isAct = btn.getAttribute('data-view') === state.activeView;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-current', isAct ? 'page' : 'false');
    });
  }

  function closeMobileSidebar() {
    var sb = document.getElementById('sidebar');
    var bd = document.getElementById('sidebarBackdrop');
    if (sb) sb.classList.remove('is-open');
    if (bd) bd.classList.remove('is-open');
  }

  function renderResetControl() {
    var container = document.getElementById('resetContainer');
    if (!container) return;

    if (!state.resetConfirmOpen) {
      container.innerHTML =
        '<button type="button" class="nav-item" id="btnResetTrigger">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' +
        '<polyline points="1 4 1 10 7 10"></polyline>' +
        '<path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>' +
        '</svg>' +
        '<span>Reset Default</span>' +
        '</button>';

      document.getElementById('btnResetTrigger').addEventListener('click', function () {
        state.resetConfirmOpen = true;
        renderResetControl();
      });
    } else {
      container.innerHTML =
        '<div class="reset-confirm-box">' +
        '<p>Kembalikan kriteria dan alternatif ke data awal?</p>' +
        '<div class="reset-confirm-actions">' +
        '<button type="button" class="btn btn-xs btn-danger-soft" id="btnResetConfirm">Ya, Reset</button>' +
        '<button type="button" class="btn btn-xs" id="btnResetCancel">Batal</button>' +
        '</div>' +
        '</div>';

      document.getElementById('btnResetConfirm').addEventListener('click', function () {
        state.db = window.SPKData.resetData();
        state.filters = {};
        state.activePreset = 'default';
        state.kriteriaFormMode = null;
        state.alternatifFormMode = null;
        state.resetConfirmOpen = false;
        state.globalNotice = 'Data berhasil dikembalikan ke dataset awal SPK COPRAS Pemilihan Laptop.';
        renderResetControl();
        render();
      });

      document.getElementById('btnResetCancel').addEventListener('click', function () {
        state.resetConfirmOpen = false;
        renderResetControl();
      });
    }
  }

  /* ---------- VIEW 1: RINGKASAN ---------- */

  function renderRingkasan() {
    var db = state.db;
    var bobotInfo = window.COPRAS.normalizeWeights(db.kriteria);
    var defaultRes = window.COPRAS.calculateCOPRAS(db.kriteria, db.alternatif, {});

    var benefitCount = db.kriteria.filter(function (k) {
      return k.atribut === 'manfaat';
    }).length;
    var costCount = db.kriteria.length - benefitCount;

    var topAlt = defaultRes.hasResult && defaultRes.terbaik ? defaultRes.terbaik : null;

    var html = '';

    if (state.globalNotice) {
      html +=
        '<div class="notice notice-success">' +
        '<span>' + esc(state.globalNotice) + '</span>' +
        '<button type="button" class="btn btn-xs btn-ghost" id="dismissGlobalNotice">Tutup</button>' +
        '</div>';
    }

    html +=
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Pemilihan Laptop Mahasiswa</h1>' +
      '<p class="page-subtitle">Sistem Pendukung Keputusan Multi-Kriteria — Metode COPRAS</p>' +
      '</div>' +
      '<div class="page-actions">' +
      '<button type="button" class="btn btn-primary" data-go-view="perhitungan">Mulai Perhitungan COPRAS &rarr;</button>' +
      '</div>' +
      '</div>';

    // 4-KPI Row
    html +=
      '<div class="kpi-grid">' +
      '<div class="kpi-card">' +
      '<div class="kpi-label">Jumlah Kriteria</div>' +
      '<div class="kpi-value">' + db.kriteria.length + '</div>' +
      '<div class="kpi-meta">' + benefitCount + ' Manfaat &middot; ' + costCount + ' Biaya</div>' +
      '</div>' +
      '<div class="kpi-card">' +
      '<div class="kpi-label">Alternatif Laptop</div>' +
      '<div class="kpi-value">' + db.alternatif.length + '</div>' +
      '<div class="kpi-meta">' + defaultRes.penyaringan.layak.length + ' kandidat siap dievaluasi</div>' +
      '</div>' +
      '<div class="kpi-card">' +
      '<div class="kpi-label">Total Bobot</div>' +
      '<div class="kpi-value">' + fmtSpec(bobotInfo.totalBobot) + '</div>' +
      '<div class="kpi-meta">Normalisasi ' + fmtFixed(bobotInfo.totalNormal, 3) + '</div>' +
      '</div>' +
      '<div class="kpi-card">' +
      '<div class="kpi-label">Rekomendasi Default</div>' +
      '<div class="kpi-value">' + (topAlt ? esc(topAlt.kode) : '—') + '</div>' +
      '<div class="kpi-meta">' +
      (topAlt ? 'U = ' + fmtPercent(topAlt.u) + ' &middot; ' + esc(topAlt.nama) : 'Belum tersedia') +
      '</div>' +
      '</div>' +
      '</div>';

    // Criteria Summary Card
    html +=
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h2 class="card-title">Kriteria &amp; Bobot Penilaian</h2>' +
      '<p class="card-desc">Referensi bobot awal dan bobot ternormalisasi (w<sub>j</sub>) untuk kalkulasi COPRAS</p>' +
      '</div>' +
      '<button type="button" class="btn btn-link" data-go-view="kriteria">Kelola Kriteria &rarr;</button>' +
      '</div>' +
      '<div class="card-body flush">' +
      '<div class="table-wrap">' +
      '<table class="data-table">' +
      '<thead><tr>' +
      '<th>Kode</th>' +
      '<th>Nama Kriteria</th>' +
      '<th>Satuan</th>' +
      '<th>Atribut</th>' +
      '<th class="num">Bobot Awal</th>' +
      '<th class="num">Bobot Normal</th>' +
      '<th>Keterangan Syarat</th>' +
      '</tr></thead>' +
      '<tbody>';

    bobotInfo.items.forEach(function (w, idx) {
      var k = db.kriteria[idx];
      var badgeCls = k.atribut === 'manfaat' ? 'badge-benefit' : 'badge-cost';
      var attrLabel = k.atribut === 'manfaat' ? 'Manfaat' : 'Biaya';
      html +=
        '<tr>' +
        '<td><span class="code-chip">' + esc(k.kode) + '</span></td>' +
        '<td class="cell-primary">' + esc(k.nama) + '</td>' +
        '<td class="cell-muted">' + esc(k.satuan || '—') + '</td>' +
        '<td><span class="badge ' + badgeCls + '">' + attrLabel + '</span></td>' +
        '<td class="num">' + fmtSpec(w.bobotAwal) + '</td>' +
        '<td class="num mono-num">' + fmtFixed(w.bobotNormal, 3) + '</td>' +
        '<td class="cell-muted">' + esc(k.syarat_info || '—') + '</td>' +
        '</tr>';
    });

    html +=
      '<tr class="row-summary">' +
      '<td colspan="4">Total</td>' +
      '<td class="num">' + fmtSpec(bobotInfo.totalBobot) + '</td>' +
      '<td class="num mono-num">' + fmtFixed(bobotInfo.totalNormal, 3) + '</td>' +
      '<td></td>' +
      '</tr>' +
      '</tbody></table></div></div></section>';

    // Alternatives & Spec Matrix Card
    html +=
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h2 class="card-title">Alternatif Laptop &amp; Matriks Spesifikasi</h2>' +
      '<p class="card-desc">Nilai spesifikasi aktual masing-masing kandidat laptop mahasiswa</p>' +
      '</div>' +
      '<button type="button" class="btn btn-link" data-go-view="alternatif">Kelola Alternatif &rarr;</button>' +
      '</div>' +
      '<div class="card-body flush">' +
      '<div class="table-wrap">' +
      '<table class="data-table">' +
      '<thead><tr>' +
      '<th>Kode</th>' +
      '<th>Model Laptop</th>';

    db.kriteria.forEach(function (k) {
      html +=
        '<th class="num">' +
        esc(k.kode) + ' ' + esc(k.nama) +
        (k.satuan ? '<span class="th-sub">' + esc(k.satuan) + '</span>' : '') +
        '</th>';
    });

    html += '</tr></thead><tbody>';

    db.alternatif.forEach(function (alt) {
      html +=
        '<tr>' +
        '<td><span class="code-chip">' + esc(alt.kode) + '</span></td>' +
        '<td class="cell-primary">' + esc(alt.nama) + '</td>';

      db.kriteria.forEach(function (k) {
        var val = alt.nilai ? alt.nilai[k.id] : undefined;
        var lbl = window.SPKData.getSubkriteriaLabel(k, val);
        html += '<td class="num">' + esc(lbl) + ' <span class="cell-muted mono-num">(' + fmtSpec(val) + ')</span></td>';
      });

      html += '</tr>';
    });

    html += '</tbody></table></div></div></section>';

    // Tabel Konversi Sub-Kriteria (Range -> Skor 1–5)
    html +=
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h2 class="card-title">Tabel Konversi Sub-Kriteria (Range &rarr; Skor 1&ndash;5)</h2>' +
      '<p class="card-desc">Rentang spesifikasi dan keterangannya dikonversi ke skor 1&ndash;5 sebelum masuk matriks COPRAS</p>' +
      '</div>' +
      '<button type="button" class="btn btn-link" data-go-view="kriteria">Edit Rentang &rarr;</button>' +
      '</div>' +
      '<div class="card-body flush"><div class="table-wrap">' +
      '<table class="data-table"><thead><tr>' +
      '<th>Kriteria</th><th>Atribut</th><th>Skor 1</th><th>Skor 2</th><th>Skor 3</th><th>Skor 4</th><th>Skor 5</th>' +
      '</tr></thead><tbody>';

    db.kriteria.forEach(function (k) {
      var badgeCls = k.atribut === 'manfaat' ? 'badge-benefit' : 'badge-cost';
      var attrLabel = k.atribut === 'manfaat' ? 'Manfaat' : 'Biaya';
      var subs = Array.isArray(k.subkriteria) ? k.subkriteria : window.SPKData.getDefaultSubkriteria();
      html +=
        '<tr>' +
        '<td class="cell-primary"><span class="code-chip">' + esc(k.kode) + '</span> ' + esc(k.nama) + '</td>' +
        '<td><span class="badge ' + badgeCls + '">' + attrLabel + '</span></td>';
      for (var s = 1; s <= 5; s++) {
        var found = subs.find(function (item) { return Number(item.skor) === s; });
        var lblTxt = found && found.label ? found.label : 'Skor ' + s;
        var ketTxt = found && found.keterangan ? '<span class="sub-ket">' + esc(found.keterangan) + '</span>' : '';
        html += '<td><div>' + esc(lblTxt) + '</div>' + ketTxt + '</td>';
      }
      html += '</tr>';
    });

    html += '</tbody></table></div></div></section>';

    return html;
  }

  /* ---------- VIEW 2: PERHITUNGAN COPRAS ---------- */

  function renderPerhitunganShell() {
    var html = '';

    // Formal Print-Only Kop Header
    html +=
      '<div class="print-only">' +
      '<div class="print-kop">' +
      '<p class="print-kop-inst">Sistem Pendukung Keputusan Multi-Kriteria</p>' +
      '<p class="print-kop-title">Laporan Hasil Perhitungan Metode COPRAS — Pemilihan Laptop Mahasiswa</p>' +
      '<p class="print-kop-sub">Complex Proportional Assessment (Normalisasi Bobot, Matriks 6 Langkah, dan Uji Sensitivitas &plusmn;10%)</p>' +
      '</div>' +
      '<table class="print-meta-table">' +
      '<tr>' +
      '<td style="width:18%">Tanggal Cetak</td><td style="width:32%">: ' + esc(formatDateID()) + '</td>' +
      '<td style="width:18%">Jumlah Kriteria</td><td style="width:32%">: ' + state.db.kriteria.length + ' kriteria</td>' +
      '</tr>' +
      '<tr>' +
      '<td>Batas Penyaringan</td><td colspan="3" id="printFilterSummary">: ' + esc(describeActiveFilters()) + '</td>' +
      '</tr>' +
      '</table>' +
      '</div>';

    // Screen Header
    html +=
      '<div class="page-header no-print">' +
      '<div>' +
      '<h1 class="page-title">Perhitungan COPRAS</h1>' +
      '<p class="page-subtitle">Penyaringan kelayakan dinamis, kalkulasi 6 langkah transparan, dan analisis sensitivitas</p>' +
      '</div>' +
      '<div class="page-actions">' +
      '<button type="button" class="btn" id="btnPrintReport">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
      '<polyline points="6 9 6 2 18 2 18 9"></polyline>' +
      '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>' +
      '<rect x="6" y="14" width="12" height="8"></rect>' +
      '</svg>' +
      '<span>Cetak Laporan</span>' +
      '</button>' +
      '</div>' +
      '</div>';

    // Dynamic Filter Bar Card (kept separate from results mount so typing preserves focus)
    html += '<section class="card filter-card no-print" id="filterBarMount"></section>';

    // Results Mount (updated live on any filter change)
    html += '<div id="coprasResultsMount"></div>';

    // Print-Only Formal Signature Footer
    html +=
      '<div class="print-only print-signature">' +
      '<div class="print-signature-box">' +
      '<div>Dicetak pada ' + esc(formatDateID()) + '</div>' +
      '<div>Penyusun / Pengambil Keputusan,</div>' +
      '<div class="print-signature-space"></div>' +
      '<div class="print-signature-line">( ____________________________ )</div>' +
      '</div>' +
      '</div>';

    return html;
  }

  function renderFilterBar() {
    var mount = document.getElementById('filterBarMount');
    if (!mount) return;

    var clearVisible = hasActiveFilters();
    var html =
      '<div class="card-body">' +
      '<div class="filter-header-row">' +
      '<div class="preset-group">' +
      '<button type="button" class="preset-btn ' + (state.activePreset === 'default' ? 'active' : '') + '" data-preset="default">Semua</button>' +
      '<button type="button" class="preset-btn ' + (state.activePreset === 'hemat' ? 'active' : '') + '" data-preset="hemat">Hemat &le; 7,9 Jt</button>' +
      '<button type="button" class="preset-btn ' + (state.activePreset === 'ram16' ? 'active' : '') + '" data-preset="ram16">RAM &ge; 16 GB</button>' +
      '</div>' +
      '<div id="filterActionMount">' +
      (clearVisible
        ? '<button type="button" class="btn btn-xs btn-ghost" id="btnClearFilters">Bersihkan Filter</button>'
        : '<span class="cell-muted">Pilih Semua untuk tanpa batas</span>') +
      '</div>' +
      '</div>' +
      '<div class="filter-grid">';

    state.db.kriteria.forEach(function (k) {
      var isCost = k.atribut === 'biaya';
      var dirLabel = isCost ? 'Maksimal' : 'Minimal';
      var opText = isCost ? '&le; maks' : '&ge; min';
      var opSym = isCost ? '&le; ' : '&ge; ';
      var curVal = state.filters[k.id] !== undefined && state.filters[k.id] !== null ? String(state.filters[k.id]) : '';
      var subs = Array.isArray(k.subkriteria) && k.subkriteria.length ? k.subkriteria : window.SPKData.getDefaultSubkriteria();

      html +=
        '<div class="filter-field">' +
        '<label class="filter-label" for="flt_' + esc(k.id) + '">' +
        '<span>' + esc(k.nama) + ' ' + dirLabel + '</span>' +
        '<span class="filter-op">' + opText + '</span>' +
        '</label>' +
        '<select class="select" id="flt_' + esc(k.id) + '" data-filter-id="' + esc(k.id) + '">' +
        '<option value="">Semua (Tanpa Batas)</option>';

      subs.forEach(function (s) {
        var sel = curVal === String(s.skor) ? ' selected' : '';
        var ketPart = s.keterangan ? ' · ' + s.keterangan : '';
        html += '<option value="' + esc(s.skor) + '"' + sel + '>' + opSym + esc(s.label + ketPart) + ' (Skor ' + esc(s.skor) + ')</option>';
      });

      html += '</select></div>';
    });

    html += '</div></div>';
    mount.innerHTML = html;

    // Bind presets
    mount.querySelectorAll('.preset-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var preset = btn.getAttribute('data-preset');
        applyFilterPreset(preset);
      });
    });

    var clearBtn = document.getElementById('btnClearFilters');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        applyFilterPreset('default');
      });
    }

    function refreshFilterActionControl() {
      var actMount = document.getElementById('filterActionMount');
      if (!actMount) return;
      var hasVal = Object.keys(state.filters).some(function (k) {
        var v = state.filters[k];
        return v !== '' && v !== null && v !== undefined;
      });
      if (hasVal) {
        actMount.innerHTML = '<button type="button" class="btn btn-xs btn-ghost" id="btnClearFilters">Bersihkan Filter</button>';
        var cb = document.getElementById('btnClearFilters');
        if (cb) {
          cb.addEventListener('click', function () {
            applyFilterPreset('default');
          });
        }
      } else {
        actMount.innerHTML = '<span class="cell-muted">Pilih &ldquo;Semua&rdquo; untuk tanpa batas</span>';
      }
    }

    // Bind live range dropdown filters
    mount.querySelectorAll('select[data-filter-id]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var kId = sel.getAttribute('data-filter-id');
        state.filters[kId] = sel.value;
        state.activePreset = detectPresetFromFilters();
        updatePresetButtonStates();
        refreshFilterActionControl();
        renderCoprasResults();
      });
    });
  }

  function detectPresetFromFilters() {
    var activeKeys = Object.keys(state.filters).filter(function (k) {
      var v = state.filters[k];
      return v !== '' && v !== null && v !== undefined;
    });
    if (activeKeys.length === 0) return 'default';
    if (activeKeys.length === 1 && activeKeys[0] === 'C1' && Number(state.filters.C1) === 2) return 'hemat';
    if (activeKeys.length === 1 && activeKeys[0] === 'C2' && Number(state.filters.C2) === 4) return 'ram16';
    return 'custom';
  }

  function updatePresetButtonStates() {
    var mount = document.getElementById('filterBarMount');
    if (!mount) return;
    mount.querySelectorAll('.preset-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-preset') === state.activePreset);
    });
  }

  function applyFilterPreset(preset) {
    state.filters = {};
    state.activePreset = preset;

    if (preset === 'hemat') {
      var hargaCrit =
        state.db.kriteria.find(function (k) { return k.id === 'C1'; }) ||
        state.db.kriteria.find(function (k) { return k.atribut === 'biaya'; });
      if (hargaCrit) state.filters[hargaCrit.id] = '2';
    } else if (preset === 'ram16') {
      var ramCrit =
        state.db.kriteria.find(function (k) { return k.id === 'C2'; }) ||
        state.db.kriteria.find(function (k) { return k.atribut === 'manfaat'; });
      if (ramCrit) state.filters[ramCrit.id] = '4';
    }

    renderFilterBar();
    renderCoprasResults();
  }

  function renderCoprasResults() {
    var mount = document.getElementById('coprasResultsMount');
    if (!mount) return;

    var printFlt = document.getElementById('printFilterSummary');
    if (printFlt) {
      printFlt.textContent = ': ' + describeActiveFilters();
    }

    var db = state.db;
    var res = window.COPRAS.calculateCOPRAS(db.kriteria, db.alternatif, state.filters);
    var sens = res.hasResult
      ? window.COPRAS.runSensitivityAnalysis(db.kriteria, db.alternatif, state.filters, 0.1)
      : { hasResult: false, scenarios: [], stableCount: 0, totalScenarios: 0 };

    var html = '';

    // If no feasible alternatives or calculation error
    if (!res.hasResult) {
      html +=
        '<div class="card">' +
        '<div class="empty-state">' +
        '<h3>Perhitungan Tidak Dapat Dilanjutkan</h3>' +
        '<p>' + esc(res.error) + '</p>' +
        '<button type="button" class="btn btn-primary btn-sm" id="btnResetFiltersEmpty">Tampilkan Semua Alternatif</button>' +
        '</div>' +
        '</div>';

      // Still render Feasibility table so user sees WHY each alternative failed
      html += renderFeasibilityTable(res);
      mount.innerHTML = html;

      var resetEmptyBtn = document.getElementById('btnResetFiltersEmpty');
      if (resetEmptyBtn) {
        resetEmptyBtn.addEventListener('click', function () {
          applyFilterPreset('default');
        });
      }
      return;
    }

    // 1. Recommendation & Horizontal Utility Bar Chart Split
    var top = res.terbaik;
    var topAltFull = db.alternatif.find(function (a) { return a.id === top.id; });

    html += '<div class="result-overview-grid">';

    // Winner Card
    html +=
      '<div class="winner-card">' +
      '<div>' +
      '<div class="winner-eyebrow">' +
      '<span class="badge badge-accent">Rekomendasi Utama &middot; Peringkat 1</span>' +
      '<span class="code-chip">' + esc(top.kode) + '</span>' +
      '</div>' +
      '<h2 class="winner-name">' + esc(top.nama) + '</h2>' +
      '<div class="winner-specs">';

    if (topAltFull) {
      db.kriteria.forEach(function (k) {
        var lbl = window.SPKData.getSubkriteriaLabel(k, topAltFull.nilai[k.id]);
        html +=
          '<span class="spec-pill">' +
          esc(k.nama) + ': <strong>' + esc(lbl) + '</strong></span>';
      });
    }

    html +=
      '</div></div>' +
      '<div class="winner-metrics">' +
      '<div>' +
      '<div class="metric-box-label">Signifikansi (Q<sub>i</sub>)</div>' +
      '<div class="metric-box-val">' + fmtFixed(top.q, 4) + '</div>' +
      '</div>' +
      '<div>' +
      '<div class="metric-box-label">Utilitas (U<sub>i</sub>)</div>' +
      '<div class="metric-box-val accent">' + fmtPercent(top.u) + '</div>' +
      '</div>' +
      '<div>' +
      '<div class="metric-box-label">Uji Sensitivitas &plusmn;10%</div>' +
      '<div class="metric-box-val">' + sens.stableCount + '/' + sens.totalScenarios + ' stabil</div>' +
      '</div>' +
      '</div>' +
      '</div>';

    // Horizontal Bar Chart Card
    html +=
      '<div class="card chart-card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h3 class="card-title">Perbandingan Skor Utilitas (U<sub>i</sub>)</h3>' +
      '<p class="card-desc">' + res.penyaringan.layak.length + ' dari ' + db.alternatif.length + ' alternatif layak dievaluasi</p>' +
      '</div>' +
      '</div>' +
      '<div class="card-body">' +
      '<div class="bar-list">';

    res.ranking.forEach(function (r) {
      var widthPct = Math.max(2, Math.min(100, r.u));
      html +=
        '<div class="bar-item">' +
        '<div class="bar-meta">' +
        '<span class="bar-label">#' + r.peringkat + ' ' + esc(r.kode) + ' &middot; ' + esc(r.nama) + '</span>' +
        '<span class="bar-score"><strong>' + fmtPercent(r.u) + '</strong> (Q = ' + fmtFixed(r.q, 4) + ')</span>' +
        '</div>' +
        '<div class="bar-track">' +
        '<div class="bar-fill ' + (r.peringkat === 1 ? 'is-top' : '') + '" style="width:' + widthPct.toFixed(2) + '%"></div>' +
        '</div>' +
        '</div>';
    });

    html += '</div></div></div>';
    html += '</div>'; // end result-overview-grid

    // 1b. Kesimpulan General Rekomendasi (Teks Template Dinamis)
    var runnerUp = res.ranking.length > 1 ? res.ranking[1] : null;
    var runnerUpClause = runnerUp
      ? ', diikuti oleh <strong>' + esc(runnerUp.kode) + ' : ' + esc(runnerUp.nama) + '</strong> (' + fmtPercent(runnerUp.u) + ')'
      : '';
    var stabilityClause = sens.stableCount === sens.totalScenarios
      ? 'stabil pada seluruh <strong>' + sens.stableCount + '/' + sens.totalScenarios + '</strong> skenario'
      : 'stabil pada <strong>' + sens.stableCount + '/' + sens.totalScenarios + '</strong> skenario';
    var conclusionText =
      'Berdasarkan penyaringan terhadap <strong>' + db.alternatif.length + '</strong> alternatif ' +
      '(<strong>' + res.penyaringan.layak.length + ' layak</strong>, <strong>' + res.penyaringan.gugur.length + ' gugur</strong>) ' +
      'serta perhitungan metode COPRAS pada <strong>' + db.kriteria.length + '</strong> kriteria aktif, ' +
      'alternatif terbaik yang direkomendasikan adalah <strong>' + esc(top.kode) + ' : ' + esc(top.nama) + '</strong> ' +
      'dengan nilai signifikansi relatif <strong>Q<sub>i</sub> = ' + fmtFixed(top.q, 4) + '</strong> dan utilitas kuantitatif ' +
      '<strong>U<sub>i</sub> = ' + fmtPercent(top.u) + '</strong>' + runnerUpClause + '. ' +
      'Uji sensitivitas bobot &plusmn;10% menunjukkan peringkat pertama ' + stabilityClause + ', ' +
      'sehingga <strong>' + esc(top.nama) + '</strong> layak dijadikan pilihan utama sesuai kesesuaian anggaran dan spesifikasi yang ditetapkan.';

    html +=
      '<section class="card conclusion-card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h3 class="card-title">Kesimpulan Rekomendasi</h3>' +
      '</div>' +
      '</div>' +
      '<div class="card-body">' +
      '<p class="conclusion-text">' + conclusionText + '</p>' +
      '</div>' +
      '</section>';

    // 2. Tabel Penyaringan Kelayakan
    html += renderFeasibilityTable(res);

    // 3. Normalisasi Bobot Kriteria
    html +=
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h3 class="card-title">Normalisasi Bobot Kriteria (w<sub>j</sub>)</h3>' +
      '<p class="card-desc">w<sub>j</sub> = bobot<sub>j</sub> / &Sigma;bobot sehingga total bobot ternormalisasi sama dengan 1,000</p>' +
      '</div>' +
      '</div>' +
      '<div class="card-body flush"><div class="table-wrap">' +
      '<table class="data-table"><thead><tr>' +
      '<th>Kode</th><th>Kriteria</th><th>Atribut</th><th class="num">Bobot Awal</th><th class="num">Bobot Normal (w<sub>j</sub>)</th>' +
      '</tr></thead><tbody>';

    res.bobotInfo.items.forEach(function (w) {
      var badgeCls = w.atribut === 'manfaat' ? 'badge-benefit' : 'badge-cost';
      var attrLabel = w.atribut === 'manfaat' ? 'Manfaat' : 'Biaya';
      html +=
        '<tr>' +
        '<td><span class="code-chip">' + esc(w.kode) + '</span></td>' +
        '<td class="cell-primary">' + esc(w.nama) + (w.satuan ? ' <span class="cell-muted">(' + esc(w.satuan) + ')</span>' : '') + '</td>' +
        '<td><span class="badge ' + badgeCls + '">' + attrLabel + '</span></td>' +
        '<td class="num">' + fmtSpec(w.bobotAwal) + '</td>' +
        '<td class="num mono-num">' + fmtFixed(w.bobotNormal, 3) + '</td>' +
        '</tr>';
    });

    html +=
      '<tr class="row-summary">' +
      '<td colspan="3">Total</td>' +
      '<td class="num">' + fmtSpec(res.bobotInfo.totalBobot) + '</td>' +
      '<td class="num mono-num">' + fmtFixed(res.bobotInfo.totalNormal, 3) + '</td>' +
      '</tr></tbody></table></div></div></section>';

    // 4. Langkah 1: Matriks Keputusan (x_ij)
    html += renderMatrixCard(
      'Langkah 1 — Matriks Keputusan (x<sub>ij</sub>)',
      'Nilai spesifikasi aktual untuk alternatif layak beserta jumlah kolom (&Sigma;x<sub>ij</sub>)',
      res.kriteria,
      res.decisionRows,
      function (val) { return fmtSpec(val); },
      res.colSums
    );

    // 5. Langkah 2: Matriks Normalisasi (r_ij)
    html += renderMatrixCard(
      'Langkah 2 — Matriks Normalisasi (r<sub>ij</sub> = x<sub>ij</sub> / &Sigma;x<sub>ij</sub>)',
      'Normalisasi proporsional linier; kriteria biaya tidak dibalik pada tahap normalisasi COPRAS',
      res.kriteria,
      res.normalizedRows,
      function (val) { return fmtFixed(val, 4); },
      null
    );

    // 6. Langkah 3: Matriks Normalisasi Terbobot (d_ij)
    html += renderMatrixCard(
      'Langkah 3 — Matriks Normalisasi Terbobot (d<sub>ij</sub> = r<sub>ij</sub> &times; w<sub>j</sub>)',
      'Perkalian elemen matriks normalisasi dengan bobot ternormalisasi masing-masing kriteria',
      res.kriteria,
      res.weightedRows,
      function (val) { return fmtFixed(val, 4); },
      null
    );

    // 7. Langkah 4 & 5: S+i, S-i, S-min/S-i, Qi
    html +=
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h3 class="card-title">Langkah 4 &amp; 5 — Nilai S<sub>+i</sub>, S<sub>&minus;i</sub>, dan Signifikansi Relatif (Q<sub>i</sub>)</h3>' +
      '<p class="card-desc">Q<sub>i</sub> = S<sub>+i</sub> + (S<sub>&minus;min</sub> &times; &Sigma;S<sub>&minus;</sub>) / (S<sub>&minus;i</sub> &times; &Sigma;(S<sub>&minus;min</sub> / S<sub>&minus;i</sub>))</p>' +
      '</div>' +
      '</div>' +
      '<div class="card-body flush"><div class="table-wrap">' +
      '<table class="data-table"><thead><tr>' +
      '<th>Kode</th>' +
      '<th>Alternatif</th>' +
      '<th class="num">S<sub>+i</sub> (Manfaat)</th>' +
      '<th class="num">S<sub>&minus;i</sub> (Biaya)</th>' +
      '<th class="num">S<sub>&minus;min</sub> / S<sub>&minus;i</sub></th>' +
      '<th class="num">Q<sub>i</sub></th>' +
      '</tr></thead><tbody>';

    res.sRows.forEach(function (r) {
      var isWinner = top && r.id === top.id;
      html +=
        '<tr class="' + (isWinner ? 'row-winner' : '') + '">' +
        '<td><span class="code-chip">' + esc(r.kode) + '</span></td>' +
        '<td class="cell-primary">' + esc(r.nama) + '</td>' +
        '<td class="num mono-num">' + fmtFixed(r.sPlus, 4) + '</td>' +
        '<td class="num mono-num">' + fmtFixed(r.sMinus, 4) + '</td>' +
        '<td class="num mono-num">' + (res.hasCost ? fmtFixed(r.ratio, 4) : '—') + '</td>' +
        '<td class="num mono-num"><strong>' + fmtFixed(r.q, 4) + '</strong></td>' +
        '</tr>';
    });

    html +=
      '<tr class="row-summary">' +
      '<td colspan="2">Total</td>' +
      '<td class="num mono-num">' + fmtFixed(res.summary.sumSPlus, 4) + '</td>' +
      '<td class="num mono-num">' + fmtFixed(res.summary.sumSMinus, 4) + '</td>' +
      '<td class="num mono-num">' + (res.hasCost ? fmtFixed(res.summary.sumRatio, 4) : '—') + '</td>' +
      '<td class="num mono-num">' + fmtFixed(res.summary.sumQ, 4) + '</td>' +
      '</tr></tbody></table></div>' +
      '<div class="param-strip">' +
      '<span class="param-item">S<sub>&minus;min</sub>:<strong>' + (res.hasCost ? fmtFixed(res.summary.sMinusMin, 4) : '—') + '</strong></span>' +
      '<span class="param-item">&Sigma;S<sub>&minus;</sub>:<strong>' + fmtFixed(res.summary.sumSMinus, 4) + '</strong></span>' +
      '<span class="param-item">&Sigma;(S<sub>&minus;min</sub> / S<sub>&minus;</sub>):<strong>' + (res.hasCost ? fmtFixed(res.summary.sumRatio, 4) : '—') + '</strong></span>' +
      '<span class="param-item">Q<sub>max</sub>:<strong>' + fmtFixed(res.summary.qMax, 4) + '</strong></span>' +
      '</div></div></section>';

    // 8. Langkah 6: Utilitas (U_i) & Peringkat
    html +=
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h3 class="card-title">Langkah 6 — Utilitas Kuantitatif (U<sub>i</sub>) &amp; Peringkat Akhir</h3>' +
      '<p class="card-desc">U<sub>i</sub> = (Q<sub>i</sub> / Q<sub>max</sub>) &times; 100% diurutkan dari nilai tertinggi ke terendah</p>' +
      '</div>' +
      '</div>' +
      '<div class="card-body flush"><div class="table-wrap">' +
      '<table class="data-table"><thead><tr>' +
      '<th class="center">Peringkat</th>' +
      '<th>Kode</th>' +
      '<th>Alternatif Laptop</th>' +
      '<th class="num">Q<sub>i</sub></th>' +
      '<th class="num">U<sub>i</sub> (%)</th>' +
      '<th>Status Rekomendasi</th>' +
      '</tr></thead><tbody>';

    res.ranking.forEach(function (r) {
      var isTop = r.peringkat === 1;
      html +=
        '<tr class="' + (isTop ? 'row-winner' : '') + '">' +
        '<td class="center mono-num"><strong>' + r.peringkat + '</strong></td>' +
        '<td><span class="code-chip">' + esc(r.kode) + '</span></td>' +
        '<td class="cell-primary">' + esc(r.nama) + '</td>' +
        '<td class="num mono-num">' + fmtFixed(r.q, 4) + '</td>' +
        '<td class="num mono-num"><strong>' + fmtPercent(r.u) + '</strong></td>' +
        '<td>' +
        (isTop
          ? '<span class="badge badge-accent">Rekomendasi Utama</span>'
          : '<span class="badge badge-neutral">Alternatif #' + r.peringkat + '</span>') +
        '</td>' +
        '</tr>';
    });

    html += '</tbody></table></div></div></section>';

    // 9. Analisis Sensitivitas Bobot (±10%)
    if (sens.hasResult) {
      var sensAllStable = sens.stableCount === sens.totalScenarios;
      html +=
        '<section class="card">' +
        '<div class="card-header">' +
        '<div class="card-title-group">' +
        '<h3 class="card-title">Analisis Sensitivitas Bobot (&plusmn;10%)</h3>' +
        '<p class="card-desc">Pengujian kestabilan Peringkat 1 ketika bobot tiap kriteria diubah &plusmn;10% lalu dinormalisasi ulang</p>' +
        '</div>' +
        '<span class="badge ' + (sensAllStable ? 'badge-stabil' : 'badge-warning') + '">' +
        sens.stableCount + '/' + sens.totalScenarios + ' skenario stabil (' + esc(sens.baselineWinner.kode) + ')' +
        '</span>' +
        '</div>' +
        '<div class="card-body flush"><div class="table-wrap">' +
        '<table class="data-table"><thead><tr>' +
        '<th>Skenario</th>' +
        '<th>Kriteria Diuji</th>' +
        '<th class="num">Bobot Baru (w\'<sub>j</sub>)</th>' +
        '<th>Peringkat 1</th>' +
        '<th class="num">Q<sub>max</sub></th>' +
        '<th>Stabilitas</th>' +
        '</tr></thead><tbody>';

      sens.scenarios.forEach(function (s) {
        html +=
          '<tr>' +
          '<td><span class="code-chip">' + esc(s.skenarioLabel) + '</span></td>' +
          '<td class="cell-primary">' + esc(s.kriteriaNama) + '</td>' +
          '<td class="num mono-num">' + fmtFixed(s.bobotBaruNormal, 4) + '</td>' +
          '<td><span class="code-chip">' + esc(s.winnerKode) + '</span> <span class="cell-muted">' + esc(s.winnerNama) + '</span></td>' +
          '<td class="num mono-num">' + fmtFixed(s.qMax, 4) + '</td>' +
          '<td><span class="badge ' + (s.stabil ? 'badge-stabil' : 'badge-warning') + '">' + (s.stabil ? 'Stabil' : 'Berubah') + '</span></td>' +
          '</tr>';
      });

      html += '</tbody></table></div></div></section>';
    }

    mount.innerHTML = html;
  }

  function renderFeasibilityTable(res) {
    var html =
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h3 class="card-title">Penyaringan Kelayakan Alternatif</h3>' +
      '<p class="card-desc">Status kelayakan berdasarkan batas penyaringan aktif (' + res.penyaringan.layak.length + ' Layak, ' + res.penyaringan.gugur.length + ' Gugur)</p>' +
      '</div>' +
      '</div>' +
      '<div class="card-body flush"><div class="table-wrap">' +
      '<table class="data-table"><thead><tr>' +
      '<th>Kode</th>' +
      '<th>Model Laptop</th>' +
      '<th>Status</th>' +
      '<th>Keterangan Evaluasi</th>' +
      '</tr></thead><tbody>';

    res.penyaringan.evaluasi.forEach(function (ev) {
      var isLayak = ev.status === 'Layak';
      html +=
        '<tr class="' + (isLayak ? '' : 'row-gugur') + '">' +
        '<td><span class="code-chip">' + esc(ev.alternatif.kode) + '</span></td>' +
        '<td class="cell-primary">' + esc(ev.alternatif.nama) + '</td>' +
        '<td><span class="badge ' + (isLayak ? 'badge-layak' : 'badge-gugur') + '">' + ev.status + '</span></td>' +
        '<td class="cell-muted">' +
        (isLayak ? 'Memenuhi seluruh kriteria penyaringan' : esc(ev.alasan.join('; '))) +
        '</td>' +
        '</tr>';
    });

    html += '</tbody></table></div></div></section>';
    return html;
  }

  function renderMatrixCard(titleHtml, descHtml, kriteria, rows, cellFormatter, colSums) {
    var html =
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h3 class="card-title">' + titleHtml + '</h3>' +
      '<p class="card-desc">' + descHtml + '</p>' +
      '</div>' +
      '</div>' +
      '<div class="card-body flush"><div class="table-wrap">' +
      '<table class="data-table"><thead><tr>' +
      '<th>Kode</th><th>Alternatif</th>';

    kriteria.forEach(function (k) {
      html +=
        '<th class="num">' +
        esc(k.kode) +
        '<span class="th-sub">' + esc(k.nama) + (k.satuan ? ' (' + esc(k.satuan) + ')' : '') + '</span>' +
        '</th>';
    });

    html += '</tr></thead><tbody>';

    rows.forEach(function (row) {
      html +=
        '<tr>' +
        '<td><span class="code-chip">' + esc(row.kode) + '</span></td>' +
        '<td class="cell-primary">' + esc(row.nama) + '</td>';

      kriteria.forEach(function (k) {
        html += '<td class="num mono-num">' + cellFormatter(row.values[k.id]) + '</td>';
      });

      html += '</tr>';
    });

    if (colSums) {
      html += '<tr class="row-summary"><td colspan="2">Jumlah (&Sigma;x<sub>ij</sub>)</td>';
      kriteria.forEach(function (k) {
        html += '<td class="num mono-num">' + fmtSpec(colSums[k.id]) + '</td>';
      });
      html += '</tr>';
    }

    html += '</tbody></table></div></div></section>';
    return html;
  }

  /* ---------- VIEW 3: KELOLA KRITERIA & BOBOT ---------- */

  function renderKriteriaView() {
    var db = state.db;
    var bobotInfo = window.COPRAS.normalizeWeights(db.kriteria);
    var html = '';

    html +=
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Kelola Kriteria &amp; Bobot</h1>' +
      '<p class="page-subtitle">Ubah bobot, atribut, satuan, atau tambah kriteria baru secara langsung tanpa autentikasi</p>' +
      '</div>' +
      '<div class="page-actions">' +
      '<button type="button" class="btn btn-primary" id="btnAddKriteria">+ Tambah Kriteria</button>' +
      '</div>' +
      '</div>';

    if (state.kriteriaError) {
      html += '<div class="notice notice-error" id="kriteriaErrorBox"><span>' + esc(state.kriteriaError) + '</span></div>';
    } else {
      html += '<div class="notice notice-error" id="kriteriaErrorBox" style="display:none;"><span></span></div>';
    }

    if (state.kriteriaSuccess) {
      html += '<div class="notice notice-success"><span>' + esc(state.kriteriaSuccess) + '</span></div>';
    }

    // Live Weight Summary Strip
    html +=
      '<div class="status-strip">' +
      '<div class="status-metrics">' +
      '<span>Kriteria Aktif: <strong id="statCritCount">' + db.kriteria.length + '</strong></span>' +
      '<span>Total Bobot Awal: <strong class="mono-num" id="statTotalBobot">' + fmtSpec(bobotInfo.totalBobot) + '</strong></span>' +
      '<span>Total Bobot Normal: <strong class="mono-num" id="statTotalNormal">' + fmtFixed(bobotInfo.totalNormal, 3) + '</strong></span>' +
      '</div>' +
      '<span class="cell-muted">Perubahan bobot langsung tersimpan &amp; dinormalisasi otomatis</span>' +
      '</div>';

    function buildRangeEditorRows(subs) {
      var list = Array.isArray(subs) && subs.length === 5 ? subs : window.SPKData.getDefaultSubkriteria();
      var out =
        '<div class="range-editor-grid">' +
        '<div class="range-editor-head">' +
        '<span>Skor</span>' +
        '<span>Rentang / Nilai Spesifikasi</span>' +
        '<span>Keterangan (Opsional)</span>' +
        '</div>';
      for (var s = 1; s <= 5; s++) {
        var item = list.find(function (x) { return Number(x.skor) === s; }) || { skor: s, label: 'Rentang ' + s, keterangan: '' };
        out +=
          '<div class="range-editor-row">' +
          '<span class="code-chip">Skor ' + s + '</span>' +
          '<input type="text" class="input" id="rfLabel_' + s + '" value="' + esc(item.label || '') + '" placeholder="Mis. 8 – 9,9 jt" required />' +
          '<input type="text" class="input" id="rfKet_' + s + '" value="' + esc(item.keterangan || '') + '" placeholder="Mis. Murah / Sedang / Mahal" />' +
          '</div>';
      }
      out += '</div>';
      return out;
    }

    // Dedicated Range Editor Card (mode === 'range')
    if (state.kriteriaFormMode === 'range') {
      var rangeTarget = db.kriteria.find(function (k) { return k.id === state.editingKriteriaId; });
      if (rangeTarget) {
        html +=
          '<section class="card editor-card">' +
          '<div class="card-header">' +
          '<div class="card-title-group">' +
          '<h2 class="card-title">Edit Rentang &amp; Keterangan &mdash; ' + esc(rangeTarget.kode + ' ' + rangeTarget.nama) + '</h2>' +
          '<p class="card-desc">Sesuaikan rentang spesifikasi dan label keterangan untuk skor 1 sampai 5. Perubahan otomatis diterapkan di seluruh dropdown &amp; tabel.</p>' +
          '</div>' +
          '</div>' +
          '<div class="card-body">' +
          '<form id="rangeForm" novalidate>' +
          buildRangeEditorRows(rangeTarget.subkriteria) +
          '<div class="form-actions">' +
          '<button type="button" class="btn" id="btnCancelKriteriaForm">Batal</button>' +
          '<button type="submit" class="btn btn-primary">Simpan Rentang</button>' +
          '</div>' +
          '</form>' +
          '</div>' +
          '</section>';
      }
    }

    // Add / Edit Criterion Form Card
    if (state.kriteriaFormMode === 'add' || state.kriteriaFormMode === 'edit') {
      var isEdit = state.kriteriaFormMode === 'edit';
      var target = isEdit
        ? db.kriteria.find(function (k) { return k.id === state.editingKriteriaId; })
        : null;
      var suggestedCode = window.SPKData.generateNextCode(db.kriteria, 'C');

      html +=
        '<section class="card editor-card">' +
        '<div class="card-header">' +
        '<div class="card-title-group">' +
        '<h2 class="card-title">' + (isEdit ? 'Ubah Kriteria ' + esc(target.kode) : 'Tambah Kriteria Baru') + '</h2>' +
        '<p class="card-desc">' +
        (isEdit
          ? 'Perbarui atribut, satuan, bobot, keterangan syarat, dan rentang sub-kriteria'
          : 'Kriteria baru beserta rentang skor 1–5 akan otomatis ditambahkan ke matriks alternatif dan penyaringan COPRAS') +
        '</p>' +
        '</div>' +
        '</div>' +
        '<div class="card-body">' +
        '<form id="kriteriaForm" novalidate>' +
        '<div class="form-grid-3">' +
        '<div class="form-group">' +
        '<label class="form-label" for="kfKode">Kode Kriteria</label>' +
        '<input type="text" class="input" id="kfKode" value="' + esc(isEdit ? target.kode : suggestedCode) + '" ' + (isEdit ? 'readonly' : '') + ' placeholder="C6" required />' +
        '</div>' +
        '<div class="form-group">' +
        '<label class="form-label" for="kfNama">Nama Kriteria</label>' +
        '<input type="text" class="input" id="kfNama" value="' + esc(isEdit ? target.nama : '') + '" placeholder="Mis. Garansi / Layar" required />' +
        '</div>' +
        '<div class="form-group">' +
        '<label class="form-label" for="kfSatuan">Satuan</label>' +
        '<input type="text" class="input" id="kfSatuan" value="' + esc(isEdit ? target.satuan : '') + '" placeholder="Mis. tahun, inci, skor" />' +
        '</div>' +
        '<div class="form-group">' +
        '<label class="form-label" for="kfAtribut">Atribut</label>' +
        '<select class="select" id="kfAtribut">' +
        '<option value="manfaat"' + (isEdit && target.atribut === 'manfaat' ? ' selected' : '') + '>Manfaat (Semakin besar semakin baik)</option>' +
        '<option value="biaya"' + (isEdit && target.atribut === 'biaya' ? ' selected' : '') + '>Biaya (Semakin kecil semakin baik)</option>' +
        '</select>' +
        '</div>' +
        '<div class="form-group">' +
        '<label class="form-label" for="kfBobot">Bobot Awal (&gt; 0)</label>' +
        '<input type="number" step="any" min="0.01" class="input" id="kfBobot" value="' + esc(isEdit ? target.bobot : '10') + '" required />' +
        '</div>' +
        (!isEdit
          ? '<div class="form-group">' +
            '<label class="form-label" for="kfDefaultVal">Skor Awal Alternatif</label>' +
            '<select class="select" id="kfDefaultVal">' +
            '<option value="1">Skor 1</option>' +
            '<option value="2">Skor 2</option>' +
            '<option value="3" selected>Skor 3 (Sedang)</option>' +
            '<option value="4">Skor 4</option>' +
            '<option value="5">Skor 5</option>' +
            '</select>' +
            '<span class="form-hint">Dapat disesuaikan per laptop di menu Alternatif</span>' +
            '</div>'
          : '<div class="form-group">' +
            '<label class="form-label">Bobot Normal Saat Ini</label>' +
            '<input type="text" class="input" value="' + fmtFixed((Number(target.bobot) / bobotInfo.totalBobot) || 0, 3) + '" readonly />' +
            '</div>') +
        '</div>' +
        '<div class="form-group" style="margin-top:14px;">' +
        '<label class="form-label" for="kfSyarat">Keterangan Syarat</label>' +
        '<input type="text" class="input" id="kfSyarat" value="' + esc(isEdit ? target.syarat_info : '') + '" placeholder="Contoh: Semakin tinggi semakin baik (durasi garansi resmi)" />' +
        '</div>' +
        '<div class="range-editor-section">' +
        '<h3 class="range-editor-title">Rentang Sub-Kriteria &amp; Keterangan (Skor 1&ndash;5)</h3>' +
        '<p class="range-editor-desc">Isi rentang nilai beserta keterangannya (mis. Skor 1: &lt; 6 jt &mdash; Sangat Murah, Skor 3: 8 &ndash; 9,9 jt &mdash; Sedang)</p>' +
        buildRangeEditorRows(isEdit ? target.subkriteria : window.SPKData.getDefaultSubkriteria()) +
        '</div>' +
        '<div class="form-actions">' +
        '<button type="button" class="btn" id="btnCancelKriteriaForm">Batal</button>' +
        '<button type="submit" class="btn btn-primary">' + (isEdit ? 'Simpan Perubahan' : 'Simpan Kriteria') + '</button>' +
        '</div>' +
        '</form>' +
        '</div>' +
        '</section>';
    }

    // Criteria Table with Inline Weight Editing
    html +=
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h2 class="card-title">Daftar Kriteria Aktif</h2>' +
      '<p class="card-desc">Edit bobot langsung pada kolom Bobot Awal atau klik Ubah untuk mengubah detail kriteria</p>' +
      '</div>' +
      '</div>' +
      '<div class="card-body flush"><div class="table-wrap">' +
      '<table class="data-table"><thead><tr>' +
      '<th>Kode</th>' +
      '<th>Nama Kriteria</th>' +
      '<th>Satuan</th>' +
      '<th>Atribut</th>' +
      '<th class="num">Bobot Awal</th>' +
      '<th class="num">Bobot Normal</th>' +
      '<th>Keterangan Syarat</th>' +
      '<th class="num">Aksi</th>' +
      '</tr></thead><tbody>';

    bobotInfo.items.forEach(function (w, idx) {
      var k = db.kriteria[idx];
      var badgeCls = k.atribut === 'manfaat' ? 'badge-benefit' : 'badge-cost';
      var attrLabel = k.atribut === 'manfaat' ? 'Manfaat' : 'Biaya';
      var isDeleting = state.deletingKriteriaId === k.id;

      html +=
        '<tr>' +
        '<td><span class="code-chip">' + esc(k.kode) + '</span></td>' +
        '<td class="cell-primary">' + esc(k.nama) + '</td>' +
        '<td class="cell-muted">' + esc(k.satuan || '—') + '</td>' +
        '<td><span class="badge ' + badgeCls + '">' + attrLabel + '</span></td>' +
        '<td class="num">' +
        '<input type="number" step="any" min="0.01" class="input input-inline" data-inline-weight="' + esc(k.id) + '" value="' + esc(k.bobot) + '" aria-label="Bobot ' + esc(k.nama) + '" />' +
        '</td>' +
        '<td class="num mono-num" data-norm-cell="' + esc(k.id) + '">' + fmtFixed(w.bobotNormal, 3) + '</td>' +
        '<td class="cell-muted">' + esc(k.syarat_info || '—') + '</td>' +
        '<td class="num"><div class="row-actions">';

      if (isDeleting) {
        html +=
          '<button type="button" class="btn btn-xs btn-danger-soft" data-confirm-del-k="' + esc(k.id) + '">Hapus</button>' +
          '<button type="button" class="btn btn-xs" data-cancel-del-k="1">Batal</button>';
      } else {
        html +=
          '<button type="button" class="btn btn-xs" data-range-k="' + esc(k.id) + '">Edit Rentang</button>' +
          '<button type="button" class="btn btn-xs" data-edit-k="' + esc(k.id) + '">Ubah</button>' +
          '<button type="button" class="btn btn-xs btn-ghost" data-ask-del-k="' + esc(k.id) + '">Hapus</button>';
      }

      html += '</div></td></tr>';
    });

    html +=
      '<tr class="row-summary">' +
      '<td colspan="4">Total</td>' +
      '<td class="num mono-num" id="tblTotalBobot">' + fmtSpec(bobotInfo.totalBobot) + '</td>' +
      '<td class="num mono-num" id="tblTotalNormal">' + fmtFixed(bobotInfo.totalNormal, 3) + '</td>' +
      '<td colspan="2"></td>' +
      '</tr></tbody></table></div></div></section>';

    return html;
  }

  function bindKriteriaEvents() {
    var addBtn = document.getElementById('btnAddKriteria');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        state.kriteriaFormMode = 'add';
        state.editingKriteriaId = null;
        state.kriteriaError = '';
        state.kriteriaSuccess = '';
        render();
      });
    }

    var cancelBtn = document.getElementById('btnCancelKriteriaForm');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        state.kriteriaFormMode = null;
        state.editingKriteriaId = null;
        state.kriteriaError = '';
        render();
      });
    }

    var form = document.getElementById('kriteriaForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        handleKriteriaSubmit();
      });
    }

    var rangeForm = document.getElementById('rangeForm');
    if (rangeForm) {
      rangeForm.addEventListener('submit', function (e) {
        e.preventDefault();
        handleRangeOnlySubmit();
      });
    }

    // Inline weight editing (live without re-rendering DOM so focus stays put)
    document.querySelectorAll('input[data-inline-weight]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var kId = inp.getAttribute('data-inline-weight');
        var raw = inp.value.trim();
        var num = Number(raw);
        var errBox = document.getElementById('kriteriaErrorBox');

        if (raw === '' || !Number.isFinite(num) || num <= 0) {
          inp.classList.add('input-invalid');
          if (errBox) {
            errBox.style.display = 'flex';
            errBox.querySelector('span').textContent = 'Bobot kriteria harus berupa angka lebih besar dari 0.';
          }
          return;
        }

        inp.classList.remove('input-invalid');
        if (errBox) {
          errBox.style.display = 'none';
        }

        var target = state.db.kriteria.find(function (k) { return k.id === kId; });
        if (target) {
          target.bobot = num;
          window.SPKData.saveData(state.db);
          refreshInlineNormalizedWeights();
        }
      });
    });

    document.querySelectorAll('button[data-range-k]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.kriteriaFormMode = 'range';
        state.editingKriteriaId = btn.getAttribute('data-range-k');
        state.deletingKriteriaId = null;
        state.kriteriaError = '';
        state.kriteriaSuccess = '';
        render();
      });
    });

    document.querySelectorAll('button[data-edit-k]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.kriteriaFormMode = 'edit';
        state.editingKriteriaId = btn.getAttribute('data-edit-k');
        state.deletingKriteriaId = null;
        state.kriteriaError = '';
        state.kriteriaSuccess = '';
        render();
      });
    });

    document.querySelectorAll('button[data-ask-del-k]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (state.db.kriteria.length <= 1) {
          state.kriteriaError = 'Minimal harus terdapat 1 kriteria penilaian.';
          state.kriteriaSuccess = '';
          render();
          return;
        }
        state.deletingKriteriaId = btn.getAttribute('data-ask-del-k');
        state.kriteriaError = '';
        render();
      });
    });

    document.querySelectorAll('button[data-cancel-del-k]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.deletingKriteriaId = null;
        render();
      });
    });

    document.querySelectorAll('button[data-confirm-del-k]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var delId = btn.getAttribute('data-confirm-del-k');
        if (state.db.kriteria.length <= 1) {
          state.kriteriaError = 'Minimal harus terdapat 1 kriteria penilaian.';
          render();
          return;
        }
        state.db.kriteria = state.db.kriteria.filter(function (k) { return k.id !== delId; });
        state.db.alternatif.forEach(function (alt) {
          if (alt.nilai && Object.prototype.hasOwnProperty.call(alt.nilai, delId)) {
            delete alt.nilai[delId];
          }
        });
        delete state.filters[delId];
        window.SPKData.saveData(state.db);
        state.deletingKriteriaId = null;
        state.kriteriaSuccess = 'Kriteria ' + delId + ' berhasil dihapus dan bobot telah dinormalisasi ulang.';
        render();
      });
    });
  }

  function refreshInlineNormalizedWeights() {
    var bobotInfo = window.COPRAS.normalizeWeights(state.db.kriteria);
    bobotInfo.items.forEach(function (w) {
      var cell = document.querySelector('[data-norm-cell="' + w.id + '"]');
      if (cell) cell.textContent = fmtFixed(w.bobotNormal, 3);
    });
    var statTotal = document.getElementById('statTotalBobot');
    var statNorm = document.getElementById('statTotalNormal');
    var tblTotal = document.getElementById('tblTotalBobot');
    var tblNorm = document.getElementById('tblTotalNormal');
    if (statTotal) statTotal.textContent = fmtSpec(bobotInfo.totalBobot);
    if (statNorm) statNorm.textContent = fmtFixed(bobotInfo.totalNormal, 3);
    if (tblTotal) tblTotal.textContent = fmtSpec(bobotInfo.totalBobot);
    if (tblNorm) tblNorm.textContent = fmtFixed(bobotInfo.totalNormal, 3);
  }

  function readRangeEditorValues() {
    var result = [];
    for (var s = 1; s <= 5; s++) {
      var lblEl = document.getElementById('rfLabel_' + s);
      var ketEl = document.getElementById('rfKet_' + s);
      var lbl = lblEl ? lblEl.value.trim() : '';
      var ket = ketEl ? ketEl.value.trim() : '';
      if (!lbl) {
        return { error: 'Rentang untuk Skor ' + s + ' wajib diisi.' };
      }
      result.push({ skor: s, label: lbl, keterangan: ket });
    }
    return { items: result };
  }

  function handleRangeOnlySubmit() {
    var parsed = readRangeEditorValues();
    if (parsed.error) {
      state.kriteriaError = parsed.error;
      var errBox = document.getElementById('kriteriaErrorBox');
      if (errBox) {
        errBox.style.display = 'flex';
        var sp = errBox.querySelector('span');
        if (sp) sp.textContent = parsed.error;
      } else {
        render();
      }
      return;
    }

    var target = state.db.kriteria.find(function (k) { return k.id === state.editingKriteriaId; });
    if (target) {
      target.subkriteria = parsed.items;
      window.SPKData.saveData(state.db);
      state.kriteriaSuccess = 'Rentang & keterangan sub-kriteria ' + target.kode + ' (' + target.nama + ') berhasil diperbarui.';
    }
    state.kriteriaFormMode = null;
    state.editingKriteriaId = null;
    state.kriteriaError = '';
    render();
  }

  function handleKriteriaSubmit() {
    var kode = (document.getElementById('kfKode').value || '').trim().toUpperCase();
    var nama = (document.getElementById('kfNama').value || '').trim();
    var satuan = (document.getElementById('kfSatuan').value || '').trim();
    var atribut = document.getElementById('kfAtribut').value === 'biaya' ? 'biaya' : 'manfaat';
    var bobotRaw = (document.getElementById('kfBobot').value || '').trim();
    var bobot = Number(bobotRaw);
    var syarat = (document.getElementById('kfSyarat').value || '').trim();

    function showKriteriaInlineError(msg) {
      state.kriteriaError = msg;
      var errBox = document.getElementById('kriteriaErrorBox');
      if (errBox) {
        errBox.style.display = 'flex';
        var sp = errBox.querySelector('span');
        if (sp) sp.textContent = msg;
        else errBox.textContent = msg;
      } else {
        render();
      }
    }

    if (!kode) {
      showKriteriaInlineError('Kode kriteria wajib diisi.');
      return;
    }
    if (!nama) {
      showKriteriaInlineError('Nama kriteria wajib diisi.');
      return;
    }
    if (bobotRaw === '' || !Number.isFinite(bobot) || bobot <= 0) {
      showKriteriaInlineError('Bobot awal harus berupa angka positif (> 0).');
      return;
    }

    var rangeParsed = readRangeEditorValues();
    if (rangeParsed.error) {
      showKriteriaInlineError(rangeParsed.error);
      return;
    }

    if (state.kriteriaFormMode === 'add') {
      var exists = state.db.kriteria.some(function (k) {
        return k.id.toUpperCase() === kode || k.kode.toUpperCase() === kode;
      });
      if (exists) {
        showKriteriaInlineError('Kode kriteria "' + kode + '" sudah digunakan.');
        return;
      }

      var defValRaw = (document.getElementById('kfDefaultVal').value || '').trim();
      var defVal = Number(defValRaw);
      if (defValRaw === '' || !Number.isFinite(defVal) || defVal < 1 || defVal > 5) {
        showKriteriaInlineError('Skor awal alternatif harus antara 1 sampai 5.');
        return;
      }

      state.db.kriteria.push({
        id: kode,
        kode: kode,
        nama: nama,
        satuan: satuan,
        atribut: atribut,
        bobot: bobot,
        syarat_info: syarat || (atribut === 'biaya' ? 'Semakin rendah semakin baik' : 'Semakin besar semakin baik'),
        subkriteria: rangeParsed.items
      });

      state.db.alternatif.forEach(function (alt) {
        if (!alt.nilai) alt.nilai = {};
        alt.nilai[kode] = defVal;
      });

      window.SPKData.saveData(state.db);
      state.kriteriaFormMode = null;
      state.kriteriaError = '';
      state.kriteriaSuccess =
        'Kriteria ' + kode + ' (' + nama + ') beserta rentang skor 1–5 berhasil ditambahkan.';
      render();
    } else {
      var target = state.db.kriteria.find(function (k) { return k.id === state.editingKriteriaId; });
      if (target) {
        target.nama = nama;
        target.satuan = satuan;
        target.atribut = atribut;
        target.bobot = bobot;
        target.syarat_info = syarat;
        target.subkriteria = rangeParsed.items;
        window.SPKData.saveData(state.db);
      }
      state.kriteriaFormMode = null;
      state.editingKriteriaId = null;
      state.kriteriaError = '';
      state.kriteriaSuccess = 'Perubahan kriteria dan rentang ' + kode + ' berhasil disimpan.';
      render();
    }
  }

  /* ---------- VIEW 4: KELOLA ALTERNATIF & NILAI ---------- */

  function renderAlternatifView() {
    var db = state.db;
    var html = '';

    html +=
      '<div class="page-header">' +
      '<div>' +
      '<h1 class="page-title">Kelola Alternatif &amp; Nilai</h1>' +
      '<p class="page-subtitle">Tambah kandidat laptop atau perbarui matriks nilai spesifikasi untuk seluruh kriteria aktif</p>' +
      '</div>' +
      '<div class="page-actions">' +
      '<button type="button" class="btn btn-primary" id="btnAddAlternatif">+ Tambah Alternatif</button>' +
      '</div>' +
      '</div>';

    if (state.alternatifError) {
      html += '<div class="notice notice-error" id="alternatifErrorBox"><span>' + esc(state.alternatifError) + '</span></div>';
    } else {
      html += '<div class="notice notice-error" id="alternatifErrorBox" style="display:none;"><span></span></div>';
    }

    if (state.alternatifSuccess) {
      html += '<div class="notice notice-success"><span>' + esc(state.alternatifSuccess) + '</span></div>';
    }

    // Add / Edit Alternative Form Card
    if (state.alternatifFormMode) {
      var isEdit = state.alternatifFormMode === 'edit';
      var target = isEdit
        ? db.alternatif.find(function (a) { return a.id === state.editingAlternatifId; })
        : null;
      var suggestedCode = window.SPKData.generateNextCode(db.alternatif, 'A');

      html +=
        '<section class="card editor-card">' +
        '<div class="card-header">' +
        '<div class="card-title-group">' +
        '<h2 class="card-title">' + (isEdit ? 'Ubah Alternatif ' + esc(target.kode) : 'Tambah Alternatif Laptop') + '</h2>' +
        '<p class="card-desc">Seluruh nilai kriteria harus bernilai angka positif (&gt; 0)</p>' +
        '</div>' +
        '</div>' +
        '<div class="card-body">' +
        '<form id="alternatifForm" novalidate>' +
        '<div class="form-grid">' +
        '<div class="form-group">' +
        '<label class="form-label" for="afKode">Kode Alternatif</label>' +
        '<input type="text" class="input" id="afKode" value="' + esc(isEdit ? target.kode : suggestedCode) + '" ' + (isEdit ? 'readonly' : '') + ' placeholder="A5" required />' +
        '</div>' +
        '<div class="form-group">' +
        '<label class="form-label" for="afNama">Nama / Model Laptop</label>' +
        '<input type="text" class="input" id="afNama" value="' + esc(isEdit ? target.nama : '') + '" placeholder="Mis. Dell Inspiron 14 (5430)" required />' +
        '</div>' +
        '</div>' +
        '<div class="form-grid-3" style="margin-top:14px;">';

      db.kriteria.forEach(function (k) {
        var curVal = isEdit && target.nilai && target.nilai[k.id] !== undefined ? String(target.nilai[k.id]) : '3';
        var subs = Array.isArray(k.subkriteria) && k.subkriteria.length ? k.subkriteria : window.SPKData.getDefaultSubkriteria();
        html +=
          '<div class="form-group">' +
          '<label class="form-label" for="afVal_' + esc(k.id) + '">' +
          esc(k.kode) + ' &middot; ' + esc(k.nama) +
          '</label>' +
          '<select class="select" id="afVal_' + esc(k.id) + '" data-af-crit="' + esc(k.id) + '">';
        subs.forEach(function (s) {
          var sel = curVal === String(s.skor) ? ' selected' : '';
          var ketPart = s.keterangan ? ' · ' + s.keterangan : '';
          html += '<option value="' + esc(s.skor) + '"' + sel + '>' + esc(s.label + ketPart) + ' (Skor ' + esc(s.skor) + ')</option>';
        });
        html += '</select></div>';
      });

      html +=
        '</div>' +
        '<div class="form-actions">' +
        '<button type="button" class="btn" id="btnCancelAlternatifForm">Batal</button>' +
        '<button type="submit" class="btn btn-primary">' + (isEdit ? 'Simpan Perubahan' : 'Simpan Alternatif') + '</button>' +
        '</div>' +
        '</form>' +
        '</div>' +
        '</section>';
    }

    // Inline Specification Matrix Table
    html +=
      '<section class="card">' +
      '<div class="card-header">' +
      '<div class="card-title-group">' +
      '<h2 class="card-title">Matriks Spesifikasi Alternatif</h2>' +
      '<p class="card-desc">Pilih rentang spesifikasi langsung pada dropdown; skor 1–5 otomatis tersimpan</p>' +
      '</div>' +
      '<span class="badge badge-neutral">' + db.alternatif.length + ' kandidat</span>' +
      '</div>' +
      '<div class="card-body flush"><div class="table-wrap">' +
      '<table class="data-table"><thead><tr>' +
      '<th>Kode</th>' +
      '<th>Model Laptop</th>';

    db.kriteria.forEach(function (k) {
      html +=
        '<th class="num">' +
        esc(k.kode) + ' ' + esc(k.nama) +
        (k.satuan ? '<span class="th-sub">' + esc(k.satuan) + '</span>' : '') +
        '</th>';
    });

    html += '<th class="num">Aksi</th></tr></thead><tbody>';

    db.alternatif.forEach(function (alt) {
      var isDeleting = state.deletingAlternatifId === alt.id;
      html +=
        '<tr>' +
        '<td><span class="code-chip">' + esc(alt.kode) + '</span></td>' +
        '<td class="cell-primary">' + esc(alt.nama) + '</td>';

      db.kriteria.forEach(function (k) {
        var val = alt.nilai && alt.nilai[k.id] !== undefined ? String(alt.nilai[k.id]) : '1';
        var subs = Array.isArray(k.subkriteria) && k.subkriteria.length ? k.subkriteria : window.SPKData.getDefaultSubkriteria();
        html +=
          '<td class="num">' +
          '<select class="select input-inline" style="min-width:130px;text-align:left;" data-inline-alt="' + esc(alt.id) + '" data-inline-crit="' + esc(k.id) + '" aria-label="' + esc(alt.kode + ' ' + k.nama) + '">';
        subs.forEach(function (s) {
          var sel = val === String(s.skor) ? ' selected' : '';
          html += '<option value="' + esc(s.skor) + '"' + sel + '>' + esc(s.label) + ' (' + esc(s.skor) + ')</option>';
        });
        html += '</select></td>';
      });

      html += '<td class="num"><div class="row-actions">';
      if (isDeleting) {
        html +=
          '<button type="button" class="btn btn-xs btn-danger-soft" data-confirm-del-a="' + esc(alt.id) + '">Hapus</button>' +
          '<button type="button" class="btn btn-xs" data-cancel-del-a="1">Batal</button>';
      } else {
        html +=
          '<button type="button" class="btn btn-xs" data-edit-a="' + esc(alt.id) + '">Ubah</button>' +
          '<button type="button" class="btn btn-xs btn-ghost" data-ask-del-a="' + esc(alt.id) + '">Hapus</button>';
      }
      html += '</div></td></tr>';
    });

    html += '</tbody></table></div></div></section>';

    return html;
  }

  function bindAlternatifEvents() {
    var addBtn = document.getElementById('btnAddAlternatif');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        state.alternatifFormMode = 'add';
        state.editingAlternatifId = null;
        state.alternatifError = '';
        state.alternatifSuccess = '';
        render();
      });
    }

    var cancelBtn = document.getElementById('btnCancelAlternatifForm');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', function () {
        state.alternatifFormMode = null;
        state.editingAlternatifId = null;
        state.alternatifError = '';
        render();
      });
    }

    var form = document.getElementById('alternatifForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        handleAlternatifSubmit();
      });
    }

    // Inline matrix range dropdown editing
    document.querySelectorAll('select[data-inline-alt]').forEach(function (sel) {
      sel.addEventListener('change', function () {
        var altId = sel.getAttribute('data-inline-alt');
        var critId = sel.getAttribute('data-inline-crit');
        var num = Number(sel.value);
        if (!Number.isFinite(num) || num <= 0) return;

        var alt = state.db.alternatif.find(function (a) { return a.id === altId; });
        if (alt) {
          if (!alt.nilai) alt.nilai = {};
          alt.nilai[critId] = num;
          window.SPKData.saveData(state.db);
        }
      });
    });

    document.querySelectorAll('button[data-edit-a]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.alternatifFormMode = 'edit';
        state.editingAlternatifId = btn.getAttribute('data-edit-a');
        state.deletingAlternatifId = null;
        state.alternatifError = '';
        state.alternatifSuccess = '';
        render();
      });
    });

    document.querySelectorAll('button[data-ask-del-a]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (state.db.alternatif.length <= 1) {
          state.alternatifError = 'Minimal harus terdapat 1 alternatif laptop.';
          state.alternatifSuccess = '';
          render();
          return;
        }
        state.deletingAlternatifId = btn.getAttribute('data-ask-del-a');
        state.alternatifError = '';
        render();
      });
    });

    document.querySelectorAll('button[data-cancel-del-a]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.deletingAlternatifId = null;
        render();
      });
    });

    document.querySelectorAll('button[data-confirm-del-a]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var delId = btn.getAttribute('data-confirm-del-a');
        if (state.db.alternatif.length <= 1) {
          state.alternatifError = 'Minimal harus terdapat 1 alternatif laptop.';
          render();
          return;
        }
        state.db.alternatif = state.db.alternatif.filter(function (a) { return a.id !== delId; });
        window.SPKData.saveData(state.db);
        state.deletingAlternatifId = null;
        state.alternatifSuccess = 'Alternatif ' + delId + ' berhasil dihapus.';
        render();
      });
    });
  }

  function handleAlternatifSubmit() {
    var kode = (document.getElementById('afKode').value || '').trim().toUpperCase();
    var nama = (document.getElementById('afNama').value || '').trim();

    function showAlternatifInlineError(msg) {
      state.alternatifError = msg;
      var errBox = document.getElementById('alternatifErrorBox');
      if (errBox) {
        errBox.style.display = 'flex';
        var sp = errBox.querySelector('span');
        if (sp) sp.textContent = msg;
        else errBox.textContent = msg;
      } else {
        render();
      }
    }

    if (!kode) {
      showAlternatifInlineError('Kode alternatif wajib diisi.');
      return;
    }
    if (!nama) {
      showAlternatifInlineError('Nama / model laptop wajib diisi.');
      return;
    }

    var nilai = {};
    for (var i = 0; i < state.db.kriteria.length; i++) {
      var k = state.db.kriteria[i];
      var inp = document.getElementById('afVal_' + k.id);
      var raw = inp ? inp.value.trim() : '';
      var num = Number(raw);
      if (raw === '' || !Number.isFinite(num) || num <= 0) {
        showAlternatifInlineError('Nilai ' + k.kode + ' (' + k.nama + ') harus berupa angka positif (> 0).');
        return;
      }
      nilai[k.id] = num;
    }

    if (state.alternatifFormMode === 'add') {
      var exists = state.db.alternatif.some(function (a) {
        return a.id.toUpperCase() === kode || a.kode.toUpperCase() === kode;
      });
      if (exists) {
        showAlternatifInlineError('Kode alternatif "' + kode + '" sudah digunakan.');
        return;
      }

      state.db.alternatif.push({
        id: kode,
        kode: kode,
        nama: nama,
        nilai: nilai
      });
      window.SPKData.saveData(state.db);
      state.alternatifFormMode = null;
      state.alternatifError = '';
      state.alternatifSuccess = 'Alternatif ' + kode + ' (' + nama + ') berhasil ditambahkan.';
      render();
    } else {
      var target = state.db.alternatif.find(function (a) { return a.id === state.editingAlternatifId; });
      if (target) {
        target.nama = nama;
        target.nilai = nilai;
        window.SPKData.saveData(state.db);
      }
      state.alternatifFormMode = null;
      state.editingAlternatifId = null;
      state.alternatifError = '';
      state.alternatifSuccess = 'Perubahan alternatif ' + kode + ' berhasil disimpan.';
      render();
    }
  }

  /* ---------- Main Render Orchestrator ---------- */

  function render() {
    var root = document.getElementById('appRoot');
    if (!root) return;

    if (state.activeView === 'ringkasan') {
      root.innerHTML = renderRingkasan();
      bindCommonNavButtons(root);
      var dismissBtn = document.getElementById('dismissGlobalNotice');
      if (dismissBtn) {
        dismissBtn.addEventListener('click', function () {
          state.globalNotice = '';
          render();
        });
      }
    } else if (state.activeView === 'perhitungan') {
      root.innerHTML = renderPerhitunganShell();
      renderFilterBar();
      renderCoprasResults();
      var printBtn = document.getElementById('btnPrintReport');
      if (printBtn) {
        printBtn.addEventListener('click', function () {
          window.print();
        });
      }
    } else if (state.activeView === 'kriteria') {
      root.innerHTML = renderKriteriaView();
      bindKriteriaEvents();
    } else if (state.activeView === 'alternatif') {
      root.innerHTML = renderAlternatifView();
      bindAlternatifEvents();
    }
  }

  function bindCommonNavButtons(scope) {
    scope.querySelectorAll('[data-go-view]').forEach(function (el) {
      el.addEventListener('click', function () {
        setView(el.getAttribute('data-go-view'), true);
      });
    });
  }

  /* ---------- Initialization ---------- */

  function init() {
    document.querySelectorAll('#sidebarNav .nav-item[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setView(btn.getAttribute('data-view'), true);
      });
    });

    var mobileBtn = document.getElementById('mobileMenuBtn');
    var sidebar = document.getElementById('sidebar');
    var backdrop = document.getElementById('sidebarBackdrop');

    if (mobileBtn && sidebar && backdrop) {
      mobileBtn.addEventListener('click', function () {
        sidebar.classList.toggle('is-open');
        backdrop.classList.toggle('is-open');
      });
      backdrop.addEventListener('click', closeMobileSidebar);
    }

    window.addEventListener('hashchange', function () {
      var hashView = getViewFromHash();
      if (hashView !== state.activeView) {
        setView(hashView, false);
      }
    });

    renderResetControl();
    var initialView = getViewFromHash();
    setView(initialView, false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
