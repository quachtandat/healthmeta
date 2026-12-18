import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { ReportSnapshot } from '../types/reportTypes';
import { buildReportHtml } from './reportExport';

export type ReportFileFormat = 'html' | 'pdf';

export type ReportFileResult = {
  uri: string;
  shared: boolean;
};

/** Creates the requested report file and opens the native share sheet when available. */
export async function createAndShareReportFile(
  report: ReportSnapshot,
  format: ReportFileFormat,
  english: boolean,
): Promise<ReportFileResult> {
  const html = buildReportHtml(report, english);
  const safeId = report.id.replace(/[^a-zA-Z0-9-_]/g, '_');
  let uri: string;

  if (format === 'html') {
    if (!FileSystem.documentDirectory) {
      throw new Error('Device document directory is unavailable.');
    }
    uri = FileSystem.documentDirectory + safeId + '.html';
    await FileSystem.writeAsStringAsync(uri, html, {
      encoding: FileSystem.EncodingType.UTF8,
    });
  } else {
    const result = await Print.printToFileAsync({ html, base64: false });
    uri = result.uri;
    const target = FileSystem.documentDirectory
      ? FileSystem.documentDirectory + safeId + '-' + Date.now() + '.pdf'
      : null;
    if (target) {
      await FileSystem.copyAsync({ from: uri, to: target });
      uri = target;
    }
  }

  const available = await Sharing.isAvailableAsync();
  if (!available) {
    return { uri, shared: false };
  }

  await Sharing.shareAsync(uri, {
    mimeType: format === 'html' ? 'text/html' : 'application/pdf',
    dialogTitle: english ? 'Save or share health report' : 'Lưu hoặc chia sẻ báo cáo sức khỏe',
  });

  return { uri, shared: true };
}

/** Creates and shares a PDF from the self-contained HTML returned by Flow 12. */
export async function createAndShareBackendReportFile(
  html: string,
  reportId: string,
  english: boolean,
): Promise<ReportFileResult> {
  if (!html.trim()) throw new Error('The report file is empty.');
  const safeId = reportId.replace(/[^a-zA-Z0-9-_]/g, '_');
  const result = await Print.printToFileAsync({ html, base64: false });
  let uri = result.uri;
  const target = FileSystem.documentDirectory ? FileSystem.documentDirectory + safeId + '.pdf' : null;
  if (target) {
    await FileSystem.copyAsync({ from: uri, to: target });
    uri = target;
  }
  const available = await Sharing.isAvailableAsync();
  if (!available) return { uri, shared: false };
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: english ? 'Save or share AI health report' : 'Lưu hoặc chia sẻ báo cáo sức khỏe AI',
  });
  return { uri, shared: true };
}
