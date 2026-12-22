import { openDatabaseSync } from 'expo-sqlite';

export const db = openDatabaseSync('gstbilling.db');

export interface Business {
  name: string;
  gstin: string;
  address: string;
  stateCode: string;
  phone: string;
  email: string;
  upiId: string;
  invoicePrefix: string;
  nextNumber: number;
  terms: string;
  bankDetails: string;
}

export interface Customer {
  id: number;
  name: string;
  gstin: string;
  phone: string;
  address: string;
  stateCode: string;
}

export interface Item {
  id: number;
  name: string;
  hsn: string;
  unit: string;
  rate: number;
  gstRate: number;
}

export interface InvoiceLine {
  id?: number;
  name: string;
  hsn: string;
  unit: string;
  qty: number;
  rate: number;
  gstRate: number;
}

export interface Invoice {
  id: number;
  number: string;
  date: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD or ''
  customerId: number | null;
  customerName: string;
  customerGstin: string;
  customerPhone: string;
  customerAddress: string;
  customerState: string;
  interState: number; // 0/1
  taxEnabled: number; // 0/1
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  roundOff: number;
  total: number;
  paid: number; // 0/1
  paidDate: string;
  notes: string;
  createdAt: string;
}

export function initDb(): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS business (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL DEFAULT '',
      gstin TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      stateCode TEXT NOT NULL DEFAULT '27',
      phone TEXT NOT NULL DEFAULT '',
      email TEXT NOT NULL DEFAULT '',
      upiId TEXT NOT NULL DEFAULT '',
      invoicePrefix TEXT NOT NULL DEFAULT 'INV-',
      nextNumber INTEGER NOT NULL DEFAULT 1,
      terms TEXT NOT NULL DEFAULT '',
      bankDetails TEXT NOT NULL DEFAULT ''
    );
    INSERT OR IGNORE INTO business (id) VALUES (1);
    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      gstin TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      stateCode TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      hsn TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT 'pcs',
      rate REAL NOT NULL DEFAULT 0,
      gstRate REAL NOT NULL DEFAULT 18
    );
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number TEXT NOT NULL,
      date TEXT NOT NULL,
      dueDate TEXT NOT NULL DEFAULT '',
      customerId INTEGER,
      customerName TEXT NOT NULL,
      customerGstin TEXT NOT NULL DEFAULT '',
      customerPhone TEXT NOT NULL DEFAULT '',
      customerAddress TEXT NOT NULL DEFAULT '',
      customerState TEXT NOT NULL DEFAULT '',
      interState INTEGER NOT NULL DEFAULT 0,
      taxEnabled INTEGER NOT NULL DEFAULT 1,
      taxable REAL NOT NULL DEFAULT 0,
      cgst REAL NOT NULL DEFAULT 0,
      sgst REAL NOT NULL DEFAULT 0,
      igst REAL NOT NULL DEFAULT 0,
      roundOff REAL NOT NULL DEFAULT 0,
      total REAL NOT NULL DEFAULT 0,
      paid INTEGER NOT NULL DEFAULT 0,
      paidDate TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS invoice_lines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoiceId INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      hsn TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT 'pcs',
      qty REAL NOT NULL,
      rate REAL NOT NULL,
      gstRate REAL NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_lines_invoice ON invoice_lines(invoiceId);
    CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(date);
  `);
}

// ---------- Business ----------
export function getBusiness(): Business {
  return db.getFirstSync<Business>('SELECT * FROM business WHERE id = 1')!;
}

export function saveBusiness(b: Business): void {
  db.runSync(
    `UPDATE business SET name=?, gstin=?, address=?, stateCode=?, phone=?, email=?, upiId=?,
     invoicePrefix=?, nextNumber=?, terms=?, bankDetails=? WHERE id = 1`,
    b.name, b.gstin.toUpperCase(), b.address, b.stateCode, b.phone, b.email, b.upiId,
    b.invoicePrefix, b.nextNumber, b.terms, b.bankDetails,
  );
}

export function isBusinessSetUp(): boolean {
  return getBusiness().name.trim().length > 0;
}

// ---------- Customers ----------
export function listCustomers(search = ''): Customer[] {
  return db.getAllSync<Customer>(
    'SELECT * FROM customers WHERE name LIKE ? OR phone LIKE ? ORDER BY name COLLATE NOCASE',
    `%${search}%`, `%${search}%`,
  );
}

export function getCustomer(id: number): Customer | null {
  return db.getFirstSync<Customer>('SELECT * FROM customers WHERE id = ?', id);
}

export function saveCustomer(c: Omit<Customer, 'id'> & { id?: number }): number {
  if (c.id) {
    db.runSync(
      'UPDATE customers SET name=?, gstin=?, phone=?, address=?, stateCode=? WHERE id=?',
      c.name, c.gstin.toUpperCase(), c.phone, c.address, c.stateCode, c.id,
    );
    return c.id;
  }
  const r = db.runSync(
    'INSERT INTO customers (name, gstin, phone, address, stateCode) VALUES (?, ?, ?, ?, ?)',
    c.name, c.gstin.toUpperCase(), c.phone, c.address, c.stateCode,
  );
  return r.lastInsertRowId;
}

export function deleteCustomer(id: number): void {
  db.runSync('DELETE FROM customers WHERE id = ?', id);
}

export function customerDue(id: number): number {
  const r = db.getFirstSync<{ due: number | null }>(
    'SELECT SUM(total) AS due FROM invoices WHERE customerId = ? AND paid = 0', id,
  );
  return r?.due ?? 0;
}

// ---------- Items ----------
export function listItems(search = ''): Item[] {
  return db.getAllSync<Item>(
    'SELECT * FROM items WHERE name LIKE ? OR hsn LIKE ? ORDER BY name COLLATE NOCASE',
    `%${search}%`, `%${search}%`,
  );
}

export function getItem(id: number): Item | null {
  return db.getFirstSync<Item>('SELECT * FROM items WHERE id = ?', id);
}

export function saveItem(i: Omit<Item, 'id'> & { id?: number }): number {
  if (i.id) {
    db.runSync(
      'UPDATE items SET name=?, hsn=?, unit=?, rate=?, gstRate=? WHERE id=?',
      i.name, i.hsn, i.unit, i.rate, i.gstRate, i.id,
    );
    return i.id;
  }
  const r = db.runSync(
    'INSERT INTO items (name, hsn, unit, rate, gstRate) VALUES (?, ?, ?, ?, ?)',
    i.name, i.hsn, i.unit, i.rate, i.gstRate,
  );
  return r.lastInsertRowId;
}

export function deleteItem(id: number): void {
  db.runSync('DELETE FROM items WHERE id = ?', id);
}

// ---------- Invoices ----------
export type InvoiceFilter = 'all' | 'unpaid' | 'paid';

export function listInvoices(filter: InvoiceFilter = 'all', search = ''): Invoice[] {
  const where: string[] = ['(customerName LIKE ? OR number LIKE ?)'];
  if (filter === 'unpaid') where.push('paid = 0');
  if (filter === 'paid') where.push('paid = 1');
  return db.getAllSync<Invoice>(
    `SELECT * FROM invoices WHERE ${where.join(' AND ')} ORDER BY date DESC, id DESC`,
    `%${search}%`, `%${search}%`,
  );
}

export function getInvoice(id: number): { invoice: Invoice; lines: InvoiceLine[] } | null {
  const invoice = db.getFirstSync<Invoice>('SELECT * FROM invoices WHERE id = ?', id);
  if (!invoice) return null;
  const lines = db.getAllSync<InvoiceLine>(
    'SELECT * FROM invoice_lines WHERE invoiceId = ? ORDER BY id', id,
  );
  return { invoice, lines };
}

export type InvoiceDraft = Omit<Invoice, 'id' | 'number' | 'createdAt' | 'paid' | 'paidDate'> & {
  id?: number;
};

/** Creates or updates an invoice with its lines in one transaction. Returns its id. */
export function saveInvoice(draft: InvoiceDraft, lines: InvoiceLine[]): number {
  let id = draft.id ?? 0;
  db.withTransactionSync(() => {
    const values = [
      draft.date, draft.dueDate, draft.customerId, draft.customerName, draft.customerGstin,
      draft.customerPhone, draft.customerAddress, draft.customerState, draft.interState,
      draft.taxEnabled, draft.taxable, draft.cgst, draft.sgst, draft.igst, draft.roundOff,
      draft.total, draft.notes,
    ];
    if (id) {
      db.runSync(
        `UPDATE invoices SET date=?, dueDate=?, customerId=?, customerName=?, customerGstin=?,
         customerPhone=?, customerAddress=?, customerState=?, interState=?, taxEnabled=?,
         taxable=?, cgst=?, sgst=?, igst=?, roundOff=?, total=?, notes=? WHERE id=?`,
        ...values, id,
      );
      db.runSync('DELETE FROM invoice_lines WHERE invoiceId = ?', id);
    } else {
      const b = getBusiness();
      const number = `${b.invoicePrefix}${String(b.nextNumber).padStart(4, '0')}`;
      const r = db.runSync(
        `INSERT INTO invoices (number, date, dueDate, customerId, customerName, customerGstin,
         customerPhone, customerAddress, customerState, interState, taxEnabled, taxable, cgst,
         sgst, igst, roundOff, total, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        number, ...values,
      );
      id = r.lastInsertRowId;
      db.runSync('UPDATE business SET nextNumber = nextNumber + 1 WHERE id = 1');
    }
    for (const l of lines) {
      db.runSync(
        'INSERT INTO invoice_lines (invoiceId, name, hsn, unit, qty, rate, gstRate) VALUES (?, ?, ?, ?, ?, ?, ?)',
        id, l.name, l.hsn, l.unit, l.qty, l.rate, l.gstRate,
      );
    }
  });
  return id;
}

export function setInvoicePaid(id: number, paid: boolean): void {
  db.runSync(
    'UPDATE invoices SET paid = ?, paidDate = ? WHERE id = ?',
    paid ? 1 : 0, paid ? todayISO() : '', id,
  );
}

export function deleteInvoice(id: number): void {
  db.runSync('DELETE FROM invoices WHERE id = ?', id);
}

export function invoicesThisMonth(): number {
  const r = db.getFirstSync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM invoices WHERE substr(createdAt, 1, 7) = strftime('%Y-%m', 'now')",
  );
  return r?.n ?? 0;
}

export interface DashboardStats {
  monthSales: number;
  monthCount: number;
  unpaidTotal: number;
  unpaidCount: number;
  overdueCount: number;
}

export function dashboardStats(): DashboardStats {
  const month = todayISO().slice(0, 7);
  const m = db.getFirstSync<{ s: number | null; n: number }>(
    'SELECT SUM(total) AS s, COUNT(*) AS n FROM invoices WHERE substr(date, 1, 7) = ?', month,
  );
  const u = db.getFirstSync<{ s: number | null; n: number }>(
    'SELECT SUM(total) AS s, COUNT(*) AS n FROM invoices WHERE paid = 0',
  );
  const o = db.getFirstSync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM invoices WHERE paid = 0 AND dueDate != '' AND dueDate < ?",
    todayISO(),
  );
  return {
    monthSales: m?.s ?? 0,
    monthCount: m?.n ?? 0,
    unpaidTotal: u?.s ?? 0,
    unpaidCount: u?.n ?? 0,
    overdueCount: o?.n ?? 0,
  };
}

export function todayISO(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${p(dt.getMonth() + 1)}-${p(dt.getDate())}`;
}

export function displayDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}-${m}-${y}`;
}
