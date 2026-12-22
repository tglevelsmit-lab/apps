import { File } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

// Free-plan watermark. Turned on once Play Billing (Pro) is live.
export const WATERMARK_FREE = false;

export async function buildPdf(title: string, pages: string[], watermark = WATERMARK_FREE): Promise<string> {
  const imgs = await Promise.all(pages.map((p) => new File(p).base64()));
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<style>
  @page { margin: 0; }
  body { margin: 0; }
  .page { width: 100%; height: 100vh; display: flex; align-items: center; justify-content: center; page-break-after: always; position: relative; }
  .page:last-child { page-break-after: auto; }
  img { max-width: 100%; max-height: 100vh; object-fit: contain; }
  .wm { position: absolute; bottom: 12px; right: 16px; font: 12px Helvetica, Arial; color: rgba(0,0,0,.45); }
</style></head><body>
${imgs
  .map(
    (b64) =>
      `<div class="page"><img src="data:image/jpeg;base64,${b64}"/>${watermark ? '<div class="wm">Scanned with Doc Scanner AI</div>' : ''}</div>`,
  )
  .join('')}
</body></html>`;
  const { uri } = await Print.printToFileAsync({ html });
  // Give the PDF a readable name for sharing.
  const safe = title.replace(/[^a-zA-Z0-9 _-]/g, '').trim() || 'Scan';
  const named = new File(new File(uri).parentDirectory, `${safe}.pdf`);
  if (named.exists) named.delete();
  new File(uri).moveSync(named);
  return named.uri;
}

export async function sharePdf(title: string, pages: string[]): Promise<void> {
  const uri = await buildPdf(title, pages);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: title, UTI: 'com.adobe.pdf' });
  }
}

export async function shareImage(uri: string): Promise<void> {
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/jpeg' });
}
