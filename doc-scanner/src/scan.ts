import DocumentScanner, { ResponseType, ScanDocumentResponseStatus } from 'react-native-document-scanner-plugin';

/** Opens Google's ML Kit document scanner (auto edge detection, crop, filters). Returns file URIs. */
export async function scanPages(max = 24): Promise<string[]> {
  const r = await DocumentScanner.scanDocument({
    maxNumDocuments: max,
    croppedImageQuality: 85,
    responseType: ResponseType.ImageFilePath,
  });
  if (r.status === ScanDocumentResponseStatus.Cancel) return [];
  return r.scannedImages ?? [];
}
