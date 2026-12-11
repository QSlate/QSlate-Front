import { createReportPdf, type ReportData } from './report-document';

self.onmessage = async (event: MessageEvent<ReportData>) => {
  try {
    self.postMessage(await createReportPdf(event.data));
  } catch {
    self.postMessage(null);
  }
};
