/**
 * ============================================================================
 * Sahakara ERP v6.1 (Menu 4 of 7 — Print, WhatsApp & Certificate Engine)
 * File: app-print.js (Self-Contained Modular File)
 *
 * SECTIONS INDEX (Ctrl+F to jump directly):
 *   - SECTION 4.0 : Helpers & Popup Print Window
 *   - SUBMENU 4.1 : 58mm Thermal Receipt Print  (KT_V6_PRINT_RECEIPT_58)
 *   - SUBMENU 4.2 : WhatsApp Receipt Share      (KT_V6_SHARE_WHATSAPP)
 *   - SUBMENU 4.3 : 297x140mm Share / FD Bond   (KT_V6_PRINT_CERT_297x140)
 *   - SUBMENU 4.4 : Auto-Attach Print/WA Buttons on Dashboard Recent Receipts
 * ============================================================================
 */
(function () {
  'use strict';

  /* ==========================================================================
   * SECTION 4.0: HELPERS & POPUP PRINT WINDOW
   * ========================================================================== */

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const inr = (v) => '₹' + (parseFloat(v) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

  function getSocietyHeader() {
    const h = $('hdr-society');
    return h ? h.textContent.trim() : 'Sahakara Co-Op Society';
  }

  function openPrintHtml(html, title) {
    const w = window.open('', '_blank', 'width=820,height=640');
    if (!w) {
      alert('Please allow popups for printing receipts.');
      return;
    }
    w.document.open();
    w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title || 'Print')}</title>${html}</html>`);
    w.document.close();
  }

  /* ==========================================================================
   * SUBMENU 4.1: 58mm THERMAL RECEIPT PRINT
   * ========================================================================== */

  window.KT_V6_PRINT_RECEIPT_58 = function (rcp) {
    rcp = rcp || {};
    const soc = getSocietyHeader();
    const html = `
      <style>
        @page { size: 58mm auto; margin: 2mm; }
        body { font-family: monospace; font-size: 11px; margin: 0; width: 54mm; color: #000; }
        .c { text-align: center; }
        .b { font-weight: bold; }
        .hr { border-top: 1px dashed #000; margin: 4px 0; }
        .row { display: flex; justify-content: space-between; margin: 2px 0; }
        @media print { .no-print { display: none; } }
      </style></head><body>
        <div class="c b" style="font-size:12px;">${esc(soc)}</div>
        <div class="c" style="font-size:10px;">Collection Receipt</div>
        <div class="hr"></div>
        <div class="row"><span>Receipt:</span><span class="b">${esc(rcp.receiptNo || '-')}</span></div>
        <div class="row"><span>Date:</span><span>${esc(rcp.date || '')} ${esc(rcp.time || '')}</span></div>
        <div class="row"><span>Type:</span><span class="b">${esc(rcp.productType || '-')}</span></div>
        <div class="row"><span>Member:</span><span>${esc(rcp.memberName || '-')}</span></div>
        <div class="row"><span>Mode:</span><span>${esc(rcp.mode || 'CASH')}</span></div>
        <div class="row"><span>Status:</span><span>${esc(rcp.approvalStatus || 'PENDING')}</span></div>
        <div class="hr"></div>
        <div class="row b" style="font-size:13px;"><span>AMOUNT:</span><span>${inr(rcp.amount)}</span></div>
        <div class="hr"></div>
        <div class="c" style="font-size:9.5px;margin-top:4px;">Thank you! • Cash goes via Taluk Cashier</div>
        <div class="c no-print" style="margin-top:10px;">
          <button onclick="window.print()" style="padding:6px 14px;font-weight:bold;">Print 58mm</button>
        </div>
      </body>`;
    openPrintHtml(html, 'Receipt ' + (rcp.receiptNo || ''));
  };

  /* ==========================================================================
   * SUBMENU 4.2: WHATSAPP RECEIPT SHARE
   * ========================================================================== */

  window.KT_V6_SHARE_WHATSAPP = function (rcp, mobile) {
    rcp = rcp || {};
    const soc = getSocietyHeader();
    const text =
      `*${soc}*\n` +
      `Receipt: ${rcp.receiptNo || '-'}\n` +
      `Date: ${rcp.date || ''}\n` +
      `Member: ${rcp.memberName || '-'}\n` +
      `Type: ${rcp.productType || '-'}\n` +
      `Amount: ${inr(rcp.amount)} (${rcp.mode || 'CASH'})\n` +
      `Status: ${rcp.approvalStatus || 'PENDING'}\n\n` +
      `Thank you!`;
    const cleanMob = String(mobile || '').replace(/\D/g, '');
    const prefix = cleanMob.length === 10 ? '91' + cleanMob : cleanMob;
    const url = 'https://wa.me/' + prefix + '?text=' + encodeURIComponent(text);
    window.open(url, '_blank');
  };

  /* ==========================================================================
   * SUBMENU 4.3: 297×140mm SHARE CERTIFICATE / FD BOND ENGINE
   * ========================================================================== */

  window.KT_V6_PRINT_CERT_297x140 = function (cert) {
    cert = cert || {};
    const soc = getSocietyHeader();
    const isFd = String(cert.type || 'FD').toUpperCase() === 'FD';
    const title = isFd ? 'FIXED DEPOSIT BOND' : 'SHARE CERTIFICATE';
    const html = `
      <style>
        @page { size: 297mm 140mm landscape; margin: 0; }
        body { margin: 0; font-family: Georgia, serif; background: #fff; color: #0f172a; }
        .sheet {
          width: 297mm; height: 140mm; box-sizing: border-box;
          padding: 12mm 16mm; border: 3px double #0f766e; position: relative;
        }
        .hdr { text-align: center; border-bottom: 2px solid #ea580c; padding-bottom: 4mm; }
        .hdr h1 { margin: 0; font-size: 20px; color: #0f172a; }
        .hdr h2 { margin: 2mm 0 0; font-size: 14px; color: #ea580c; letter-spacing: 2px; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm 14mm; margin-top: 8mm; font-size: 13px; }
        .line { border-bottom: 1px dotted #475569; padding-bottom: 2px; }
        .sigs { position: absolute; left: 16mm; right: 16mm; bottom: 10mm; display: flex; justify-content: space-between; font-size: 12px; }
        @media print { .no-print { display: none; } }
      </style></head><body>
        <div class="sheet">
          <div class="hdr">
            <h1>${esc(soc)}</h1>
            <h2>${title}</h2>
          </div>
          <div class="grid">
            <div class="line"><b>Certificate No:</b> ${esc(cert.certNo || '-')}</div>
            <div class="line"><b>Issue Date:</b> ${esc(cert.issueDate || '-')}</div>
            <div class="line"><b>Member Name:</b> ${esc(cert.memberName || '-')} (${esc(cert.memberId || '')})</div>
            <div class="line"><b>${isFd ? 'Deposit Amount' : 'Total Share Value'}:</b> <b>${inr(cert.amount)}</b></div>
            ${isFd
              ? `<div class="line"><b>Maturity Date:</b> ${esc(cert.maturityDate || '-')}</div>
                 <div class="line"><b>Rate / Maturity Amt:</b> ${esc(cert.rate || '')}% • <b>${inr(cert.maturityAmount)}</b></div>`
              : `<div class="line"><b>No. of Shares:</b> ${esc(cert.numShares || '-')}</div>
                 <div class="line"><b>Face Value:</b> ${inr(cert.faceValue || 100)}</div>`}
          </div>
          <div class="sigs">
            <span>Prepared By</span>
            <span>Manager</span>
            <span>President</span>
          </div>
        </div>
        <div class="no-print" style="text-align:center;padding:12px;">
          <button onclick="window.print()" style="padding:8px 20px;font-weight:bold;">Print 297×140mm Certificate</button>
        </div>
      </body>`;
    openPrintHtml(html, title + ' ' + (cert.certNo || ''));
  };

  /* ==========================================================================
   * SUBMENU 4.4: AUTO-ATTACH PRINT & WHATSAPP ON RECENT RECEIPTS TABLE
   * ========================================================================== */

  function enhanceRecentReceiptsTable() {
    const tb = $('tbl-recent-rcp');
    if (!tb) return;

    const addButtons = () => {
      tb.querySelectorAll('tr').forEach(tr => {
        if (tr.getAttribute('data-prt-added')) return;
        const tds = tr.querySelectorAll('td');
        if (tds.length < 7) return;
        tr.setAttribute('data-prt-added', '1');

        const rcp = {
          receiptNo: tds[0].textContent.trim(),
          date: tds[1].textContent.trim(),
          productType: tds[2].textContent.trim(),
          memberName: tds[3].textContent.trim(),
          mode: tds[4].textContent.trim(),
          amount: tds[5].textContent.replace(/[^\d.]/g, ''),
          approvalStatus: tds[6].textContent.trim()
        };

        const actWrap = document.createElement('span');
        actWrap.style.cssText = 'margin-left:6px;white-space:nowrap;';
        const pBtn = document.createElement('button');
        pBtn.type = 'button';
        pBtn.className = 'btn btn-sm btn-outline';
        pBtn.textContent = '🖨️';
        pBtn.title = 'Print 58mm Receipt';
        pBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          window.KT_V6_PRINT_RECEIPT_58(rcp);
        });

        const wBtn = document.createElement('button');
        wBtn.type = 'button';
        wBtn.className = 'btn btn-sm btn-success';
        wBtn.style.marginLeft = '4px';
        wBtn.textContent = 'WA';
        wBtn.title = 'Share on WhatsApp';
        wBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          window.KT_V6_SHARE_WHATSAPP(rcp, '');
        });

        actWrap.appendChild(pBtn);
        actWrap.appendChild(wBtn);
        tds[6].appendChild(actWrap);
      });
    };

    const obs = new MutationObserver(addButtons);
    obs.observe(tb, { childList: true });
    addButtons();
  }

  document.addEventListener('DOMContentLoaded', enhanceRecentReceiptsTable);
})();
