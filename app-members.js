/**
 * ============================================================================
 * Sahakara ERP v6.1 (Menu 3 of 7 — Members & KYC Enhanced)
 * File: app-members.js (Self-Contained Modular Enhancement)
 *
 * SECTIONS INDEX (Ctrl+F to jump directly):
 *   - SECTION 3.0 : Helpers & Cache
 *   - SUBMENU 3.1 : Universal Searchable Member Picker Modal (1-Tap Pick)
 *   - SUBMENU 3.2 : Auto-Attach 🔍 Pickers on Income / Accounts / Loans Inputs
 *   - SUBMENU 3.3 : E-Sahakara Member Full Profile / KYC Preview Modal
 * ============================================================================
 */
(function () {
  'use strict';

  /* ==========================================================================
   * SECTION 3.0: HELPERS & CACHE
   * ========================================================================== */

  const TOKEN_KEY = 'kt_v6_session_token';
  const API_URL = () => window.KT_V6_API_URL || '';
  const getToken = () => localStorage.getItem(TOKEN_KEY) || '';
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  let memCache = [];
  let pickerCallback = null;

  async function api(action, ...args) {
    const res = await fetch(API_URL(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, args })
    });
    return await res.json();
  }

  async function ensureMembersLoaded(force) {
    if (!force && memCache.length > 0) return memCache;
    const res = await api('getMembersList', getToken(), { status: 'ALL', q: '' });
    if (res && res.ok) memCache = res.members || [];
    return memCache;
  }

  /* ==========================================================================
   * SUBMENU 3.1: UNIVERSAL SEARCHABLE MEMBER PICKER MODAL
   * ========================================================================== */

  function injectModals() {
    if ($('kt-mem-picker-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'kt-mem-picker-modal';
    modal.className = 'hidden';
    modal.style.cssText =
      'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9998;' +
      'display:flex;align-items:center;justify-content:center;padding:14px;';
    modal.innerHTML = `
      <div class="card" style="width:100%;max-width:520px;max-height:82vh;display:flex;flex-direction:column;">
        <div class="card-head">
          <h3 style="margin:0;">🔍 Select Member</h3>
          <button type="button" id="kt-mp-close" class="btn btn-sm btn-outline">✕</button>
        </div>
        <input id="kt-mp-search" placeholder="Search Name / ಕನ್ನಡ / Mobile / Village / ID..." />
        <div id="kt-mp-list" class="side-list mt-12" style="overflow-y:auto;flex:1;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    $('kt-mp-close').addEventListener('click', () => modal.classList.add('hidden'));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
    $('kt-mp-search').addEventListener('input', () => renderPickerList($('kt-mp-search').value));

    // Profile Modal
    const prof = document.createElement('div');
    prof.id = 'kt-mem-profile-modal';
    prof.className = 'hidden';
    prof.style.cssText =
      'position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9998;' +
      'display:flex;align-items:center;justify-content:center;padding:14px;';
    prof.innerHTML = `
      <div class="card" style="width:100%;max-width:600px;max-height:86vh;overflow-y:auto;">
        <div class="card-head">
          <h3 style="margin:0;">Member KYC Profile</h3>
          <button type="button" id="kt-prof-close" class="btn btn-sm btn-outline">Close</button>
        </div>
        <div id="kt-prof-body"></div>
      </div>
    `;
    document.body.appendChild(prof);
    $('kt-prof-close').addEventListener('click', () => prof.classList.add('hidden'));
    prof.addEventListener('click', (e) => {
      if (e.target === prof) prof.classList.add('hidden');
    });
  }

  function renderPickerList(query) {
    const q = String(query || '').trim().toLowerCase();
    const list = memCache.filter(m => {
      if (!q) return true;
      return [m.memberId, m.fullNameEn, m.fullNameKn, m.mobile, m.village].join(' ').toLowerCase().indexOf(q) !== -1;
    }).slice(0, 40);

    const box = $('kt-mp-list');
    box.innerHTML = list.map(m => `
      <button type="button" class="side-row" style="width:100%;border:1px solid #e2e8f0;cursor:pointer;text-align:left;"
        data-pick-id="${esc(m.memberId)}">
        <span>
          <b>${esc(m.fullNameEn)}</b> <small class="muted">(${esc(m.memberId)})</small><br>
          <small class="muted">${esc(m.fullNameKn)} ${m.mobile ? '• ' + esc(m.mobile) : ''} ${m.village ? '• ' + esc(m.village) : ''}</small>
        </span>
        <span class="badge-chip ${m.status === 'ACTIVE' ? 'badge-ok' : 'badge-warn'}">${esc(m.status)}</span>
      </button>
    `).join('') || '<div class="muted">No matching members found.</div>';

    box.querySelectorAll('[data-pick-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const mid = btn.getAttribute('data-pick-id');
        const mem = memCache.find(x => x.memberId === mid);
        $('kt-mem-picker-modal').classList.add('hidden');
        if (pickerCallback && mem) pickerCallback(mem);
      });
    });
  }

  window.KT_V6_OPEN_MEMBER_PICKER = async function (onPick) {
    injectModals();
    pickerCallback = onPick;
    $('kt-mem-picker-modal').classList.remove('hidden');
    $('kt-mp-search').value = '';
    $('kt-mp-list').innerHTML = '<div class="muted">Loading members...</div>';
    await ensureMembersLoaded(true);
    renderPickerList('');
    $('kt-mp-search').focus();
  };

  /* ==========================================================================
   * SUBMENU 3.2: AUTO-ATTACH 🔍 PICKERS ON INCOME / ACCOUNTS / LOANS INPUTS
   * ========================================================================== */

  function attachPickerToInput(inputId) {
    const inp = $(inputId);
    if (!inp || inp.getAttribute('data-picker-attached')) return;
    inp.setAttribute('data-picker-attached', '1');

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;gap:6px;align-items:center;';
    inp.parentNode.insertBefore(wrap, inp);
    wrap.appendChild(inp);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-sm btn-outline';
    btn.style.cssText = 'flex-shrink:0;padding:9px 11px;';
    btn.title = 'Search & Select Member';
    btn.textContent = '🔍';
    btn.addEventListener('click', () => {
      window.KT_V6_OPEN_MEMBER_PICKER((mem) => {
        inp.value = mem.memberId;
        inp.dispatchEvent(new Event('change'));
      });
    });
    wrap.appendChild(btn);
  }

  /* ==========================================================================
   * SUBMENU 3.3: E-SAHAKARA FULL MEMBER KYC PROFILE MODAL
   * ========================================================================== */

  window.KT_V6_VIEW_MEMBER = async function (memberId) {
    injectModals();
    $('kt-mem-profile-modal').classList.remove('hidden');
    $('kt-prof-body').innerHTML = '<div class="muted">Loading profile...</div>';
    const res = await api('getMemberDetails', getToken(), memberId);
    if (!res.ok) {
      $('kt-prof-body').innerHTML = `<div class="alert-danger-bar">${esc(res.error)}</div>`;
      return;
    }
    const m = res.member;
    $('kt-prof-body').innerHTML = `
      <div class="info-pill">
        <b>${esc(m.Full_Name_EN)}</b> (${esc(m.Member_ID)}) &nbsp;
        <span class="badge-chip ${m.Status === 'ACTIVE' ? 'badge-ok' : 'badge-warn'}">${esc(m.Status)}</span>
        <span class="badge-chip">${esc(m.Citizen_Type)}</span><br>
        ${esc(m.Full_Name_KN || '')}
      </div>
      <div class="grid-2 mt-12">
        <div class="side-list">
          <h4 class="form-sec">Personal &amp; KYC</h4>
          <div class="side-row"><span>Mobile</span><b>${esc(m.Mobile)}</b></div>
          <div class="side-row"><span>DOB</span><b>${esc(m.DOB || '-')}</b></div>
          <div class="side-row"><span>Aadhaar</span><b>${esc(m.Aadhaar || '-')}</b></div>
          <div class="side-row"><span>PAN</span><b>${esc(m.PAN || '-')}</b></div>
          <div class="side-row"><span>Village / Taluk</span><b>${esc(m.Village)} / ${esc(m.Taluk)}</b></div>
        </div>
        <div class="side-list">
          <h4 class="form-sec">Bank &amp; Nominee</h4>
          <div class="side-row"><span>Bank</span><b>${esc(m.Bank_Name || '-')}</b></div>
          <div class="side-row"><span>Account No</span><b>${esc(m.Bank_Account_No || '-')}</b></div>
          <div class="side-row"><span>IFSC</span><b>${esc(m.Bank_IFSC || '-')}</b></div>
          <div class="side-row"><span>Nominee</span><b>${esc(m.Nominee_Name || '-')} (${esc(m.Nominee_Relation || '-')})</b></div>
          <div class="side-row"><span>Approved By</span><b>${esc(m.Approved_By || 'Pending')}</b></div>
        </div>
      </div>
    `;
  };

  function bindTableRowProfileClick() {
    const tb = $('tbl-members');
    if (!tb || tb.getAttribute('data-prof-bound')) return;
    tb.setAttribute('data-prof-bound', '1');
    tb.style.cursor = 'pointer';
    tb.addEventListener('click', (e) => {
      const tr = e.target.closest('tr');
      if (!tr) return;
      const b = tr.querySelector('td b');
      if (b && b.textContent.trim().startsWith('MEM')) {
        window.KT_V6_VIEW_MEMBER(b.textContent.trim());
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectModals();
    attachPickerToInput('inc-mem');
    attachPickerToInput('oa-mem');
    attachPickerToInput('ln-mem');
    bindTableRowProfileClick();
  });
})();
