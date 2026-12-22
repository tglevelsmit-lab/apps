import { Directory, File, Paths } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';

export const db = openDatabaseSync('docscanner.db');

export interface Doc {
  id: number;
  title: string;
  createdAt: string;
  pages: string; // JSON array of file URIs
  text: string;
  summary: string;
}

export function initDb(): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS docs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      pages TEXT NOT NULL DEFAULT '[]',
      text TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT ''
    );
  `);
}

export function pagesOf(d: Doc): string[] {
  try {
    const p = JSON.parse(d.pages);
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
}

function docsDir(): Directory {
  const dir = new Directory(Paths.document, 'scans');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/** Copies scanner output (cache files) into permanent app storage. */
function persist(uris: string[], docId: number): string[] {
  const out: string[] = [];
  uris.forEach((uri, i) => {
    const src = new File(uri);
    const dest = new File(docsDir(), `doc${docId}_${Date.now()}_${i}.jpg`);
    src.copySync(dest);
    out.push(dest.uri);
  });
  return out;
}

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function createDoc(scanned: string[]): number {
  const title = `Scan ${stamp()}`;
  const r = db.runSync('INSERT INTO docs (title, createdAt) VALUES (?, ?)', title, stamp());
  const id = r.lastInsertRowId;
  db.runSync('UPDATE docs SET pages = ? WHERE id = ?', JSON.stringify(persist(scanned, id)), id);
  return id;
}

export function addPages(id: number, scanned: string[]): void {
  const d = getDoc(id);
  if (!d) return;
  const pages = [...pagesOf(d), ...persist(scanned, id)];
  db.runSync("UPDATE docs SET pages = ?, text = '', summary = '' WHERE id = ?", JSON.stringify(pages), id);
}

export function removePage(id: number, uri: string): void {
  const d = getDoc(id);
  if (!d) return;
  const pages = pagesOf(d).filter((p) => p !== uri);
  try {
    new File(uri).delete();
  } catch {}
  db.runSync("UPDATE docs SET pages = ?, text = '', summary = '' WHERE id = ?", JSON.stringify(pages), id);
}

export function listDocs(search = ''): Doc[] {
  return db.getAllSync<Doc>(
    'SELECT * FROM docs WHERE title LIKE ? OR text LIKE ? ORDER BY id DESC',
    `%${search}%`, `%${search}%`,
  );
}

export function getDoc(id: number): Doc | null {
  return db.getFirstSync<Doc>('SELECT * FROM docs WHERE id = ?', id);
}

export function renameDoc(id: number, title: string): void {
  db.runSync('UPDATE docs SET title = ? WHERE id = ?', title, id);
}

export function saveText(id: number, text: string): void {
  db.runSync('UPDATE docs SET text = ? WHERE id = ?', text, id);
}

export function saveSummary(id: number, summary: string): void {
  db.runSync('UPDATE docs SET summary = ? WHERE id = ?', summary, id);
}

export function deleteDoc(id: number): void {
  const d = getDoc(id);
  if (d) {
    for (const uri of pagesOf(d)) {
      try {
        new File(uri).delete();
      } catch {}
    }
  }
  db.runSync('DELETE FROM docs WHERE id = ?', id);
}
