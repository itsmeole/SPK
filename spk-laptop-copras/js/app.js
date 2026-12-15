/**
 * Controller Aplikasi Web Native (Vanilla JS)
 * SPK Pemilihan Metode Pemadaman Kebakaran Hutan dan Lahan (Metode COPRAS)
 * Alur Publik-Utama: langsung membuka Perhitungan COPRAS; otentikasi pengelola melalui /login.
 */

(() => {
  const SESSION_KEY = 'spk_smart_session_user_id';

  const PAGE_META = {
    perhitungan: {
      crumb: 'Utama / Perhitungan COPRAS',
      title: 'Perhitungan Metode COPRAS',
      subtitle: 'Tentukan anggaran dan kebutuhan spesifikasi untuk memilih laptop mahasiswa terbaik'
    },
    dashboard: {
      crumb: 'Utama / Ringkasan',
      title: 'Ringkasan Sistem',
      subtitle: 'Ikhtisar kriteria, alternatif laptop, dan simulasi peringkat'
    },
    kriteria: {
      crumb: 'Data Master / Kriteria',
      title: 'Data Kriteria',
      subtitle: 'Kriteria manfaat dan biaya penilaian laptop mahasiswa'
    },
    alternatif: {
      crumb: 'Data Master / Alternatif',
      title: 'Data Alternatif Laptop',
      subtitle: 'Daftar kandidat laptop mahasiswa yang dievaluasi'
    },
    aturan: {
      crumb: 'Data Master / Aturan Saring',
      title: 'Aturan Penyaringan',
      subtitle: 'Syarat kesesuaian anggaran dan spesifikasi per laptop'
    },
    penilaian: {
      crumb: 'Pengelola / Bobot & Nilai',
      title: 'Bobot & Penilaian Pakar',
      subtitle: 'Bobot kriteria (10–100) dan nilai alternatif (1–5)'
    },
    pengguna: {
      crumb: 'Pengelola / Pengguna',
      title: 'Manajemen Pengguna',
      subtitle: 'Akun Administrator, Pakar, dan Petugas'
    }
  };

  let db = DB.load();
  let currentUser = null; // null = akses publik (tanpa login)
  let currentPage = 'dashboard';
  let currentCondition = { ...DEFAULT_SCENARIO };

  /* ---------- Helpers ---------- */
  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(num, digits = 2) {
    if (num === null || num === undefined || Number.isNaN(Number(num))) return '-';
    return Number(num).toFixed(digits).replace('.', ',');
  }

  function roleLabel(role) {
    if (role === 'admin') return 'Administrator';
    if (role === 'pakar') return 'Pakar Penilai';
    return 'Petugas Lapangan';
  }

  function showToast(message, type = 'success') {
    const container = $('toast-container');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  function persist() {
    DB.save(db);
  }

  /* ---------- Session & Role Access Control ---------- */
  function initSession() {
    // Dukungan rute hash #/login jika dibuka lewat file://
    if (window.location.hash === '#/login') {
      window.location.href = 'login/index.html';
      return;
    }

    const savedId = sessionStorage.getItem(SESSION_KEY);
    if (savedId) {
      const restored = db.pengguna.find(u => String(u.id_pengguna) === String(savedId));
      if (restored) {
        currentUser = restored;
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    }

    $('btn-logout').addEventListener('click', () => {
      sessionStorage.removeItem(SESSION_KEY);
      currentUser = null;
      applySessionUI();
      if (currentPage === 'pengguna' || currentPage === 'penilaian') {
        navigateTo('perhitungan');
      } else {
        renderCurrentPage();
      }
      showToast('Sesi pengelola telah diakhiri.', 'success');
    });

    $('btn-reset-data').addEventListener('click', () => {
      if (currentUser?.peran !== 'admin') return;
      if (!confirm('Kembalikan seluruh data kriteria, alternatif, bobot, penilaian, aturan, dan akun ke konfigurasi bawaan?')) {
        return;
      }
      db = DB.reset();
      const refreshedUser = db.pengguna.find(u => u.id_pengguna === currentUser.id_pengguna) || db.pengguna[0];
      currentUser = refreshedUser;
      currentCondition = { ...DEFAULT_SCENARIO };
      applySessionUI();
      renderCurrentPage();
      showToast('Data dikembalikan ke konfigurasi bawaan.', 'success');
    });

    applySessionUI();
  }

  function applySessionUI() {
    const isLoggedIn = Boolean(currentUser);
    const isAdmin = currentUser?.peran === 'admin';
    const isStaff = currentUser?.peran === 'admin' || currentUser?.peran === 'pakar';

    $('public-session-info').classList.toggle('hidden', isLoggedIn);
    $('auth-session-box').classList.toggle('hidden', !isLoggedIn);

    if (isLoggedIn) {
      $('sidebar-user-name').textContent = currentUser.nama;
      $('topbar-role-badge').textContent = `${roleLabel(currentUser.peran)} (${currentUser.username})`;
    }

    document.querySelectorAll('.admin-only').forEach(el => {
      el.classList.toggle('hidden', !isAdmin);
    });

    document.querySelectorAll('.auth-staff-only').forEach(el => {
      el.classList.toggle('hidden', !isStaff);
    });

    document.querySelectorAll('.pakar-edit-only').forEach(el => {
      el.classList.toggle('hidden', !isStaff);
    });
  }

  /* ---------- Navigation ---------- */
  function initNavigation() {
    const sidebar = $('app-sidebar');
    const backdrop = $('sidebar-backdrop');
    const toggleBtn = $('btn-toggle-nav');

    function closeDrawer() {
      if (sidebar) sidebar.classList.remove('open');
      if (backdrop) backdrop.classList.add('hidden');
      if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
    }

    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener('click', () => {
        const isOpen = sidebar.classList.toggle('open');
        if (backdrop) backdrop.classList.toggle('hidden', !isOpen);
        toggleBtn.setAttribute('aria-expanded', String(isOpen));
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', closeDrawer);
    }

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.addEventListener('click', () => {
        navigateTo(btn.dataset.page);
        closeDrawer();
      });
    });

    document.querySelectorAll('[data-goto]').forEach(btn => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.goto));
    });
  }

  function navigateTo(page) {
    if (page === 'pengguna' && currentUser?.peran !== 'admin') {
      showToast('Halaman ini memerlukan otentikasi Administrator melalui /login.', 'error');
      return;
    }

    if (page === 'penilaian' && currentUser?.peran !== 'admin' && currentUser?.peran !== 'pakar') {
      showToast('Halaman ini memerlukan otentikasi Pakar atau Administrator melalui /login.', 'error');
      return;
    }

    currentPage = page;
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.page === page);
    });
    document.querySelectorAll('.page-section').forEach(sec => {
      sec.classList.toggle('active', sec.id === `page-${page}`);
    });

    const meta = PAGE_META[page] || { crumb: 'Beranda', title: page, subtitle: '' };
    $('page-breadcrumb').textContent = meta.crumb;
    $('page-title').textContent = meta.title;
    $('page-subtitle').textContent = meta.subtitle;

    renderCurrentPage();
  }

  function renderCurrentPage() {
    switch (currentPage) {
      case 'perhitungan':
        renderPerhitunganPage();
        break;
      case 'dashboard':
        renderDashboard();
        break;
      case 'kriteria':
        renderKriteriaPage();
        break;
      case 'alternatif':
        renderAlternatifPage();
        break;
      case 'aturan':
        renderAturanPage();
        break;
      case 'penilaian':
        renderPenilaianPage();
        break;
      case 'pengguna':
        renderPenggunaPage();
        break;
    }
  }

  /* ---------- PAGE: PERHITUNGAN SMART ---------- */
  function initPerhitunganEvents() {
    $('btn-preset-proposal').addEventListener('click', () => {
      currentCondition = { ...DEFAULT_SCENARIO };
      renderConditionInputs();
      runSmartCalculation();
    });

    $('btn-preset-all-ok').addEventListener('click', () => {
      currentCondition = {
        anggaran: '7',
        ram_min: '8',
        ssd_min: '256',
        berat_max: '1.6'
      };
      renderConditionInputs();
      runSmartCalculation();
    });

    $('btn-preset-none').addEventListener('click', () => {
      currentCondition = {
        anggaran: '10',
        ram_min: '16',
        ssd_min: '512',
        berat_max: '2.0'
      };
      renderConditionInputs();
      runSmartCalculation();
    });

    $('condition-inputs').addEventListener('change', () => {
      readConditionInputs();
      runSmartCalculation();
    });

    $('condition-form').addEventListener('submit', e => {
      e.preventDefault();
      readConditionInputs();
      runSmartCalculation();
    });

    $('btn-print-report').addEventListener('click', () => {
      const now = new Date();
      const userText = currentUser
        ? `${currentUser.nama} (${roleLabel(currentUser.peran)})`
        : 'Pengguna Publik';
      $('print-timestamp').textContent = `Tanggal Cetak: ${now.toLocaleString('id-ID')} | Pencetak: ${userText}`;
      window.print();
    });
  }

  function renderPerhitunganPage() {
    renderConditionInputs();
    const pakarList = db.pengguna.filter(u => u.peran === 'pakar');
    $('expert-summary-text').innerHTML = `<span class="helper-note">Basis perhitungan: agregasi rata-rata dari <strong>${pakarList.length} pakar penilai</strong>.</span>`;
    runSmartCalculation();
  }

  function renderConditionInputs() {
    const container = $('condition-inputs');
    container.innerHTML = CONDITION_DEFINITIONS.map(def => `
      <div class="form-group">
        <label for="cond-${def.key}">${escapeHtml(def.label)}</label>
        <select id="cond-${def.key}" name="${def.key}">
          ${def.options.map(opt => `
            <option value="${opt.value}" ${currentCondition[def.key] === opt.value ? 'selected' : ''}>
              ${escapeHtml(opt.label)}
            </option>
          `).join('')}
        </select>
      </div>
    `).join('');
  }

  function readConditionInputs() {
    const next = {};
    for (const def of CONDITION_DEFINITIONS) {
      const el = $(`cond-${def.key}`);
      next[def.key] = el ? el.value : DEFAULT_SCENARIO[def.key];
    }
    currentCondition = next;
  }

  function runSmartCalculation() {
    const evalResult = COPRASEngine.evaluate(db, currentCondition);
    const alertArea = $('smart-alert-area');
    const resultsArea = $('smart-results-area');
    const printBtn = $('btn-print-report');

    if (evalResult.status === 'incomplete') {
      resultsArea.classList.add('hidden');
      printBtn.classList.add('hidden');
      const detailsHtml = evalResult.details && evalResult.details.length
        ? `<ul>${evalResult.details.map(d => `<li>${escapeHtml(d)}</li>`).join('')}</ul>`
        : '';
      alertArea.innerHTML = `
        <div class="alert alert-warning" role="alert">
          <strong>Peringatan: Data Penilaian Belum Lengkap</strong>
          ${escapeHtml(evalResult.message)}
          ${detailsHtml}
        </div>
      `;
      return;
    }

    if (evalResult.status === 'no_feasible') {
      resultsArea.classList.add('hidden');
      printBtn.classList.add('hidden');
      alertArea.innerHTML = `
        <div class="alert alert-danger" role="alert">
          <strong>Pemberitahuan: Tidak Ada Alternatif Metode yang Layak</strong>
          ${escapeHtml(evalResult.message)}
          <ul>
            ${evalResult.excluded.map(alt => {
              const reasons = alt.failedRules
                .map(fr => `${getConditionLabel(fr.kondisi)} harus "${getConditionOptionLabel(fr.kondisi, fr.expected)}"`)
                .join('; ');
              return `<li><strong>${escapeHtml(alt.kode)} (${escapeHtml(alt.nama)})</strong>: ${escapeHtml(reasons)}</li>`;
            }).join('')}
          </ul>
        </div>
      `;
      return;
    }

    alertArea.innerHTML = '';
    resultsArea.classList.remove('hidden');
    printBtn.classList.remove('hidden');

    $('print-condition-summary').innerHTML = CONDITION_DEFINITIONS.map(def => `
      <div><strong>${escapeHtml(def.label)}:</strong> ${escapeHtml(getConditionOptionLabel(def.key, currentCondition[def.key]))}</div>
    `).join('');

    const top = evalResult.results[0];
    $('recommendation-hero').innerHTML = `
      <div class="rec-header-band">
        <span class="rec-eyebrow">Rekomendasi Utama</span>
        <span class="badge badge-accent">Peringkat 1</span>
      </div>
      <div class="rec-body">
        ${top.gambar ? `<div class="rec-thumb-wrap"><img src="${escapeHtml(top.gambar)}" alt="${escapeHtml(top.nama)}" class="rec-thumb"></div>` : ''}
        <h2 class="rec-title">${escapeHtml(top.kode)} &mdash; ${escapeHtml(top.nama)}</h2>
        <p class="rec-desc">${escapeHtml(top.deskripsi)}</p>
        <table class="rec-meta-table">
          <tbody>
            <tr>
              <th>Utilitas COPRAS (U<sub>i</sub>)</th>
              <td class="rec-score-highlight">${fmt(top.nilai_akhir, 2)}%</td>
            </tr>
            <tr>
              <th>Signifikansi Relatif (Q<sub>i</sub>)</th>
              <td><strong>${fmt(top.q_value, 4)}</strong></td>
            </tr>
            <tr>
              <th>Alternatif Layak Dinilai</th>
              <td>${evalResult.feasible.length} metode</td>
            </tr>
            <tr>
              <th>Alternatif Gugur Penyaringan</th>
              <td>${evalResult.excluded.length} metode</td>
            </tr>
            <tr>
              <th>Stabilitas Uji Sensitivitas (±10%)</th>
              <td>${evalResult.sensitivity.stableCount} dari ${evalResult.sensitivity.totalScenarios} skenario tetap ${escapeHtml(top.kode)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;

    $('ranking-bars').innerHTML = evalResult.results.map(r => `
      <div class="bar-row">
        <div class="bar-row-head">
          <span class="bar-row-title">Peringkat ${r.peringkat}: <span class="code-pill">${escapeHtml(r.kode)}</span> ${escapeHtml(r.nama)}</span>
          <span class="bar-row-score">${fmt(r.nilai_akhir, 2)}</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill ${r.peringkat === 1 ? 'top' : ''}" style="width: ${Math.max(3, Math.min(100, r.nilai_akhir))}%"></div>
        </div>
      </div>
    `).join('');

    const allScreening = [
      ...evalResult.feasible.map(a => ({ ...a, ok: true })),
      ...evalResult.excluded.map(a => ({ ...a, ok: false }))
    ].sort((a, b) => a.kode.localeCompare(b.kode));

    $('screening-result-grid').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th style="width:70px;">Kode</th>
            <th style="width:220px;">Metode Pemadaman</th>
            <th style="width:105px;">Status</th>
            <th>Keterangan Syarat Kelayakan</th>
          </tr>
        </thead>
        <tbody>
          ${allScreening.map(alt => {
            const reasonText = alt.ok
              ? (alt.rules.length
                  ? `Memenuhi seluruh (${alt.rules.length}) syarat kondisi lapangan yang ditetapkan.`
                  : 'Tidak memiliki syarat pembatas khusus.')
              : `Syarat tidak terpenuhi: ${alt.failedRules.map(fr => `${getConditionLabel(fr.kondisi)} wajib "${getConditionOptionLabel(fr.kondisi, fr.expected)}"`).join('; ')}.`;
            return `
              <tr>
                <td><span class="code-pill">${escapeHtml(alt.kode)}</span></td>
                <td><strong>${escapeHtml(alt.nama)}</strong></td>
                <td><span class="badge ${alt.ok ? 'badge-success' : 'badge-danger'}">${alt.ok ? 'Layak' : 'Gugur'}</span></td>
                <td>${escapeHtml(reasonText)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;

    $('result-weights-table').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th style="width:70px;">Kode</th>
            <th>Kriteria</th>
            <th style="width:105px;">Atribut</th>
            <th class="num" style="width:130px;">Bobot Awal (w<sub>j</sub>)</th>
            <th class="num" style="width:155px;">Bobot Ternormalisasi (W<sub>j</sub>)</th>
          </tr>
        </thead>
        <tbody>
          ${evalResult.normalizedWeights.map(k => `
            <tr>
              <td><span class="code-pill">${escapeHtml(k.kode)}</span></td>
              <td>${escapeHtml(k.nama)}</td>
              <td><span class="badge ${k.atribut === 'manfaat' ? 'badge-benefit' : 'badge-cost'}">${k.atribut === 'manfaat' ? 'Manfaat' : 'Biaya'}</span></td>
              <td class="num">${fmt(k.bobot_awal, 2)}</td>
              <td class="num">${fmt(k.bobot_normal, 3)}</td>
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3">Jumlah</td>
            <td class="num">${fmt(evalResult.totalRawWeight, 2)}</td>
            <td class="num">1,000</td>
          </tr>
        </tfoot>
      </table>
    `;

    const kr = evalResult.normalizedWeights;
    $('result-matrix-table').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Alternatif Layak</th>
            ${kr.map(k => `<th class="num">${escapeHtml(k.kode)}<br><span class="text-muted">${k.atribut === 'manfaat' ? 'Manfaat' : 'Biaya'}</span></th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${evalResult.feasible.map(alt => `
            <tr>
              <td><span class="code-pill">${escapeHtml(alt.kode)}</span> ${escapeHtml(alt.nama)}</td>
              ${kr.map(k => `<td class="num">${fmt(evalResult.aggregation.aggregatedMatrix[alt.id_alternatif][k.id_kriteria], 2)}</td>`).join('')}
            </tr>
          `).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td>Jumlah Kolom (&Sigma;x<sub>ij</sub>)</td>
            ${kr.map(k => `<td class="num">${fmt(evalResult.colSums[k.id_kriteria], 2)}</td>`).join('')}
          </tr>
        </tfoot>
      </table>
    `;

    $('result-utility-table').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Alternatif Layak</th>
            ${kr.map(k => `<th class="num">${escapeHtml(k.kode)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${evalResult.feasible.map(alt => `
            <tr>
              <td><span class="code-pill">${escapeHtml(alt.kode)}</span> ${escapeHtml(alt.nama)}</td>
              ${kr.map(k => `<td class="num">${fmt(evalResult.weightedMatrix[alt.id_alternatif][k.id_kriteria], 4)}</td>`).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    $('result-final-table').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th style="width:92px;">Peringkat</th>
            <th style="width:66px;">Kode</th>
            <th>Metode Pemadaman</th>
            <th class="num">S<sub>+i</sub> (Manfaat)</th>
            <th class="num">S<sub>-i</sub> (Biaya)</th>
            <th class="num">Q<sub>i</sub></th>
            <th class="num" style="width:110px;">Utilitas (U<sub>i</sub>)</th>
          </tr>
        </thead>
        <tbody>
          ${evalResult.results.map(r => `
            <tr class="${r.peringkat === 1 ? 'rank-1-row' : ''}">
              <td><span class="badge ${r.peringkat === 1 ? 'badge-accent' : 'badge-neutral'}">Ke-${r.peringkat}</span></td>
              <td><span class="code-pill">${escapeHtml(r.kode)}</span></td>
              <td><strong>${escapeHtml(r.nama)}</strong></td>
              <td class="num">${fmt(r.s_plus, 4)}</td>
              <td class="num">${fmt(r.s_minus, 4)}</td>
              <td class="num">${fmt(r.q_value, 4)}</td>
              <td class="num"><strong>${fmt(r.nilai_akhir, 2)}%</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    const sens = evalResult.sensitivity;
    $('sensitivity-badge').innerHTML = sens.isStable
      ? `<span class="badge badge-success">Stabil (${sens.stableCount}/${sens.totalScenarios} tetap ${escapeHtml(sens.baselineTopCode)})</span>`
      : `<span class="badge badge-warning">Sensitif (${sens.stableCount}/${sens.totalScenarios} tetap ${escapeHtml(sens.baselineTopCode)})</span>`;

    $('result-sensitivity-table').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Kriteria Diuji</th>
            <th style="width:90px;">Perubahan</th>
            <th class="num">Bobot Awal</th>
            <th class="num">Bobot Baru</th>
            <th>Peringkat 1 Hasil Uji</th>
            <th class="num">Skor Akhir</th>
            <th style="width:105px;">Status</th>
          </tr>
        </thead>
        <tbody>
          ${sens.scenarios.map(sc => `
            <tr>
              <td><span class="code-pill">${escapeHtml(sc.kriteriaKode)}</span> ${escapeHtml(sc.kriteriaNama)}</td>
              <td><span class="badge ${sc.delta > 0 ? 'badge-benefit' : 'badge-cost'}">${sc.perubahanLabel}</span></td>
              <td class="num">${fmt(sc.bobotAwal, 2)}</td>
              <td class="num">${fmt(sc.bobotBaru, 2)}</td>
              <td><strong>${escapeHtml(sc.peringkat1Kode)}</strong> &mdash; ${escapeHtml(sc.peringkat1Nama)}</td>
              <td class="num">${fmt(sc.peringkat1Skor, 2)}</td>
              <td>
                <span class="badge ${sc.berubah ? 'badge-warning' : 'badge-success'}">
                  ${sc.berubah ? 'Berubah' : 'Tetap'}
                </span>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  /* ---------- PAGE: RINGKASAN / DASHBOARD ---------- */
  function renderDashboard() {
    const pakarCount = db.pengguna.filter(u => u.peran === 'pakar').length;
    const benefitCount = db.kriteria.filter(k => k.atribut === 'manfaat').length;
    const costCount = db.kriteria.filter(k => k.atribut === 'biaya').length;

    $('dashboard-kpis').innerHTML = `
      <div class="summary-cell">
        <div class="summary-label">Alternatif Laptop</div>
        <div class="summary-value">${db.alternatif.length}</div>
        <div class="summary-sub">Kandidat laptop terdaftar</div>
      </div>
      <div class="summary-cell">
        <div class="summary-label">Kriteria Penilaian</div>
        <div class="summary-value">${db.kriteria.length}</div>
        <div class="summary-sub">${benefitCount} Manfaat, ${costCount} Biaya</div>
      </div>
      <div class="summary-cell">
        <div class="summary-label">Aturan Penyaringan</div>
        <div class="summary-value">${db.aturan.length}</div>
        <div class="summary-sub">Syarat kondisi wajib aktif</div>
      </div>
      <div class="summary-cell">
        <div class="summary-label">Pakar Penilai</div>
        <div class="summary-value">${pakarCount}</div>
        <div class="summary-sub">Sumber bobot dan penilaian</div>
      </div>
    `;

    const galleryBox = $('dashboard-laptop-gallery');
    if (galleryBox) {
      galleryBox.innerHTML = db.alternatif.map(alt => `
        <div class="laptop-card">
          <div class="laptop-thumb-box">
            ${alt.gambar ? `<img src="${escapeHtml(alt.gambar)}" alt="${escapeHtml(alt.nama)}" loading="lazy">` : ''}
          </div>
          <div class="laptop-card-body">
            <span class="code-pill">${escapeHtml(alt.kode)}</span>
            <h3>${escapeHtml(alt.nama)}</h3>
            <p>${escapeHtml(alt.deskripsi)}</p>
          </div>
        </div>
      `).join('');
    }

    const preview = COPRASEngine.evaluate(db, DEFAULT_SCENARIO);
    const previewBox = $('dashboard-preview-ranking');

    if (preview.status === 'ok') {
      previewBox.innerHTML = `
        <table class="table table-compact">
          <thead>
            <tr>
              <th style="width:74px;">Peringkat</th>
              <th>Alternatif Laptop</th>
              <th class="num" style="width:92px;">Utilitas</th>
            </tr>
          </thead>
          <tbody>
            ${preview.results.map(r => `
              <tr class="${r.peringkat === 1 ? 'rank-1-row' : ''}">
                <td><span class="badge ${r.peringkat === 1 ? 'badge-accent' : 'badge-neutral'}">Ke-${r.peringkat}</span></td>
                <td><span class="code-pill">${escapeHtml(r.kode)}</span> <strong>${escapeHtml(r.nama)}</strong></td>
                <td class="num"><strong>${fmt(r.nilai_akhir, 2)}</strong></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ${preview.excluded.length ? `
          <p class="helper-note" style="margin-top: 10px; margin-bottom: 0;">
            Alternatif tidak lolos penyaringan: <strong>${preview.excluded.map(e => `${escapeHtml(e.kode)} (${escapeHtml(e.nama)})`).join(', ')}</strong>.
          </p>
        ` : ''}
      `;
    } else {
      previewBox.innerHTML = `<div class="alert alert-warning">${escapeHtml(preview.message)}</div>`;
    }

    const agg = COPRASEngine.aggregateExpertInputs(db, db.alternatif);
    const totalW = db.kriteria.reduce((s, k) => s + (Number(agg.aggregatedWeights[k.id_kriteria]) || 0), 0);

    $('dashboard-criteria-table').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th style="width:72px;">Kode</th>
            <th>Kriteria</th>
            <th style="width:110px;">Atribut</th>
            <th class="num" style="width:130px;">Bobot Rata-Rata</th>
            <th class="num" style="width:145px;">Bobot Normal (W<sub>j</sub>)</th>
          </tr>
        </thead>
        <tbody>
          ${db.kriteria.map(k => {
            const w = agg.aggregatedWeights[k.id_kriteria];
            const wn = w !== null && totalW > 0 ? w / totalW : null;
            return `
              <tr>
                <td><span class="code-pill">${escapeHtml(k.kode)}</span></td>
                <td><strong>${escapeHtml(k.nama)}</strong></td>
                <td><span class="badge ${k.atribut === 'manfaat' ? 'badge-benefit' : 'badge-cost'}">${k.atribut === 'manfaat' ? 'Manfaat' : 'Biaya'}</span></td>
                <td class="num">${w !== null ? fmt(w, 2) : '<span class="badge badge-danger">Kosong</span>'}</td>
                <td class="num">${wn !== null ? fmt(wn, 3) : '-'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3">Jumlah</td>
            <td class="num">${fmt(totalW, 2)}</td>
            <td class="num">${totalW > 0 ? '1,000' : '-'}</td>
          </tr>
        </tfoot>
      </table>
    `;
  }

  /* ---------- PAGE: DATA KRITERIA ---------- */
  function initKriteriaEvents() {
    $('btn-add-kriteria').addEventListener('click', () => openKriteriaForm());
    $('btn-cancel-kriteria').addEventListener('click', () => $('kriteria-form-panel').classList.add('hidden'));

    $('kriteria-form').addEventListener('submit', e => {
      e.preventDefault();
      if (currentUser?.peran !== 'admin') return;
      const id = $('kriteria-id').value;
      const kode = $('kriteria-kode').value.trim().toUpperCase();
      const nama = $('kriteria-nama').value.trim();
      const atribut = $('kriteria-atribut').value;
      const keterangan = $('kriteria-keterangan').value.trim();
      const errBox = $('kriteria-form-error');

      if (!kode || !nama) {
        errBox.textContent = 'Kode dan nama kriteria wajib diisi.';
        errBox.classList.remove('hidden');
        return;
      }

      const duplicate = db.kriteria.find(
        k => k.kode.toLowerCase() === kode.toLowerCase() && String(k.id_kriteria) !== String(id)
      );
      if (duplicate) {
        errBox.textContent = `Kode kriteria "${kode}" sudah digunakan.`;
        errBox.classList.remove('hidden');
        return;
      }

      errBox.classList.add('hidden');

      if (id) {
        const target = db.kriteria.find(k => String(k.id_kriteria) === String(id));
        if (target) {
          target.kode = kode;
          target.nama = nama;
          target.atribut = atribut;
          target.keterangan = keterangan;
        }
        showToast(`Kriteria ${kode} berhasil diperbarui.`);
      } else {
        db.kriteria.push({
          id_kriteria: DB.nextId(db.kriteria, 'id_kriteria'),
          kode,
          nama,
          atribut,
          keterangan
        });
        showToast(`Kriteria ${kode} ditambahkan. Lengkapi bobot dan nilainya pada menu Bobot & Penilaian.`);
      }

      persist();
      $('kriteria-form-panel').classList.add('hidden');
      renderKriteriaPage();
    });
  }

  function openKriteriaForm(item = null) {
    $('kriteria-form-error').classList.add('hidden');
    $('kriteria-form-title').textContent = item ? `Ubah Kriteria (${item.kode})` : 'Tambah Kriteria Baru';
    $('kriteria-id').value = item ? item.id_kriteria : '';
    $('kriteria-kode').value = item ? item.kode : `C${db.kriteria.length + 1}`;
    $('kriteria-nama').value = item ? item.nama : '';
    $('kriteria-atribut').value = item ? item.atribut : 'manfaat';
    $('kriteria-keterangan').value = item ? (item.keterangan || '') : '';
    $('kriteria-form-panel').classList.remove('hidden');
    $('kriteria-kode').focus();
  }

  function renderKriteriaPage() {
    const isAdmin = currentUser?.peran === 'admin';
    if (!isAdmin) $('kriteria-form-panel').classList.add('hidden');

    $('kriteria-table-wrap').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th style="width:72px;">Kode</th>
            <th>Nama Kriteria</th>
            <th style="width:105px;">Atribut</th>
            <th>Keterangan</th>
            ${isAdmin ? '<th style="width:140px;">Aksi</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${db.kriteria.map(k => `
            <tr>
              <td><span class="code-pill">${escapeHtml(k.kode)}</span></td>
              <td><strong>${escapeHtml(k.nama)}</strong></td>
              <td><span class="badge ${k.atribut === 'manfaat' ? 'badge-benefit' : 'badge-cost'}">${k.atribut === 'manfaat' ? 'Manfaat' : 'Biaya'}</span></td>
              <td>${escapeHtml(k.keterangan || '-')}</td>
              ${isAdmin ? `
                <td>
                  <div class="btn-group">
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-kriteria="${k.id_kriteria}">Ubah</button>
                    <button type="button" class="btn btn-danger-outline btn-sm" data-del-kriteria="${k.id_kriteria}">Hapus</button>
                  </div>
                </td>
              ` : ''}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    if (isAdmin) {
      document.querySelectorAll('[data-edit-kriteria]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = db.kriteria.find(k => String(k.id_kriteria) === btn.dataset.editKriteria);
          if (item) openKriteriaForm(item);
        });
      });

      document.querySelectorAll('[data-del-kriteria]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.delKriteria);
          const item = db.kriteria.find(k => k.id_kriteria === id);
          if (!item) return;
          if (!confirm(`Hapus kriteria ${item.kode} (${item.nama}) beserta data bobot dan penilaiannya?`)) return;
          db.kriteria = db.kriteria.filter(k => k.id_kriteria !== id);
          db.bobot = db.bobot.filter(b => b.id_kriteria !== id);
          db.penilaian = db.penilaian.filter(p => p.id_kriteria !== id);
          persist();
          renderKriteriaPage();
          showToast(`Kriteria ${item.kode} dihapus.`);
        });
      });
    }
  }

  /* ---------- PAGE: DATA ALTERNATIF ---------- */
  function initAlternatifEvents() {
    $('btn-add-alternatif').addEventListener('click', () => openAlternatifForm());
    $('btn-cancel-alternatif').addEventListener('click', () => $('alternatif-form-panel').classList.add('hidden'));

    $('alternatif-form').addEventListener('submit', e => {
      e.preventDefault();
      if (currentUser?.peran !== 'admin') return;
      const id = $('alternatif-id').value;
      const kode = $('alternatif-kode').value.trim().toUpperCase();
      const nama = $('alternatif-nama').value.trim();
      const deskripsi = $('alternatif-deskripsi').value.trim();
      const errBox = $('alternatif-form-error');

      if (!kode || !nama) {
        errBox.textContent = 'Kode dan nama alternatif wajib diisi.';
        errBox.classList.remove('hidden');
        return;
      }

      const duplicate = db.alternatif.find(
        a => a.kode.toLowerCase() === kode.toLowerCase() && String(a.id_alternatif) !== String(id)
      );
      if (duplicate) {
        errBox.textContent = `Kode alternatif "${kode}" sudah digunakan.`;
        errBox.classList.remove('hidden');
        return;
      }

      errBox.classList.add('hidden');

      if (id) {
        const target = db.alternatif.find(a => String(a.id_alternatif) === String(id));
        if (target) {
          target.kode = kode;
          target.nama = nama;
          target.deskripsi = deskripsi;
        }
        showToast(`Alternatif ${kode} berhasil diperbarui.`);
      } else {
        db.alternatif.push({
          id_alternatif: DB.nextId(db.alternatif, 'id_alternatif'),
          kode,
          nama,
          deskripsi
        });
        showToast(`Alternatif ${kode} berhasil ditambahkan.`);
      }

      persist();
      $('alternatif-form-panel').classList.add('hidden');
      renderAlternatifPage();
    });
  }

  function openAlternatifForm(item = null) {
    $('alternatif-form-error').classList.add('hidden');
    $('alternatif-form-title').textContent = item ? `Ubah Alternatif (${item.kode})` : 'Tambah Alternatif Baru';
    $('alternatif-id').value = item ? item.id_alternatif : '';
    $('alternatif-kode').value = item ? item.kode : `A${db.alternatif.length + 1}`;
    $('alternatif-nama').value = item ? item.nama : '';
    $('alternatif-deskripsi').value = item ? (item.deskripsi || '') : '';
    $('alternatif-form-panel').classList.remove('hidden');
    $('alternatif-kode').focus();
  }

  function renderAlternatifPage() {
    const isAdmin = currentUser?.peran === 'admin';
    if (!isAdmin) $('alternatif-form-panel').classList.add('hidden');

    $('alternatif-table-wrap').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th style="width:72px;">Kode</th>
            <th style="width:220px;">Nama Metode Pemadaman</th>
            <th>Deskripsi</th>
            ${isAdmin ? '<th style="width:140px;">Aksi</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${db.alternatif.map(a => `
            <tr>
              <td><span class="code-pill">${escapeHtml(a.kode)}</span></td>
              <td><strong>${escapeHtml(a.nama)}</strong></td>
              <td>${escapeHtml(a.deskripsi || '-')}</td>
              ${isAdmin ? `
                <td>
                  <div class="btn-group">
                    <button type="button" class="btn btn-secondary btn-sm" data-edit-alt="${a.id_alternatif}">Ubah</button>
                    <button type="button" class="btn btn-danger-outline btn-sm" data-del-alt="${a.id_alternatif}">Hapus</button>
                  </div>
                </td>
              ` : ''}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    if (isAdmin) {
      document.querySelectorAll('[data-edit-alt]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = db.alternatif.find(a => String(a.id_alternatif) === btn.dataset.editAlt);
          if (item) openAlternatifForm(item);
        });
      });

      document.querySelectorAll('[data-del-alt]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.delAlt);
          const item = db.alternatif.find(a => a.id_alternatif === id);
          if (!item) return;
          if (!confirm(`Hapus alternatif ${item.kode} (${item.nama}) beserta aturan dan penilaiannya?`)) return;
          db.alternatif = db.alternatif.filter(a => a.id_alternatif !== id);
          db.aturan = db.aturan.filter(r => r.id_alternatif !== id);
          db.penilaian = db.penilaian.filter(p => p.id_alternatif !== id);
          persist();
          renderAlternatifPage();
          showToast(`Alternatif ${item.kode} dihapus.`);
        });
      });
    }
  }

  /* ---------- PAGE: ATURAN PENYARINGAN ---------- */
  function initAturanEvents() {
    $('btn-add-aturan').addEventListener('click', () => {
      populateAturanFormSelects();
      $('aturan-form-error').classList.add('hidden');
      $('aturan-form-panel').classList.remove('hidden');
    });

    $('btn-cancel-aturan').addEventListener('click', () => $('aturan-form-panel').classList.add('hidden'));
    $('aturan-kondisi').addEventListener('change', () => updateAturanSyaratOptions());

    $('aturan-form').addEventListener('submit', e => {
      e.preventDefault();
      if (currentUser?.peran !== 'admin') return;
      const id_alternatif = Number($('aturan-alternatif').value);
      const kondisi = $('aturan-kondisi').value;
      const nilai_syarat = $('aturan-syarat').value;
      const errBox = $('aturan-form-error');

      const exists = db.aturan.find(
        r => r.id_alternatif === id_alternatif && r.kondisi === kondisi
      );
      if (exists) {
        errBox.textContent = 'Aturan untuk kombinasi alternatif dan kondisi tersebut sudah terdaftar.';
        errBox.classList.remove('hidden');
        return;
      }

      errBox.classList.add('hidden');
      db.aturan.push({
        id_aturan: DB.nextId(db.aturan, 'id_aturan'),
        id_alternatif,
        kondisi,
        nilai_syarat
      });
      persist();
      $('aturan-form-panel').classList.add('hidden');
      renderAturanPage();
      showToast('Aturan penyaringan berhasil ditambahkan.');
    });
  }

  function populateAturanFormSelects() {
    $('aturan-alternatif').innerHTML = db.alternatif
      .map(a => `<option value="${a.id_alternatif}">${escapeHtml(a.kode)} — ${escapeHtml(a.nama)}</option>`)
      .join('');
    $('aturan-kondisi').innerHTML = CONDITION_DEFINITIONS
      .map(c => `<option value="${c.key}">${escapeHtml(c.label)}</option>`)
      .join('');
    updateAturanSyaratOptions();
  }

  function updateAturanSyaratOptions() {
    const key = $('aturan-kondisi').value;
    const def = CONDITION_DEFINITIONS.find(c => c.key === key);
    $('aturan-syarat').innerHTML = (def ? def.options : [])
      .map(o => `<option value="${o.value}">${escapeHtml(o.label)}</option>`)
      .join('');
  }

  function renderAturanPage() {
    const isAdmin = currentUser?.peran === 'admin';
    if (!isAdmin) $('aturan-form-panel').classList.add('hidden');

    $('aturan-table-wrap').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Alternatif</th>
            <th>Parameter Kondisi Lapangan</th>
            <th>Nilai Syarat Wajib</th>
            ${isAdmin ? '<th style="width:90px;">Aksi</th>' : ''}
          </tr>
        </thead>
        <tbody>
          ${db.aturan.map(r => {
            const alt = db.alternatif.find(a => a.id_alternatif === r.id_alternatif);
            return `
              <tr>
                <td>
                  <span class="code-pill">${escapeHtml(alt ? alt.kode : '?')}</span>
                  <strong>${escapeHtml(alt ? alt.nama : 'Alternatif terhapus')}</strong>
                </td>
                <td>${escapeHtml(getConditionLabel(r.kondisi))}</td>
                <td><span class="badge badge-neutral">${escapeHtml(getConditionOptionLabel(r.kondisi, r.nilai_syarat))}</span></td>
                ${isAdmin ? `
                  <td>
                    <button type="button" class="btn btn-danger-outline btn-sm" data-del-aturan="${r.id_aturan}">Hapus</button>
                  </td>
                ` : ''}
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;

    if (isAdmin) {
      document.querySelectorAll('[data-del-aturan]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.delAturan);
          if (!confirm('Hapus syarat penyaringan ini?')) return;
          db.aturan = db.aturan.filter(r => r.id_aturan !== id);
          persist();
          renderAturanPage();
          showToast('Aturan penyaringan dihapus.');
        });
      });
    }
  }

  /* ---------- PAGE: BOBOT & PENILAIAN PAKAR ---------- */
  function initPenilaianEvents() {
    $('select-expert').addEventListener('change', () => renderExpertForms());

    $('weight-form').addEventListener('submit', e => {
      e.preventDefault();
      if (currentUser?.peran !== 'admin' && currentUser?.peran !== 'pakar') return;

      const expertId = Number($('select-expert').value);
      const errBox = $('weight-error');
      const errors = [];
      const parsed = [];

      document.querySelectorAll('[data-weight-kriteria]').forEach(input => {
        input.classList.remove('input-invalid');
        const idKriteria = Number(input.dataset.weightKriteria);
        const k = db.kriteria.find(x => x.id_kriteria === idKriteria);
        const check = COPRASEngine.validateWeight(input.value.trim());
        if (!check.valid) {
          input.classList.add('input-invalid');
          errors.push(`${k ? k.kode : idKriteria}: ${check.message}`);
        } else {
          parsed.push({ id_kriteria: idKriteria, nilai_bobot: check.value });
        }
      });

      if (errors.length > 0) {
        errBox.innerHTML = `<strong>Masukan Bobot Ditolak:</strong><ul>${errors.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul>`;
        errBox.classList.remove('hidden');
        return;
      }

      errBox.classList.add('hidden');
      for (const row of parsed) {
        const existing = db.bobot.find(
          b => b.id_pengguna === expertId && b.id_kriteria === row.id_kriteria
        );
        if (existing) {
          existing.nilai_bobot = row.nilai_bobot;
        } else {
          db.bobot.push({
            id_bobot: DB.nextId(db.bobot, 'id_bobot'),
            id_pengguna: expertId,
            id_kriteria: row.id_kriteria,
            nilai_bobot: row.nilai_bobot
          });
        }
      }

      persist();
      renderExpertForms();
      showToast('Bobot kriteria berhasil disimpan.');
    });

    $('score-form').addEventListener('submit', e => {
      e.preventDefault();
      if (currentUser?.peran !== 'admin' && currentUser?.peran !== 'pakar') return;

      const expertId = Number($('select-expert').value);
      const errBox = $('score-error');
      const errors = [];
      const parsed = [];

      document.querySelectorAll('[data-score-cell]').forEach(input => {
        input.classList.remove('input-invalid');
        const idAlternatif = Number(input.dataset.altId);
        const idKriteria = Number(input.dataset.kriteriaId);
        const alt = db.alternatif.find(a => a.id_alternatif === idAlternatif);
        const k = db.kriteria.find(x => x.id_kriteria === idKriteria);
        const check = COPRASEngine.validateScore(input.value.trim());
        if (!check.valid) {
          input.classList.add('input-invalid');
          errors.push(`${alt ? alt.kode : idAlternatif} / ${k ? k.kode : idKriteria}: ${check.message}`);
        } else {
          parsed.push({ id_alternatif: idAlternatif, id_kriteria: idKriteria, nilai: check.value });
        }
      });

      if (errors.length > 0) {
        errBox.innerHTML = `<strong>Masukan Nilai Alternatif Ditolak:</strong><ul>${errors.slice(0, 8).map(m => `<li>${escapeHtml(m)}</li>`).join('')}${errors.length > 8 ? `<li>... dan ${errors.length - 8} kesalahan lainnya.</li>` : ''}</ul>`;
        errBox.classList.remove('hidden');
        return;
      }

      errBox.classList.add('hidden');
      for (const row of parsed) {
        const existing = db.penilaian.find(
          p =>
            p.id_pengguna === expertId &&
            p.id_alternatif === row.id_alternatif &&
            p.id_kriteria === row.id_kriteria
        );
        if (existing) {
          existing.nilai = row.nilai;
        } else {
          db.penilaian.push({
            id_penilaian: DB.nextId(db.penilaian, 'id_penilaian'),
            id_pengguna: expertId,
            id_alternatif: row.id_alternatif,
            id_kriteria: row.id_kriteria,
            nilai: row.nilai
          });
        }
      }

      persist();
      renderExpertForms();
      showToast('Matriks penilaian alternatif berhasil disimpan.');
    });
  }

  function renderPenilaianPage() {
    const pakarList = db.pengguna.filter(u => u.peran === 'pakar');
    const select = $('select-expert');

    if (pakarList.length === 0) {
      select.innerHTML = '<option value="">Belum ada akun Pakar</option>';
      $('weight-table-wrap').innerHTML = '<div class="alert alert-warning">Tambahkan minimal satu akun berperan Pakar pada menu Manajemen Pengguna.</div>';
      $('score-matrix-wrap').innerHTML = '';
      $('aggregated-preview-wrap').innerHTML = '';
      return;
    }

    const prevVal = select.value;
    select.innerHTML = pakarList
      .map(p => `<option value="${p.id_pengguna}">${escapeHtml(p.nama)} (${escapeHtml(p.username)})</option>`)
      .join('');

    if (currentUser?.peran === 'pakar') {
      select.value = String(currentUser.id_pengguna);
      select.disabled = true;
    } else {
      select.disabled = false;
      if (pakarList.some(p => String(p.id_pengguna) === prevVal)) {
        select.value = prevVal;
      }
    }

    renderExpertForms();
  }

  function renderExpertForms() {
    const expertId = Number($('select-expert').value);
    const editable =
      currentUser?.peran === 'admin' ||
      (currentUser?.peran === 'pakar' && currentUser.id_pengguna === expertId);

    $('weight-error').classList.add('hidden');
    $('score-error').classList.add('hidden');

    const expertWeights = db.kriteria.map(k => {
      const found = db.bobot.find(b => b.id_pengguna === expertId && b.id_kriteria === k.id_kriteria);
      return { k, val: found ? found.nilai_bobot : '' };
    });
    const sumW = expertWeights.reduce((s, item) => s + (Number(item.val) || 0), 0);

    $('weight-table-wrap').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th style="width:70px;">Kode</th>
            <th>Kriteria</th>
            <th style="width:105px;">Atribut</th>
            <th class="num" style="width:130px;">Bobot (10 – 100)</th>
            <th class="num" style="width:140px;">Normalisasi (W<sub>j</sub>)</th>
          </tr>
        </thead>
        <tbody>
          ${expertWeights.map(({ k, val }) => {
            const wn = val !== '' && sumW > 0 ? Number(val) / sumW : null;
            return `
              <tr>
                <td><span class="code-pill">${escapeHtml(k.kode)}</span></td>
                <td><strong>${escapeHtml(k.nama)}</strong></td>
                <td><span class="badge ${k.atribut === 'manfaat' ? 'badge-benefit' : 'badge-cost'}">${k.atribut === 'manfaat' ? 'Manfaat' : 'Biaya'}</span></td>
                <td class="num">
                  ${editable
                    ? `<input type="number" class="input-table-num" data-weight-kriteria="${k.id_kriteria}" value="${val}" step="any" placeholder="10-100">`
                    : `<span>${val !== '' ? fmt(val, 2) : '-'}</span>`
                  }
                </td>
                <td class="num">${wn !== null ? fmt(wn, 3) : '-'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="3">Jumlah</td>
            <td class="num">${fmt(sumW, 2)}</td>
            <td class="num">${sumW > 0 ? '1,000' : '-'}</td>
          </tr>
        </tfoot>
      </table>
    `;

    $('score-matrix-wrap').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Alternatif</th>
            ${db.kriteria.map(k => `<th class="num">${escapeHtml(k.kode)}<br><span class="text-muted">${k.atribut === 'manfaat' ? 'Manfaat' : 'Biaya'}</span></th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${db.alternatif.map(alt => `
            <tr>
              <td><span class="code-pill">${escapeHtml(alt.kode)}</span> <strong>${escapeHtml(alt.nama)}</strong></td>
              ${db.kriteria.map(k => {
                const found = db.penilaian.find(
                  p => p.id_pengguna === expertId && p.id_alternatif === alt.id_alternatif && p.id_kriteria === k.id_kriteria
                );
                const val = found ? found.nilai : '';
                return `
                  <td class="num">
                    ${editable
                      ? `<input type="number" class="input-table-num" data-score-cell="1" data-alt-id="${alt.id_alternatif}" data-kriteria-id="${k.id_kriteria}" value="${val}" step="any" placeholder="1-5">`
                      : `<span>${val !== '' ? fmt(val, 2) : '-'}</span>`
                    }
                  </td>
                `;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    const agg = COPRASEngine.aggregateExpertInputs(db, db.alternatif);
    $('aggregated-preview-wrap').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Alternatif (Rata-Rata ${agg.pakarCount} Pakar)</th>
            ${db.kriteria.map(k => `<th class="num">${escapeHtml(k.kode)}<br><span class="text-muted">w=${agg.aggregatedWeights[k.id_kriteria] !== null ? fmt(agg.aggregatedWeights[k.id_kriteria], 1) : '?'}</span></th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${db.alternatif.map(alt => `
            <tr>
              <td><span class="code-pill">${escapeHtml(alt.kode)}</span> ${escapeHtml(alt.nama)}</td>
              ${db.kriteria.map(k => {
                const v = agg.aggregatedMatrix[alt.id_alternatif]?.[k.id_kriteria];
                return `<td class="num">${v !== null && v !== undefined ? fmt(v, 2) : '<span class="badge badge-danger">Kosong</span>'}</td>`;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  /* ---------- PAGE: MANAJEMEN PENGGUNA ---------- */
  function initPenggunaEvents() {
    $('btn-add-pengguna').addEventListener('click', () => openPenggunaForm());
    $('btn-cancel-pengguna').addEventListener('click', () => $('pengguna-form-panel').classList.add('hidden'));

    $('pengguna-form').addEventListener('submit', e => {
      e.preventDefault();
      if (currentUser?.peran !== 'admin') return;
      const id = $('pengguna-id').value;
      const nama = $('pengguna-nama').value.trim();
      const username = $('pengguna-username').value.trim();
      const password = $('pengguna-password').value;
      const peran = $('pengguna-peran').value;
      const errBox = $('pengguna-form-error');

      if (!nama || !username || !password) {
        errBox.textContent = 'Nama, username, dan kata sandi wajib diisi.';
        errBox.classList.remove('hidden');
        return;
      }

      const duplicate = db.pengguna.find(
        u => u.username.toLowerCase() === username.toLowerCase() && String(u.id_pengguna) !== String(id)
      );
      if (duplicate) {
        errBox.textContent = `Username "${username}" sudah digunakan.`;
        errBox.classList.remove('hidden');
        return;
      }

      errBox.classList.add('hidden');
      if (id) {
        const target = db.pengguna.find(u => String(u.id_pengguna) === String(id));
        if (target) {
          target.nama = nama;
          target.username = username;
          target.password = password;
          target.peran = peran;
        }
        showToast(`Akun ${username} berhasil diperbarui.`);
      } else {
        db.pengguna.push({
          id_pengguna: DB.nextId(db.pengguna, 'id_pengguna'),
          nama,
          username,
          password,
          peran
        });
        showToast(`Akun ${username} berhasil ditambahkan.`);
      }

      persist();
      $('pengguna-form-panel').classList.add('hidden');
      renderPenggunaPage();
    });
  }

  function openPenggunaForm(item = null) {
    $('pengguna-form-error').classList.add('hidden');
    $('pengguna-form-title').textContent = item ? `Ubah Akun (${item.username})` : 'Tambah Akun Baru';
    $('pengguna-id').value = item ? item.id_pengguna : '';
    $('pengguna-nama').value = item ? item.nama : '';
    $('pengguna-username').value = item ? item.username : '';
    $('pengguna-password').value = item ? item.password : '';
    $('pengguna-peran').value = item ? item.peran : 'pakar';
    $('pengguna-form-panel').classList.remove('hidden');
    $('pengguna-nama').focus();
  }

  function renderPenggunaPage() {
    $('pengguna-table-wrap').innerHTML = `
      <table class="table">
        <thead>
          <tr>
            <th>Nama Lengkap</th>
            <th style="width:140px;">Username</th>
            <th style="width:155px;">Peran Hak Akses</th>
            <th style="width:160px;">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${db.pengguna.map(u => `
            <tr>
              <td><strong>${escapeHtml(u.nama)}</strong></td>
              <td><span class="code-pill">${escapeHtml(u.username)}</span></td>
              <td><span class="badge ${u.peran === 'admin' ? 'badge-accent' : u.peran === 'pakar' ? 'badge-benefit' : 'badge-neutral'}">${roleLabel(u.peran)}</span></td>
              <td>
                <div class="btn-group">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-user="${u.id_pengguna}">Ubah</button>
                  ${u.id_pengguna !== currentUser?.id_pengguna
                    ? `<button type="button" class="btn btn-danger-outline btn-sm" data-del-user="${u.id_pengguna}">Hapus</button>`
                    : `<span class="helper-note">(Sesi Aktif)</span>`
                  }
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

    document.querySelectorAll('[data-edit-user]').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = db.pengguna.find(u => String(u.id_pengguna) === btn.dataset.editUser);
        if (item) openPenggunaForm(item);
      });
    });

    document.querySelectorAll('[data-del-user]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.delUser);
        const item = db.pengguna.find(u => u.id_pengguna === id);
        if (!item) return;
        if (!confirm(`Hapus akun ${item.nama} (${item.username})?`)) return;
        db.pengguna = db.pengguna.filter(u => u.id_pengguna !== id);
        db.bobot = db.bobot.filter(b => b.id_pengguna !== id);
        db.penilaian = db.penilaian.filter(p => p.id_pengguna !== id);
        persist();
        renderPenggunaPage();
        showToast(`Akun ${item.username} dihapus.`);
      });
    });
  }

  /* ---------- Bootstrap ---------- */
  function init() {
    initSession();
    initNavigation();
    initPerhitunganEvents();
    initKriteriaEvents();
    initAlternatifEvents();
    initAturanEvents();
    initPenilaianEvents();
    initPenggunaEvents();

    // Buka halaman Ringkasan / Informasi Umum terlebih dahulu sebelum ke Perhitungan COPRAS
    navigateTo('dashboard');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
