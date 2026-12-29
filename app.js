/**
 * ============================================================================
 * Sahakara ERP v6.0 — Clean Frontend Controller (app.js)
 * Connects to KT_ADMIN_MASTER + Auto-Created Society DBs via Apps Script API
 * ============================================================================
 */
(function () {
  'use strict';

  const API_URL = window.KT_V6_API_URL || '';
  const TOKEN_KEY = 'kt_v6_session_token';
  const SCOPE_KEY = 'kt_v6_session_scope';

  const state = {
    token: localStorage.getItem(TOKEN_KEY) || '',
    scope: localStorage.getItem(SCOPE_KEY) || '',
    user: null,
    privacyHidden: false,
    loginCandidate: null,
    lastDash: null
  };

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function inr(v) {
    if (state.privacyHidden) return '₹•••••';
    const n = parseFloat(v) || 0;
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function toast(msg, type) {
    const el = $('kt-toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast ' + (type === 'ok' ? 'ok' : (type === 'err' ? 'err' : ''));
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  async function api(action, ...args) {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, args })
    });
    const data = await res.json();
    if (data && data.authError) {
      clearSession();
      showScreen('login');
      toast(data.error || 'Session expired. Please login again.', 'err');
    }
    return data;
  }

  function setSession(token, scope, user) {
    state.token = token;
    state.scope = scope;
    state.user = user;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(SCOPE_KEY, scope);
  }

  function clearSession() {
    state.token = '';
    state.scope = '';
    state.user = null;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(SCOPE_KEY);
  }

  function isAgentRole(role) {
    return role === 'Village Pigmi Agent' || role === 'Panchayath Pigmi Agent';
  }

  function showScreen(name) {
    ['login', 'owner', 'app'].forEach(s => {
      const el = $('screen-' + s);
      if (el) el.classList.toggle('hidden', s !== name);
    });
  }

  function calcCitizenLocal(dobStr) {
    const m = String(dobStr || '').trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (!m) return 'YOUNG_CITIZEN';
    const dob = new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10));
    if (isNaN(dob.getTime())) return 'YOUNG_CITIZEN';
    const now = new Date();
    let age = now.getFullYear() - dob.getFullYear();
    const md = now.getMonth() - dob.getMonth();
    if (md < 0 || (md === 0 && now.getDate() < dob.getDate())) age--;
    if (age < 18) return 'MINOR';
    if (age >= 60) return 'SENIOR_CITIZEN';
    return 'YOUNG_CITIZEN';
  }

  /* ==========================================================================
   * 1. LOGIN & OWNER CONSOLE
   * ========================================================================== */

  function bindLoginEvents() {
    document.querySelectorAll('[data-login-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-login-mode]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const mode = btn.getAttribute('data-login-mode');
        $('login-staff-pane').classList.toggle('hidden', mode !== 'staff');
        $('login-owner-pane').classList.toggle('hidden', mode !== 'owner');
      });
    });

    $('btn-st-check').addEventListener('click', async () => {
      const appId = $('lg-app-id').value.trim();
      const contact = $('lg-contact').value.trim();
      if (!appId || !contact) return toast('Enter App ID and Mobile/Email', 'err');
      const res = await api('staffCheckId', appId, contact);
      if (!res.ok) return toast(res.error || 'Not found', 'err');
      state.loginCandidate = res;
      $('lg-staff-preview').innerHTML =
        `<b>${esc(res.fullName)}</b> • ${esc(res.role)}<br>` +
        `<small>${esc(res.societyName)} (#${esc(res.appId)}) • ${esc(res.maskedEmail || res.maskedMobile)}</small>`;
      $('st-step-1').classList.add('hidden');
      $('st-step-2').classList.remove('hidden');
      $('lg-pin-box').classList.toggle('hidden', !res.hasPin);
      $('lg-otp-box').classList.toggle('hidden', !!res.hasPin);
      if (!res.hasPin) toast('No PIN set yet. Tap Send OTP or enter OTP.', 'ok');
    });

    $('btn-st-back').addEventListener('click', () => {
      $('st-step-2').classList.add('hidden');
      $('st-step-1').classList.remove('hidden');
    });

    $('btn-st-pin-login').addEventListener('click', async () => {
      const c = state.loginCandidate;
      const pin = $('lg-pin').value.trim();
      if (!c || !pin) return toast('Enter PIN', 'err');
      const res = await api('staffPinLogin', c.appId, c.staffId, pin);
      if (!res.ok) return toast(res.error || 'Wrong PIN', 'err');
      setSession(res.sessionToken, 'SOCIETY_STAFF', res.user);
      enterSocietyApp();
    });

    $('btn-st-send-otp').addEventListener('click', async () => {
      const c = state.loginCandidate;
      if (!c) return;
      const res = await api('staffSendOtp', c.appId, c.staffId);
      if (!res.ok) return toast(res.error || 'OTP failed', 'err');
      $('lg-pin-box').classList.add('hidden');
      $('lg-otp-box').classList.remove('hidden');
      toast('OTP sent to ' + res.maskedEmail, 'ok');
    });

    $('btn-st-verify-otp').addEventListener('click', async () => {
      const c = state.loginCandidate;
      const otp = $('lg-otp').value.trim();
      const newPin = $('lg-new-pin').value.trim();
      if (!c || !otp || !newPin) return toast('Enter OTP and new PIN', 'err');
      const res = await api('staffVerifyOtpSetPin', c.appId, c.staffId, otp, newPin);
      if (!res.ok) return toast(res.error || 'Invalid OTP', 'err');
      setSession(res.sessionToken, 'SOCIETY_STAFF', res.user);
      toast('PIN set & logged in!', 'ok');
      enterSocietyApp();
    });

    $('btn-own-login').addEventListener('click', async () => {
      const id = $('own-id').value.trim();
      const pin = $('own-pin').value.trim();
      if (!id || !pin) return toast('Enter Owner Email/Mobile and PIN', 'err');
      const res = await api('ownerLogin', id, pin);
      if (!res.ok) return toast(res.error || 'Login failed', 'err');
      setSession(res.sessionToken, 'GLOBAL_OWNER', res.user);
      enterOwnerConsole();
    });

    $('btn-own-logout').addEventListener('click', async () => {
      await api('ownerLogout', state.token);
      clearSession();
      showScreen('login');
    });

    $('btn-refresh-socs').addEventListener('click', loadSocietiesList);

    $('form-create-soc').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = $('btn-create-soc');
      btn.disabled = true;
      btn.textContent = 'Creating...';
      const payload = {
        societyName: $('cs-name').value.trim(),
        regNo: $('cs-reg').value.trim(),
        district: $('cs-dist').value.trim(),
        taluk: $('cs-taluk').value.trim(),
        adminName: $('cs-admin-name').value.trim(),
        adminMobile: $('cs-admin-mobile').value.trim(),
        adminEmail: $('cs-admin-email').value.trim(),
        adminPin: $('cs-admin-pin').value.trim()
      };
      const res = await api('createNewSocietyApp', state.token, payload);
      btn.disabled = false;
      btn.textContent = 'Create Spreadsheet';
      if (!res.ok) return toast(res.error || 'Failed to create DB', 'err');
      $('cs-result').innerHTML =
        `<div class="info-pill">✅ Created <b>${esc(res.societyName)}</b> (App ID: <b>${esc(res.appId)}</b>) with ${res.sheetCount} sheets! ` +
        `<a href="${esc(res.spreadsheetUrl)}" target="_blank">Open Spreadsheet ↗</a></div>`;
      e.target.reset();
      $('cs-admin-pin').value = '1234';
      loadSocietiesList();
    });
  }

  function enterOwnerConsole() {
    showScreen('owner');
    $('own-user-label').textContent = state.user.fullName + ' (' + state.user.role + ')';
    loadSocietiesList();
  }

  async function loadSocietiesList() {
    const res = await api('listRegisteredSocieties', state.token);
    if (!res.ok) return;
    const tb = $('tbl-societies');
    tb.innerHTML = (res.societies || []).map(s => `
      <tr>
        <td><b>${esc(s.appId)}</b></td>
        <td>${esc(s.societyName)}</td>
        <td>${esc(s.district)} / ${esc(s.taluk)}</td>
        <td>${esc(s.planName)} • ${esc(s.expiryDate)}</td>
        <td><span class="badge-chip badge-ok">${esc(s.status)}</span></td>
        <td><a href="${esc(s.spreadsheetUrl)}" target="_blank">Open ↗</a></td>
      </tr>
    `).join('') || '<tr><td colspan="6" class="muted">No societies created yet. Use the form above!</td></tr>';
  }

  /* ==========================================================================
   * 2. SOCIETY ERP APP
   * ========================================================================== */

  function enterSocietyApp() {
    showScreen('app');
    const u = state.user;
    $('hdr-society').textContent = u.societyName + ' (#' + u.appId + ')';
    $('hdr-user').textContent = u.fullName + ' • ' + u.role + (u.taluk ? ' • ' + u.taluk : '');

    // Apply role locks (Strict Income/Outgoing Governance)
    const agent = isAgentRole(u.role);
    document.querySelectorAll('[data-hide-agent="1"]').forEach(el => {
      el.classList.toggle('hidden', agent);
    });
    const commCard = $('card-commission');
    if (commCard) commCard.classList.toggle('hidden', !['Super Admin', 'President', 'Jilla Admin'].includes(u.role));

    loadDashboard();
  }

  function switchTab(tab) {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === 'tab-' + tab));
    $('sidebar').classList.remove('open');

    if (tab === 'home') loadDashboard();
    if (tab === 'members') loadMembers();
    if (tab === 'cashier') loadCashier();
    if (tab === 'loans') loadLoans();
    if (tab === 'outgoing') loadCheques();
    if (tab === 'settings') loadCommission();
  }

  function bindAppEvents() {
    $('btn-menu-toggle').addEventListener('click', () => $('sidebar').classList.toggle('open'));
    $('btn-privacy-eye').addEventListener('click', () => {
      state.privacyHidden = !state.privacyHidden;
      if (state.lastDash) renderDashboard(state.lastDash);
    });
    $('btn-refresh-all').addEventListener('click', () => {
      const act = document.querySelector('.nav-btn.active');
      if (act) switchTab(act.getAttribute('data-tab'));
    });
    $('btn-app-logout').addEventListener('click', async () => {
      await api('staffLogout', state.token);
      clearSession();
      showScreen('login');
    });

    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    // Members sub-tabs
    document.querySelectorAll('[data-mem-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-mem-tab]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const t = btn.getAttribute('data-mem-tab');
        ['list', 'add', 'approve'].forEach(k => $('mem-pane-' + k).classList.toggle('hidden', k !== t));
        if (t === 'approve') loadPendingMembers();
        if (t === 'list') loadMembers();
      });
    });

    $('mem-search').addEventListener('input', () => loadMembers($('mem-search').value.trim()));
    $('m-dob').addEventListener('input', () => {
      const ct = calcCitizenLocal($('m-dob').value);
      const badge = $('m-citizen-badge');
      badge.textContent = ct;
      badge.className = 'badge-chip mt-6 ' + (ct === 'SENIOR_CITIZEN' ? 'badge-ok' : (ct === 'MINOR' ? 'badge-warn' : ''));
    });
    $('m-same-addr').addEventListener('change', () => {
      if ($('m-same-addr').checked) $('m-addr-perm').value = $('m-addr-res').value;
    });

    $('form-member').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('registerMember', state.token, {
        firstName: $('m-fname').value.trim(),
        lastName: $('m-lname').value.trim(),
        fullNameKn: $('m-name-kn').value.trim(),
        gender: $('m-gender').value,
        dob: $('m-dob').value.trim(),
        mobile: $('m-mobile').value.trim(),
        email: $('m-email').value.trim(),
        aadhaar: $('m-aadhaar').value.trim(),
        pan: $('m-pan').value.trim(),
        village: $('m-village').value.trim(),
        taluk: $('m-taluk').value.trim(),
        residenceAddress: $('m-addr-res').value.trim(),
        permanentAddress: $('m-addr-perm').value.trim(),
        sameAsResidence: $('m-same-addr').checked,
        bankName: $('m-bank-name').value.trim(),
        bankBranch: $('m-bank-branch').value.trim(),
        bankAccountNo: $('m-bank-acc').value.trim(),
        bankIfsc: $('m-bank-ifsc').value.trim(),
        nomineeName: $('m-nom-name').value.trim(),
        nomineeRelation: $('m-nom-rel').value.trim(),
        nomineeAge: $('m-nom-age').value.trim(),
        nomineeMobile: $('m-nom-mob').value.trim()
      });
      if (!res.ok) return toast(res.error || 'Failed', 'err');
      toast(`Registered ${res.memberId} (${res.status} • ${res.citizenType})`, 'ok');
      e.target.reset();
      loadMembers();
    });

    // Income Collect
    $('form-collect').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('collectIncome', state.token, {
        productType: $('inc-type').value,
        memberId: $('inc-mem').value.trim(),
        accountNo: $('inc-acc').value.trim(),
        amount: $('inc-amt').value,
        paymentMode: $('inc-mode').value,
        utrRef: $('inc-utr').value.trim()
      });
      if (!res.ok) return toast(res.error || 'Failed', 'err');
      toast(`Receipt ${res.receiptNo} saved (${res.approvalStatus})`, 'ok');
      e.target.reset();
    });

    // Open Account Request
    $('form-open-acc').addEventListener('submit', async (e) => {
      e.preventDefault();
      const type = $('oa-type').value;
      const amt = $('oa-amt').value;
      const res = await api('createAccountRequest', state.token, type, {
        memberId: $('oa-mem').value.trim(),
        dailyTarget: amt,
        monthlyInstallment: amt,
        principal: amt,
        tenureMonths: $('oa-tenure').value,
        interestRate: $('oa-rate').value
      });
      if (!res.ok) return toast(res.error || 'Failed', 'err');
      toast(`${type} ${res.accountNo} created (${res.status})`, 'ok');
      e.target.reset();
    });

    // Cashier
    $('form-handover').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('submitCashHandoverToCashier', state.token, $('hnd-amt').value, $('hnd-rem').value);
      if (!res.ok) return toast(res.error || 'Failed', 'err');
      toast('Handover submitted: ' + res.handoverId, 'ok');
      e.target.reset();
      loadCashier();
    });

    $('form-bank-dep').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('recordBankDeposit', state.token, {
        bankId: $('dep-bank').value,
        amount: $('dep-amt').value,
        challanRef: $('dep-ref').value.trim()
      });
      if (!res.ok) return toast(res.error || 'Failed', 'err');
      toast('Bank deposit recorded: ' + res.depositId, 'ok');
      e.target.reset();
      loadCashier();
    });

    // Loans
    $('form-loan').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('applyLoan', state.token, {
        memberId: $('ln-mem').value.trim(),
        loanType: $('ln-type').value,
        amount: $('ln-amt').value,
        tenureMonths: $('ln-tenure').value,
        interestRate: $('ln-rate').value,
        purpose: $('ln-purpose').value.trim()
      });
      if (!res.ok) return toast(res.error || 'Failed', 'err');
      toast(`Loan Applied: ${res.appNo} (Est. EMI: ₹${res.estimatedEmi})`, 'ok');
      e.target.reset();
      loadLoans();
    });

    // Zero-Cash Cheque Outgoing
    $('form-cheque-req').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await api('requestChequeOutgoing', state.token, {
        outgoingType: $('oq-type').value,
        payeeName: $('oq-payee').value.trim(),
        amount: $('oq-amt').value,
        paymentMode: $('oq-mode').value,
        refAccountNo: $('oq-ref').value.trim(),
        remarks: $('oq-rem').value.trim()
      });
      if (!res.ok) return toast(res.error || 'Failed', 'err');
      toast('Queued for Dual Approval: ' + res.payoutId, 'ok');
      e.target.reset();
      loadCheques();
    });

    // Reports
    $('btn-load-report').addEventListener('click', loadReport);

    // Commission save
    $('btn-save-comm').addEventListener('click', async () => {
      const rows = Array.from(document.querySelectorAll('#tbl-comm tr')).map(tr => ({
        productType: tr.getAttribute('data-pt'),
        villageAgentPct: tr.querySelector('.cm-v').value,
        panchayathAgentPct: tr.querySelector('.cm-p').value,
        minAmount: tr.querySelector('.cm-m').value,
        active: 'YES'
      }));
      const res = await api('saveCommissionSettings', state.token, rows);
      if (!res.ok) return toast(res.error || 'Failed', 'err');
      toast('Commission % saved!', 'ok');
    });
  }

  /* ==========================================================================
   * 3. MODULE LOADERS
   * ========================================================================== */

  async function loadDashboard() {
    const res = await api('getDashboardSummary', state.token);
    if (!res.ok) return;
    state.lastDash = res;
    renderDashboard(res);
  }

  function renderDashboard(res) {
    const c = res.counters || {};
    const p = res.pendingApprovals || {};
    const s = res.cashSummary || {};
    const a = res.alerts || {};
    const l = res.limitStatus || {};

    $('dash-counters').innerHTML = [
      ['Total Customers', c.totalCustomers, 'teal'],
      ['Active Shares', c.activeShareAccounts, ''],
      ['Active Loans', c.activeLoanAccounts, ''],
      ['Active FD', c.activeFdAccounts, ''],
      ['Active RD', c.activeRdAccounts, ''],
      ['Active Pigmy', c.activePigmyAccounts, 'teal'],
      ['Active SB (CASA)', c.activeSbAccounts, '']
    ].map(([lbl, val, cls]) => `<div class="kpi-card ${cls}"><div class="kpi-val">${val || 0}</div><div class="kpi-lbl">${lbl}</div></div>`).join('');

    $('dash-approvals').innerHTML = [
      ['Customer Pending', p.customerPending],
      ['SB Pending', p.sbPending],
      ['Share Pending', p.sharePending],
      ['RD Pending', p.rdPending],
      ['Pigmy Pending', p.pigmyPending],
      ['FD Pending', p.fdPending],
      ['Loan Pending', p.loanPending],
      ['Cheque Pending', p.chequePending]
    ].map(([lbl, val]) => `<div class="kpi-card warn"><div class="kpi-val">${val || 0}</div><div class="kpi-lbl">${lbl}</div></div>`).join('');

    $('dash-cash-summary').innerHTML = `
      <div class="side-row"><span>Opening Bal.</span><b>${inr(s.openingBalance)}</b></div>
      <div class="side-row"><span>Today Cash</span><b>${inr(s.todayCashCollected)}</b></div>
      <div class="side-row"><span>Today UPI</span><b>${inr(s.todayUpiCollected)}</b></div>
      <div class="side-row"><span>With Agents</span><b>${inr(s.cashWithAgents)}</b></div>
      <div class="side-row"><span>With Taluk Cashier</span><b>${inr(s.cashWithCashier)}</b></div>
      <div class="side-row"><span>Closing Bal.</span><b>${inr(s.closingBalance)}</b></div>
      <div class="side-row"><span>Bank Balance</span><b>${inr(s.totalBankBalance)}</b></div>
    `;

    $('dash-alerts').innerHTML = `
      <div class="side-row"><span>FD Matured / 30d</span><b>${a.fdMaturedCount || 0}</b></div>
      <div class="side-row"><span>RD Matured / 30d</span><b>${a.rdMaturedCount || 0}</b></div>
      <div class="side-row"><span>Pigmy Matured / 30d</span><b>${a.pigmyMaturedCount || 0}</b></div>
      <div class="side-row"><span>Loan Active Dues</span><b>${a.loanDueCount || 0}</b></div>
      <div class="side-row"><span>FD Int. Payouts</span><b>${a.fdPendingInterestPayouts || 0}</b></div>
    `;

    $('dash-limit').innerHTML = `
      <div class="side-row"><span>Security Deposit</span><b>${inr(l.securityDeposit)}</b></div>
      <div class="side-row"><span>Max Limit</span><b>${inr(l.maxLimit)}</b></div>
      <div class="side-row"><span>Pending Cash</span><b>${inr(l.pendingCash)}</b></div>
      <div class="side-row"><span>Remaining</span><b>${inr(l.remainingLimit)}</b></div>
    `;

    $('tbl-recent-rcp').innerHTML = (res.recentReceipts || []).map(r => `
      <tr>
        <td><b>${esc(r.receiptNo)}</b></td>
        <td>${esc(r.date)}</td>
        <td>${esc(r.productType)}</td>
        <td>${esc(r.memberName)}</td>
        <td>${esc(r.mode)}</td>
        <td><b>${inr(r.amount)}</b></td>
        <td><span class="badge-chip ${r.approvalStatus === 'APPROVED' ? 'badge-ok' : 'badge-warn'}">${esc(r.approvalStatus)}</span></td>
      </tr>
    `).join('') || '<tr><td colspan="7" class="muted">No receipts yet.</td></tr>';
  }

  async function loadMembers(q) {
    const res = await api('getMembersList', state.token, { status: 'ALL', q: q || '' });
    if (!res.ok) return;
    $('tbl-members').innerHTML = (res.members || []).map(m => `
      <tr>
        <td><b>${esc(m.memberId)}</b></td>
        <td>${esc(m.fullNameEn)}<br><small class="muted">${esc(m.fullNameKn)}</small></td>
        <td><span class="badge-chip ${m.citizenType === 'SENIOR_CITIZEN' ? 'badge-ok' : ''}">${esc(m.citizenType)}</span></td>
        <td>${esc(m.mobile)}</td>
        <td>${esc(m.village)}</td>
        <td>${esc(m.bankName)}<br><small class="muted">${esc(m.bankIfsc)}</small></td>
        <td><span class="badge-chip ${m.status === 'ACTIVE' ? 'badge-ok' : (m.status === 'REJECTED' ? 'badge-bad' : 'badge-warn')}">${esc(m.status)}</span></td>
      </tr>
    `).join('') || '<tr><td colspan="7" class="muted">No members found.</td></tr>';
  }

  async function loadPendingMembers() {
    const res = await api('getMembersList', state.token, { status: 'PENDING' });
    if (!res.ok) return;
    const tb = $('tbl-mem-pending');
    tb.innerHTML = (res.members || []).map(m => `
      <tr>
        <td><b>${esc(m.memberId)}</b></td>
        <td>${esc(m.fullNameEn)}<br><small>${esc(m.fullNameKn)}</small></td>
        <td>${esc(m.mobile)}<br><small>${esc(m.village)}</small></td>
        <td>${esc(m.bankName)} ${esc(m.bankAccountNo)}<br><small>${esc(m.bankIfsc)}</small></td>
        <td>${esc(m.nomineeName)} (${esc(m.nomineeRelation)})</td>
        <td><small>${esc(m.createdBy)}</small></td>
        <td>
          <button class="btn btn-sm btn-success" data-approve-mem="${esc(m.memberId)}">Approve</button>
          <button class="btn btn-sm btn-danger" data-reject-mem="${esc(m.memberId)}">Reject</button>
        </td>
      </tr>
    `).join('') || '<tr><td colspan="7" class="muted">No pending member approvals 🎉</td></tr>';

    tb.querySelectorAll('[data-approve-mem]').forEach(b => b.addEventListener('click', async () => {
      const r = await api('approveOrRejectMember', state.token, b.getAttribute('data-approve-mem'), 'APPROVED', 'Verified');
      if (!r.ok) return toast(r.error, 'err');
      toast('Member approved!', 'ok');
      loadPendingMembers();
    }));
    tb.querySelectorAll('[data-reject-mem]').forEach(b => b.addEventListener('click', async () => {
      const r = await api('approveOrRejectMember', state.token, b.getAttribute('data-reject-mem'), 'REJECTED', 'Rejected');
      if (!r.ok) return toast(r.error, 'err');
      toast('Member rejected.', 'ok');
      loadPendingMembers();
    }));
  }

  async function loadCashier() {
    const [sum, banks] = await Promise.all([
      api('getCashHandoverSummary', state.token),
      api('getBankAccounts', state.token)
    ]);
    if (sum.ok) {
      $('csh-summary').innerHTML = `
        <div class="side-row"><span>Cash With Agents</span><b>${inr(sum.cashWithAgent)}</b></div>
        <div class="side-row"><span>Cash With Taluk Cashier</span><b>${inr(sum.cashWithCashier)}</b></div>
        <div class="side-row"><span>Pending Receipts</span><b>${sum.pendingReceiptCount || 0}</b></div>
      `;
      const pl = $('csh-pending-list');
      pl.innerHTML = (sum.pendingHandovers || []).map(h => `
        <div class="side-row">
          <span><b>${esc(h.fromAgentName)}</b> • ${inr(h.amount)}</span>
          <button class="btn btn-sm btn-success" data-verify-hnd="${esc(h.handoverId)}">Receive</button>
        </div>
      `).join('') || '<div class="muted">No pending handovers.</div>';
      pl.querySelectorAll('[data-verify-hnd]').forEach(b => b.addEventListener('click', async () => {
        const r = await api('verifyCashHandover', state.token, b.getAttribute('data-verify-hnd'), 'RECEIVED');
        if (!r.ok) return toast(r.error, 'err');
        toast('Cash handover received!', 'ok');
        loadCashier();
      }));
    }
    if (banks.ok) {
      $('dep-bank').innerHTML = (banks.banks || []).map(b =>
        `<option value="${esc(b.bankId)}">${esc(b.bankName)} - ${esc(b.accountNo)} (${inr(b.currentBalance)})</option>`
      ).join('') || '<option value="">No banks added yet</option>';
    }
  }

  async function loadLoans() {
    const res = await api('getLoansList', state.token, {});
    if (!res.ok) return;
    const tb = $('tbl-loan-apps');
    tb.innerHTML = (res.applications || []).map(a => `
      <tr>
        <td><b>${esc(a.appNo)}</b></td>
        <td>${esc(a.memberName)}</td>
        <td>${inr(a.amountRequested)}</td>
        <td>${inr(a.estEmi)}</td>
        <td><span class="badge-chip badge-warn">${esc(a.stageStatus)}</span></td>
        <td>${!isAgentRole(state.user.role) && !['DISBURSED_BY_CHEQUE', 'REJECTED', 'PRESIDENT_APPROVED'].includes(a.stageStatus)
          ? `<button class="btn btn-sm btn-success" data-loan-app="${esc(a.appNo)}">Approve Next</button>` : '-'}</td>
      </tr>
    `).join('') || '<tr><td colspan="6" class="muted">No loan applications yet.</td></tr>';

    tb.querySelectorAll('[data-loan-app]').forEach(b => b.addEventListener('click', async () => {
      const r = await api('reviewLoanStage', state.token, b.getAttribute('data-loan-app'), 'APPROVED', 'Stage OK');
      if (!r.ok) return toast(r.error, 'err');
      toast('Updated to ' + r.stageStatus, 'ok');
      loadLoans();
    }));
  }

  async function loadCheques() {
    const res = await api('getChequeOutgoingQueue', state.token);
    if (!res.ok) return;
    const tb = $('tbl-cheques');
    tb.innerHTML = (res.queue || []).map(c => `
      <tr>
        <td><b>${esc(c.payoutId)}</b></td>
        <td>${esc(c.outgoingType)}</td>
        <td>${esc(c.payee)}</td>
        <td><b>${inr(c.amount)}</b></td>
        <td>${esc(c.paymentMode)}</td>
        <td>${esc(c.managerApproval)}</td>
        <td>${esc(c.presidentApproval)}</td>
        <td><span class="badge-chip ${c.finalStatus === 'PAID' ? 'badge-ok' : 'badge-warn'}">${esc(c.finalStatus)}</span></td>
        <td>
          ${c.finalStatus === 'AWAITING_MANAGER' || c.finalStatus === 'AWAITING_PRESIDENT'
            ? `<button class="btn btn-sm btn-success" data-chq-app="${esc(c.payoutId)}">Approve</button>` : ''}
          ${c.finalStatus === 'READY_TO_ISSUE'
            ? `<button class="btn btn-sm btn-primary" data-chq-pay="${esc(c.payoutId)}">Mark Paid</button>` : ''}
        </td>
      </tr>
    `).join('') || '<tr><td colspan="9" class="muted">No outgoing cheques queued.</td></tr>';

    tb.querySelectorAll('[data-chq-app]').forEach(b => b.addEventListener('click', async () => {
      const r = await api('approveChequeOutgoing', state.token, b.getAttribute('data-chq-app'), 'APPROVED', 'Approved');
      if (!r.ok) return toast(r.error, 'err');
      toast('Status: ' + r.finalStatus, 'ok');
      loadCheques();
    }));
    tb.querySelectorAll('[data-chq-pay]').forEach(b => b.addEventListener('click', async () => {
      const chqNo = prompt('Enter Cheque No / Bank UTR (Required):');
      if (!chqNo) return;
      const r = await api('markChequePaid', state.token, b.getAttribute('data-chq-pay'), chqNo, '', '');
      if (!r.ok) return toast(r.error, 'err');
      toast('Marked PAID via ' + chqNo, 'ok');
      loadCheques();
    }));
  }

  async function loadReport() {
    const res = await api('getFinancialReport', state.token, {});
    if (!res.ok) return toast(res.error, 'err');
    const bp = res.incomeByProduct || {};
    $('rep-body').innerHTML = `
      <div class="grid-3">
        <div class="kpi-card teal"><div class="kpi-val">${inr(res.totalApprovedIncome)}</div><div class="kpi-lbl">Approved Income</div></div>
        <div class="kpi-card"><div class="kpi-val">${inr(res.totalChequeOutgoing)}</div><div class="kpi-lbl">Cheque Outgoing</div></div>
        <div class="kpi-card"><div class="kpi-val">₹0</div><div class="kpi-lbl">Cash Outgoing (Blocked)</div></div>
      </div>
      <div class="side-list mt-12">
        <div class="side-row"><span>Pigmy</span><b>${inr(bp.PIGMY)}</b></div>
        <div class="side-row"><span>SB / RD / FD / Share</span><b>${inr(bp.SB)} / ${inr(bp.RD)} / ${inr(bp.FD)} / ${inr(bp.SHARE)}</b></div>
        <div class="side-row"><span>Cash In / UPI In</span><b>${inr(res.totalCashIn)} / ${inr(res.totalUpiIn)}</b></div>
        <div class="side-row"><span>Total Bank Balance</span><b>${inr(res.totalBankBalance)}</b></div>
      </div>
    `;
  }

  async function loadCommission() {
    const res = await api('getCommissionSettings', state.token);
    if (!res.ok) return;
    $('tbl-comm').innerHTML = (res.settings || []).map(c => `
      <tr data-pt="${esc(c.productType)}">
        <td><b>${esc(c.productType)}</b></td>
        <td><input class="cm-v" type="number" step="0.05" value="${esc(c.villageAgentPct)}" /></td>
        <td><input class="cm-p" type="number" step="0.05" value="${esc(c.panchayathAgentPct)}" /></td>
        <td><input class="cm-m" type="number" value="${esc(c.minAmount)}" /></td>
      </tr>
    `).join('');
  }

  /* ==========================================================================
   * 4. BOOT
   * ========================================================================== */

  async function boot() {
    bindLoginEvents();
    bindAppEvents();

    if (state.token) {
      const res = await api('verifySession', state.token);
      if (res && res.ok && res.user) {
        state.user = res.user;
        if (res.user.scope === 'GLOBAL_OWNER') enterOwnerConsole();
        else enterSocietyApp();
        return;
      }
      clearSession();
    }
    showScreen('login');
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
