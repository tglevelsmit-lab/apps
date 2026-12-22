import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Business, Invoice, InvoiceLine, displayDate } from './db';
import { amountInWords, computeInvoice, formatINR, stateName } from './gst';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

export function invoiceHtml(b: Business, inv: Invoice, lines: InvoiceLine[]): string {
  const totals = computeInvoice(lines, inv.interState === 1, inv.taxEnabled === 1);
  const showTax = inv.taxEnabled === 1;
  const inter = inv.interState === 1;
  const title = showTax ? 'TAX INVOICE' : 'INVOICE';

  const rows = totals.lines
    .map((l, i) => {
      const src = lines[i];
      const taxCols = showTax
        ? inter
          ? `<td class="r">${l.gstRate}%</td><td class="r">${formatINR(l.igst)}</td>`
          : `<td class="r">${l.gstRate}%</td><td class="r">${formatINR(l.cgst + l.sgst)}</td>`
        : '';
      return `<tr>
        <td>${i + 1}</td>
        <td>${esc(src.name)}</td>
        ${showTax ? `<td>${esc(src.hsn)}</td>` : ''}
        <td class="r">${l.qty} ${esc(src.unit)}</td>
        <td class="r">${formatINR(l.rate)}</td>
        <td class="r">${formatINR(l.taxable)}</td>
        ${taxCols}
        <td class="r">${formatINR(l.total)}</td>
      </tr>`;
    })
    .join('');

  const taxHead = showTax
    ? `<th>HSN/SAC</th>`
    : '';
  const taxHead2 = showTax ? `<th class="r">GST</th><th class="r">${inter ? 'IGST' : 'CGST+SGST'}</th>` : '';

  const summary = [
    ['Taxable value', formatINR(totals.taxable)],
    ...(showTax && !inter
      ? [
          ['CGST', formatINR(totals.cgst)],
          ['SGST', formatINR(totals.sgst)],
        ]
      : []),
    ...(showTax && inter ? [['IGST', formatINR(totals.igst)]] : []),
    ...(totals.roundOff !== 0 ? [['Round off', formatINR(totals.roundOff)]] : []),
  ]
    .map(([k, v]) => `<tr><td>${k}</td><td class="r">${v}</td></tr>`)
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<style>
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, sans-serif; color: #1f2937; font-size: 11px; margin: 24px; }
  h1 { font-size: 18px; margin: 0; color: #0f766e; }
  .top { display: flex; justify-content: space-between; border-bottom: 2px solid #0f766e; padding-bottom: 10px; }
  .muted { color: #6b7280; }
  .box { display: flex; justify-content: space-between; margin: 14px 0; gap: 16px; }
  .box > div { flex: 1; }
  .label { font-size: 10px; text-transform: uppercase; color: #6b7280; margin-bottom: 4px; letter-spacing: .5px; }
  table { width: 100%; border-collapse: collapse; }
  .items th { background: #f0fdfa; text-align: left; padding: 6px; border-bottom: 1px solid #99f6e4; font-size: 10px; }
  .items td { padding: 6px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
  .r { text-align: right; }
  .sum { width: 45%; margin-left: auto; margin-top: 10px; }
  .sum td { padding: 4px 6px; }
  .grand td { font-weight: bold; font-size: 13px; border-top: 2px solid #0f766e; padding-top: 8px; }
  .words { margin-top: 10px; font-style: italic; }
  .foot { margin-top: 24px; display: flex; justify-content: space-between; gap: 16px; }
  .sign { text-align: right; margin-top: 40px; }
  .paid { color: #15803d; font-weight: bold; border: 2px solid #15803d; padding: 2px 8px; display: inline-block; margin-top: 6px; }
</style></head><body>
  <div class="top">
    <div>
      <h1>${esc(b.name)}</h1>
      <div>${esc(b.address)}</div>
      <div>${b.stateCode ? esc(stateName(b.stateCode)) + ' (' + b.stateCode + ')' : ''}</div>
      ${b.gstin ? `<div><b>GSTIN:</b> ${esc(b.gstin)}</div>` : ''}
      ${b.phone ? `<div>Phone: ${esc(b.phone)}</div>` : ''}
      ${b.email ? `<div>Email: ${esc(b.email)}</div>` : ''}
    </div>
    <div class="r">
      <h1>${title}</h1>
      <div><b>No:</b> ${esc(inv.number)}</div>
      <div><b>Date:</b> ${displayDate(inv.date)}</div>
      ${inv.dueDate ? `<div><b>Due:</b> ${displayDate(inv.dueDate)}</div>` : ''}
      ${inv.paid ? '<div class="paid">PAID</div>' : ''}
    </div>
  </div>
  <div class="box">
    <div>
      <div class="label">Bill to</div>
      <div><b>${esc(inv.customerName)}</b></div>
      <div>${esc(inv.customerAddress)}</div>
      ${inv.customerGstin ? `<div>GSTIN: ${esc(inv.customerGstin)}</div>` : ''}
      ${inv.customerPhone ? `<div>Phone: ${esc(inv.customerPhone)}</div>` : ''}
    </div>
    <div class="r">
      ${showTax ? `<div class="label">Place of supply</div><div>${esc(stateName(inv.customerState || b.stateCode))}</div>` : ''}
    </div>
  </div>
  <table class="items">
    <thead><tr>
      <th>#</th><th>Item</th>${taxHead}<th class="r">Qty</th><th class="r">Rate</th>
      <th class="r">Taxable</th>${taxHead2}<th class="r">Amount</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <table class="sum">
    ${summary}
    <tr class="grand"><td>Total</td><td class="r">${formatINR(totals.grandTotal)}</td></tr>
  </table>
  <div class="words">${amountInWords(totals.grandTotal)}</div>
  ${inv.notes ? `<div style="margin-top:10px"><b>Notes:</b> ${esc(inv.notes)}</div>` : ''}
  <div class="foot">
    <div>
      ${b.bankDetails ? `<div class="label">Bank details</div><div>${esc(b.bankDetails)}</div>` : ''}
      ${b.upiId ? `<div style="margin-top:6px"><b>UPI:</b> ${esc(b.upiId)}</div>` : ''}
      ${b.terms ? `<div class="label" style="margin-top:10px">Terms</div><div class="muted">${esc(b.terms)}</div>` : ''}
    </div>
    <div class="sign">For <b>${esc(b.name)}</b><br/><br/><br/>Authorised Signatory</div>
  </div>
</body></html>`;
}

export async function shareInvoicePdf(b: Business, inv: Invoice, lines: InvoiceLine[]): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html: invoiceHtml(b, inv, lines) });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Invoice ${inv.number}`,
      UTI: 'com.adobe.pdf',
    });
  }
}

export async function printInvoice(b: Business, inv: Invoice, lines: InvoiceLine[]): Promise<void> {
  await Print.printAsync({ html: invoiceHtml(b, inv, lines) });
}
