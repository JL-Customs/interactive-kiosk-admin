// ─────────────────────────────────────────────────────────────
// Rebuilds the kiosk's printed estimate from a saved lead. Keep it matching the
// receipt in the kiosk's estimate.html (the #print-area styles and markup).
//
// Leads come from a public endpoint, so everything in one is escaped here.
// ─────────────────────────────────────────────────────────────
const RECEIPT_TAGLINE = 'Commercial Vehicle Upfitting';
const RECEIPT_CONTACT = '(317) 417-6240 &bull; jl-customs.com';

function buildReceiptHtml(lead) {
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = (n) => '$' + (Number(n) || 0).toLocaleString('en-US');
  const quote = lead.quote || {};

  const rows = (lead.items || []).map((item) => {
    const quantity = Math.max(1, Math.floor(Number(item.quantity)) || 1);
    const count = quantity > 1 ? ` &times; ${quantity}<div class="r-each">${money(item.price)} each</div>` : '';
    return `<tr><td class="r-item">${esc(item.label)}${count}</td><td class="r-part">${item.partNumber ? esc(item.partNumber) : '-'}</td><td class="r-price">${money(item.price * quantity)}</td></tr>`;
  }).join('');

  const date = new Date(quote.date || lead.createdAt);
  const dateStr = isNaN(date) ? '' : date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const number = quote.number
    ? `<span><span class="r-label">Estimate #&nbsp;</span><span class="r-val">${esc(quote.number)}</span></span>`
    : '<span></span>';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Estimate ${esc(quote.number)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    .r-brand { text-align: center; margin-bottom: 6px; }
    .r-brand img { width: 300px; height: auto; display: inline-block; }
    .r-tagline { text-align: center; font-size: 13px; letter-spacing: 3px; font-weight: 700; text-transform: uppercase; margin-top: 2px; }
    .r-rule { border: none; border-top: 3px solid #000; margin: 20px 0; }
    .r-rule-thin { border: none; border-top: 1px solid #000; margin: 14px 0; }
    .r-title { text-align: center; font-size: 30px; font-weight: 800; letter-spacing: 10px; text-indent: 10px; margin: 4px 0 18px; }
    .r-meta { display: flex; justify-content: space-between; font-size: 15px; margin-bottom: 4px; }
    .r-meta .r-label { font-weight: 700; text-transform: uppercase; letter-spacing: 1px; font-size: 12px; }
    .r-meta .r-val { font-weight: 700; }
    .r-block-label { font-size: 12px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; margin: 4px 0 6px; }
    .r-cust-name { font-size: 20px; font-weight: 800; line-height: 1.2; }
    .r-cust-line { font-size: 15px; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    thead th { font-size: 12px; letter-spacing: 1px; text-transform: uppercase; text-align: left; padding: 6px 0; border-bottom: 2px solid #000; }
    thead th.r-num { text-align: right; }
    tbody td { font-size: 16px; padding: 11px 0; border-bottom: 1px solid #000; vertical-align: top; }
    tbody td.r-item { font-weight: 700; padding-right: 12px; }
    tbody td .r-each { font-size: 13px; font-weight: 400; margin-top: 2px; }
    tbody td.r-part { font-size: 13px; white-space: nowrap; padding-right: 12px; font-family: "Courier New", monospace; letter-spacing: -0.3px; }
    tbody td.r-price { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .r-total { display: flex; justify-content: space-between; align-items: baseline; margin-top: 4px; padding-top: 14px; border-top: 3px solid #000; }
    .r-total .r-t-label { font-size: 17px; font-weight: 800; letter-spacing: 2px; text-transform: uppercase; }
    .r-total .r-t-val { font-size: 30px; font-weight: 800; font-variant-numeric: tabular-nums; }
    .r-foot { margin-top: 26px; text-align: center; font-size: 13px; line-height: 1.7; }
    .r-foot .r-disc { font-weight: 700; }
    .r-foot .r-thanks { font-size: 17px; font-weight: 800; letter-spacing: 1px; margin: 14px 0 8px; }
    .r-foot .r-contact { font-size: 14px; }
    .r-tear { margin-top: 22px; border-top: 2px dashed #000; padding-top: 8px; text-align: center; font-size: 11px; letter-spacing: 4px; }

    body { background: #8a8f98; padding: 24px; }
    .paper { width: 772px; margin: 0 auto; padding: 34px 40px 44px; background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif; box-shadow: 0 2px 14px rgba(0, 0, 0, 0.35); }
    tr, .r-total, .r-foot { break-inside: avoid; }
    @media print {
      body { background: #fff; padding: 0; }
      .paper { width: auto; padding: 0; box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="paper">
    <div class="r-brand"><img src="${RECEIPT_LOGO}" alt="JL Customs"></div>
    <div class="r-tagline">${RECEIPT_TAGLINE}</div>
    <hr class="r-rule">
    <div class="r-title">ESTIMATE</div>
    <div class="r-meta">
      ${number}
      <span><span class="r-label">Date&nbsp;</span><span class="r-val">${dateStr}</span></span>
    </div>
    <hr class="r-rule-thin">
    <div class="r-block-label">Prepared For</div>
    <div class="r-cust-name">${esc(lead.name)}</div>
    <div class="r-cust-line">${esc(lead.phone)}</div>
    ${quote.vehicle ? `<div class="r-cust-line">${esc(quote.vehicle)}</div>` : ''}
    <table>
      <thead><tr><th class="r-item">Item</th><th class="r-part">Part #</th><th class="r-num">Price</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <div class="r-total"><span class="r-t-label">Estimated Total</span><span class="r-t-val">${money(lead.total)}</span></div>
    <div class="r-foot">
      <div class="r-disc">This is an estimate, not a final invoice.</div>
      <div>Pricing valid for 30 days. Final quote confirmed at drop-off.</div>
      <div class="r-thanks">Thank you for choosing JL Customs</div>
      <div class="r-contact">${RECEIPT_CONTACT}</div>
    </div>
  </div>
</body>
</html>`;
}
