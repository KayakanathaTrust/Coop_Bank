/**
 * ============================================================================
 * Sahakara ERP v6.1 (Menu 2 of 7 — Staff, Taluk Cashier & Designated Banks)
 * File: app-staff.js (Self-Contained Modular Menu File)
 *
 * SECTIONS INDEX (Ctrl+F to jump directly):
 *   - SECTION 2.0 : Standalone API & DOM Helpers + Self-Injection
 *   - SUBMENU 2.1 : Staff Directory
 *       - TAB 2.1.1 : Staff List & Vacancy KPIs
 *       - TAB 2.1.2 : + Add New Staff
 *   - SUBMENU 2.2 : Single Taluk Cashier Assignment (Talukigobba Cashier)
 *       - TAB 2.2.1 : Active Cashiers List
 *       - TAB 2.2.2 : Assign Cashier Form
 *   - SUBMENU 2.3 : Designated Banks
 *       - TAB 2.3.1 : Bank Accounts List
 *       - TAB 2.3.2 : + Add Bank Account
 * ============================================================================
 */
(function () {
  'use strict';

  /* ==========================================================================
   * SECTION 2.0: HELPERS & SELF-INJECTION
   * ========================================================================== */

  const TOKEN_KEY = 'kt_v6_session_token';
  const API_URL = () => window.KT_V6_API_URL || '';
  const getToken = () => localStorage.getItem(TOKEN_KEY) || '';
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const inr = (v) => '₹' + (parseFloat(v) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  function notify(msg, type) {
    const el = $('kt-toast');
    if (!el) { alert(msg); return; }
    el.textContent = msg;
    el.className = 'toast ' + (type === 'ok' ? 'ok' : (type === 'err' ? 'err' : ''));
    el.classList.remove('hidden');
    clearTimeout(notify._t);
    notify._t = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  async function api(action, ...args) {
    const res = await fetch(API_URL(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, args })
    });
    return await res.json();
  }

  const staffCache = { staff: [], banks: [], cashiers: [] };

  function injectStaffMenuAndMarkup() {
    const sidebar = $('sidebar');
    const main = document.querySelector('#screen-app .content');
    if (!sidebar || !main || $('tab-staff')) return;

    // 1. Add Sidebar Button (after Dashboard)
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nav-btn';
    btn.id = 'nav-btn-staff';
    btn.setAttribute('data-tab', 'staff');
    btn.textContent = '🧑‍💼 Staff & Banks';
    const homeBtn = sidebar.querySelector('[data-tab="home"]');
    if (homeBtn && homeBtn.nextSibling) {
      sidebar.insertBefore(btn, homeBtn.nextSibling);
    } else {
      sidebar.appendChild(btn);
    }

    // 2. Inject Menu 2 Section (Menu >> Submenu >> Tabs)
    const sec = document.createElement('section');
    sec.id = 'tab-staff';
    sec.className = 'tab-pane';
    sec.innerHTML = `
      <div class="sub-tabs" id="stf-submenus">
        <button type="button" class="sub-btn active" data-stf-sub="directory">Staff Directory</button>
        <button type="button" class="sub-btn" data-stf-sub="cashier">Taluk Cashier Map</button>
        <button type="button" class="sub-btn" data-stf-sub="banks">Designated Banks</button>
      </div>

      <!-- SUBMENU 2.1: STAFF DIRECTORY -->
      <div id="stf-sub-directory">
        <div class="kpi-grid kpi-grid-sm" id="stf-kpis"></div>

        <div class="card mt-12">
          <div class="sub-tabs">
            <button type="button" class="sub-btn active" data-stf-dir-tab="list">Staff List</button>
            <button type="button" class="sub-btn" data-stf-dir-tab="add">+ Add Staff</button>
          </div>

          <!-- TAB 2.1.1: Staff List -->
          <div id="stf-dir-list">
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th><th>Name</th><th>Role</th><th>Taluk / Village</th>
                    <th>Mobile</th><th>Deposit / Limit</th><th>Status</th><th>Action</th>
                  </tr>
                </thead>
                <tbody id="tbl-staff-dir"></tbody>
              </table>
            </div>
          </div>

          <!-- TAB 2.1.2: Add Staff -->
          <div id="stf-dir-add" class="hidden">
            <form id="form-add-staff">
              <div class="grid-3">
                <div><label>Full Name *</label><input id="sf-name" required placeholder="e.g. Ravi Kumar" /></div>
                <div>
                  <label>Role *</label>
                  <select id="sf-role">
                    <option>Village Pigmi Agent</option>
                    <option>Panchayath Pigmi Agent</option>
                    <option>Cashier</option>
                    <option>Taluku Manager</option>
                    <option>Manager</option>
                    <option>Director</option>
                    <option>President</option>
                    <option>Jilla Admin</option>
                    <option>Super Admin</option>
                  </select>
                </div>
                <div><label>Initial PIN (4-6 digits) *</label><input id="sf-pin" value="1234" maxlength="6" inputmode="numeric" required /></div>
                <div><label>Mobile (10 digits) *</label><input id="sf-mobile" maxlength="10" inputmode="numeric" required /></div>
                <div><label>Email (for OTP)</label><input id="sf-email" type="email" /></div>
                <div><label>District</label><input id="sf-district" /></div>
                <div><label>Taluk</label><input id="sf-taluk" /></div>
                <div><label>Panchayath</label><input id="sf-panch" /></div>
                <div><label>Village</label><input id="sf-village" /></div>
                <div><label>Security Deposit (₹)</label><input id="sf-deposit" type="number" value="0" /></div>
                <div>
                  <label>Limit Multiplier</label>
                  <select id="sf-mult">
                    <option value="1">1x (100%)</option>
                    <option value="1.5">1.5x (150%)</option>
                    <option value="2">2x (200%)</option>
                  </select>
                </div>
              </div>
              <button type="submit" class="btn btn-success mt-12">Save Staff Member</button>
            </form>
          </div>
        </div>
      </div>

      <!-- SUBMENU 2.2: SINGLE TALUK CASHIER MAPPING -->
      <div id="stf-sub-cashier" class="hidden">
        <div class="grid-2">
          <div class="card">
            <h3>Assign Single Taluk Cashier</h3>
            <p class="hint"><b>Talukigobba Cashier Rule:</b> Assigning a new cashier automatically deactivates the old cashier for that Taluk.</p>
            <form id="form-assign-cashier">
              <label>Taluk *</label><input id="tc-taluk" required placeholder="e.g. Hagaribommanahalli" />
              <label>Select Staff *</label><select id="tc-staff" required></select>
              <label>Designated Bank</label><select id="tc-bank"></select>
              <button type="submit" class="btn btn-primary w-100 mt-12">Assign Taluk Cashier</button>
            </form>
          </div>
          <div class="card">
            <h3>Taluk Cashier History &amp; Active List</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Taluk</th><th>Cashier</th><th>Bank ID</th><th>Status</th></tr></thead>
                <tbody id="tbl-taluk-cashiers"></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <!-- SUBMENU 2.3: DESIGNATED BANKS -->
      <div id="stf-sub-banks" class="hidden">
        <div class="grid-2">
          <div class="card">
            <h3>+ Add Designated Bank Account</h3>
            <form id="form-add-bank">
              <label>Bank Name *</label><input id="bn-name" required placeholder="e.g. BDCC Bank / SBI" />
              <label>Branch</label><input id="bn-branch" />
              <label>Account No *</label><input id="bn-acc" required />
              <label>IFSC</label><input id="bn-ifsc" />
              <label>Taluk</label><input id="bn-taluk" />
              <label>Opening Balance (₹)</label><input id="bn-open" type="number" step="0.01" value="0" />
              <button type="submit" class="btn btn-success w-100 mt-12">Save Bank Account</button>
            </form>
          </div>
          <div class="card">
            <h3>Society Bank Accounts</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>Bank / Branch</th><th>Account / IFSC</th><th>Balance</th><th>Status</th></tr></thead>
                <tbody id="tbl-banks-list"></tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;
    main.appendChild(sec);

    // Bind Menu Nav Click
    btn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-staff'));
      sidebar.classList.remove('open');
      loadAllStaffMenu();
    });

    bindStaffMenuEvents();
  }

  function bindStaffMenuEvents() {
    // Submenu switching
    document.querySelectorAll('[data-stf-sub]').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('[data-stf-sub]').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        const sub = b.getAttribute('data-stf-sub');
        ['directory', 'cashier', 'banks'].forEach(k => $('stf-sub-' + k).classList.toggle('hidden', k !== sub));
        if (sub === 'cashier') loadTalukCashiers();
        if (sub === 'banks') loadBanksList();
      });
    });

    // Directory sub-tabs
    document.querySelectorAll('[data-stf-dir-tab]').forEach(b => {
      b.addEventListener('click', () => {
        document.querySelectorAll('[data-stf-dir-tab]').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        const t = b.getAttribute('data-stf-dir-tab');
        $('stf-dir-list').classList.toggle('hidden', t !== 'list');
        $('stf-dir-add').classList.toggle('hidden', t !== 'add');
      });
    });

    // TAB 2.1.2: Add Staff Submit
    $('form-add-staff').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('saveStaffMember', getToken(), {
        fullName: $('sf-name').value.trim(),
        role: $('sf-role').value,
        pin: $('sf-pin').value.trim(),
        mobile: $('sf-mobile').value.trim(),
        email: $('sf-email').value.trim(),
        district: $('sf-district').value.trim(),
        taluk: $('sf-taluk').value.trim(),
        panchayath: $('sf-panch').value.trim(),
        village: $('sf-village').value.trim(),
        securityDeposit: $('sf-deposit').value,
        limitMultiplier: $('sf-mult').value
      });
      if (!res.ok) return notify(res.error || 'Failed to add staff', 'err');
      notify(`Added ${res.staffId} (${res.fullName})`, 'ok');
      e.target.reset();
      $('sf-pin').value = '1234';
      loadStaffDirectory();
    });

    // TAB 2.2.2: Assign Taluk Cashier
    $('form-assign-cashier').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('assignTalukCashier', getToken(), {
        taluk: $('tc-taluk').value.trim(),
        staffId: $('tc-staff').value,
        designatedBankId: $('tc-bank').value
      });
      if (!res.ok) return notify(res.error || 'Failed to assign cashier', 'err');
      notify(`Assigned ${res.cashierName} for ${res.taluk}`, 'ok');
      loadTalukCashiers();
    });

    // TAB 2.3.2: Add Bank Account
    $('form-add-bank').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('addDesignatedBank', getToken(), {
        bankName: $('bn-name').value.trim(),
        branch: $('bn-branch').value.trim(),
        accountNo: $('bn-acc').value.trim(),
        ifsc: $('bn-ifsc').value.trim(),
        taluk: $('bn-taluk').value.trim(),
        openingBalance: $('bn-open').value
      });
      if (!res.ok) return notify(res.error || 'Failed to add bank', 'err');
      notify(`Bank added: ${res.bankId}`, 'ok');
      e.target.reset();
      loadBanksList();
    });
  }

  /* ==========================================================================
   * SUBMENU LOADERS
   * ========================================================================== */

  async function loadAllStaffMenu() {
    await Promise.all([loadStaffDirectory(), loadBanksList()]);
    loadTalukCashiers();
  }

  async function loadStaffDirectory() {
    const res = await api('getStaffDirectory', getToken());
    if (!res.ok) {
      $('tbl-staff-dir').innerHTML = `<tr><td colspan="8" class="muted">${esc(res.error || 'Access restricted')}</td></tr>`;
      return;
    }
    staffCache.staff = res.staff || [];
    const s = res.summary || {};

    $('stf-kpis').innerHTML = [
      ['Total Staff', s.total || 0, 'teal'],
      ['Active', s.activeCount || 0, ''],
      ['Pigmy Agents', s.agentCount || 0, 'teal'],
      ['Vacant Posts', s.vacantCount || 0, 'warn']
    ].map(([lbl, val, cls]) => `<div class="kpi-card ${cls}"><div class="kpi-val">${val}</div><div class="kpi-lbl">${lbl}</div></div>`).join('');

    const tb = $('tbl-staff-dir');
    tb.innerHTML = staffCache.staff.map(r => `
      <tr>
        <td><b>${esc(r.staffId)}</b></td>
        <td>${esc(r.fullName)}</td>
        <td>${esc(r.role)}</td>
        <td>${esc(r.taluk)} ${r.village ? '/ ' + esc(r.village) : ''}</td>
        <td>${esc(r.mobile)}</td>
        <td>${inr(r.securityDeposit)} (${r.limitMultiplier}x)</td>
        <td><span class="badge-chip ${r.status === 'ACTIVE' ? 'badge-ok' : 'badge-warn'}">${esc(r.status)}</span></td>
        <td><button class="btn btn-sm btn-outline" data-edit-limit="${esc(r.staffId)}" data-cur-dep="${r.securityDeposit}">Edit Limit</button></td>
      </tr>
    `).join('') || '<tr><td colspan="8" class="muted">No staff records found.</td></tr>';

    tb.querySelectorAll('[data-edit-limit]').forEach(b => b.addEventListener('click', async () => {
      const sid = b.getAttribute('data-edit-limit');
      const val = prompt('New Security Deposit (₹) for ' + sid + ':', b.getAttribute('data-cur-dep'));
      if (val === null) return;
      const r = await api('updateStaffStatusOrLimit', getToken(), sid, { securityDeposit: val });
      if (!r.ok) return notify(r.error, 'err');
      notify('Deposit limit updated!', 'ok');
      loadStaffDirectory();
    }));

    // Populate Assign Cashier staff dropdown
    const sel = $('tc-staff');
    if (sel) {
      sel.innerHTML = staffCache.staff
        .filter(r => r.status === 'ACTIVE')
        .map(r => `<option value="${esc(r.staffId)}">${esc(r.fullName)} (${esc(r.role)})</option>`)
        .join('') || '<option value="">No active staff</option>';
    }
  }

  async function loadTalukCashiers() {
    const res = await api('getTalukCashiers', getToken());
    if (!res.ok) return;
    $('tbl-taluk-cashiers').innerHTML = (res.cashiers || []).map(c => `
      <tr>
        <td><b>${esc(c.taluk)}</b></td>
        <td>${esc(c.cashierName)} (${esc(c.staffId)})</td>
        <td>${esc(c.designatedBankId || '-')}</td>
        <td><span class="badge-chip ${c.status === 'ACTIVE' ? 'badge-ok' : 'badge-bad'}">${esc(c.status)}</span></td>
      </tr>
    `).join('') || '<tr><td colspan="4" class="muted">No Taluk Cashiers assigned yet.</td></tr>';
  }

  async function loadBanksList() {
    const res = await api('getBankAccounts', getToken());
    if (!res.ok) return;
    staffCache.banks = res.banks || [];

    $('tbl-banks-list').innerHTML = staffCache.banks.map(b => `
      <tr>
        <td><b>${esc(b.bankId)}</b></td>
        <td>${esc(b.bankName)}<br><small class="muted">${esc(b.branch)}</small></td>
        <td>${esc(b.accountNo)}<br><small class="muted">${esc(b.ifsc)}</small></td>
        <td><b>${inr(b.currentBalance)}</b></td>
        <td><span class="badge-chip badge-ok">${esc(b.status)}</span></td>
      </tr>
    `).join('') || '<tr><td colspan="5" class="muted">No designated banks added yet.</td></tr>';

    const sel = $('tc-bank');
    if (sel) {
      sel.innerHTML = '<option value="">-- Select Bank --</option>' +
        staffCache.banks.map(b => `<option value="${esc(b.bankId)}">${esc(b.bankName)} - ${esc(b.accountNo)}</option>`).join('');
    }
  }

  document.addEventListener('DOMContentLoaded', injectStaffMenuAndMarkup);
})();
