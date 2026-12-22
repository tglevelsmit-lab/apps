// Pure GST helpers: no React Native imports, so they can be unit-tested with Node.

// GST slabs after the September 2025 rationalisation (0, 5, 18, 40),
// plus the special 0.25% and 3% rates. Users can still type any rate.
export const GST_RATES = [0, 0.25, 3, 5, 18, 40];

export const STATES: { code: string; name: string }[] = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman and Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
];

export function stateName(code: string): string {
  return STATES.find((s) => s.code === code)?.name ?? '';
}

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export function isValidGstin(gstin: string): boolean {
  return GSTIN_RE.test(gstin.trim().toUpperCase());
}

/** State code from the first two digits of a valid GSTIN, else ''. */
export function stateFromGstin(gstin: string): string {
  const g = gstin.trim().toUpperCase();
  if (!isValidGstin(g)) return '';
  const code = g.slice(0, 2);
  return STATES.some((s) => s.code === code) ? code : '';
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export interface LineInput {
  qty: number;
  rate: number; // price per unit, excluding GST
  gstRate: number; // percent
}

export interface LineResult extends LineInput {
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export interface InvoiceTotals {
  lines: LineResult[];
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  beforeRound: number;
  roundOff: number;
  grandTotal: number;
}

/**
 * Computes an invoice.
 * - interState: true -> IGST; false -> CGST + SGST split equally.
 * - taxEnabled: false for businesses without a GSTIN (no tax charged).
 * Grand total is rounded to the nearest rupee with a round-off line.
 */
export function computeInvoice(
  inputs: LineInput[],
  interState: boolean,
  taxEnabled = true,
): InvoiceTotals {
  const lines: LineResult[] = inputs.map((l) => {
    const taxable = round2(l.qty * l.rate);
    const tax = taxEnabled ? round2((taxable * l.gstRate) / 100) : 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    if (interState) {
      igst = tax;
    } else {
      cgst = round2(tax / 2);
      sgst = round2(tax - cgst);
    }
    return { ...l, taxable, cgst, sgst, igst, total: round2(taxable + cgst + sgst + igst) };
  });
  const sum = (k: 'taxable' | 'cgst' | 'sgst' | 'igst') =>
    round2(lines.reduce((a, l) => a + l[k], 0));
  const taxable = sum('taxable');
  const cgst = sum('cgst');
  const sgst = sum('sgst');
  const igst = sum('igst');
  const beforeRound = round2(taxable + cgst + sgst + igst);
  const grandTotal = Math.round(beforeRound);
  return {
    lines,
    taxable,
    cgst,
    sgst,
    igst,
    beforeRound,
    roundOff: round2(grandTotal - beforeRound),
    grandTotal,
  };
}

export function formatINR(n: number): string {
  const neg = n < 0;
  const [int, dec] = Math.abs(n).toFixed(2).split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3);
  const grouped = rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3;
  return `${neg ? '-' : ''}₹${grouped}.${dec}`;
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n: number): string {
  if (n < 20) return ONES[n];
  return (TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '')).trim();
}

function threeDigits(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? ONES[h] + ' Hundred' : '', r ? twoDigits(r) : ''].filter(Boolean).join(' ');
}

/** Indian numbering words, e.g. 125000 -> "One Lakh Twenty Five Thousand". */
export function numberToWordsIN(num: number): string {
  let n = Math.floor(Math.abs(num));
  if (n === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(numberToWordsIN(crore) + ' Crore');
  if (lakh) parts.push(twoDigits(lakh) + ' Lakh');
  if (thousand) parts.push(twoDigits(thousand) + ' Thousand');
  if (n) parts.push(threeDigits(n));
  return parts.join(' ');
}

export function amountInWords(amount: number): string {
  const rupees = Math.floor(Math.abs(amount));
  const paise = Math.round((Math.abs(amount) - rupees) * 100);
  let s = `Rupees ${numberToWordsIN(rupees)}`;
  if (paise) s += ` and ${twoDigits(paise)} Paise`;
  return s + ' Only';
}
