import type { PrecomputedDashboardDTO, RuntimeManifest } from "../../types/api";
import { defaultFilter, filtersEqual } from "./filters";

/** Bar share (in %) at the end of each step: manifest fetched, body downloaded, JSON parsed. */
const MANIFEST_PERCENT = 10;
const DOWNLOAD_END_PERCENT = 90;
const DONE_PERCENT = 100;
/** Without a known size the download creeps towards the end of its share: about 90 % of it at this many received bytes. */
const UNKNOWN_SIZE_SCALE_BYTES = 3_000_000;

/** Manifest with the optional uncompressed size in bytes of the default analysis; older builds have none. */

type ReportProgress = (percent: number) => void;

/** Uncompressed body size: the manifest value, else Content-Length when the response is not content-encoded. */
function expectedBytes(manifest: RuntimeManifest, res: Response): number | null {
  const declared = manifest.defaultAnalysisBytes;
  if (typeof declared === "number" && declared > 0) return declared;
  if (res.headers.get("content-encoding")) return null;
  const length = Number(res.headers.get("content-length"));
  return Number.isFinite(length) && length > 0 ? length : null;
}

function downloadPercent(received: number, total: number | null): number {
  const span = DOWNLOAD_END_PERCENT - MANIFEST_PERCENT;
  const done = total === null ? 1 - Math.exp(-received / UNKNOWN_SIZE_SCALE_BYTES) : Math.min(1, received / total);
  return MANIFEST_PERCENT + span * done;
}

async function readBody(res: Response, total: number | null, report: ReportProgress): Promise<string> {
  if (!res.body) return res.text();
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    text += decoder.decode(value, { stream: true });
    report(downloadPercent(received, total));
  }
  return text + decoder.decode();
}

/**
 * The build-time default analysis, or null when it is absent, unreadable or not for the default filter.
 * `onProgress` gets a rising percent: 10 after the manifest, 10 to 90 while downloading, 100 once parsed.
 */
export async function loadPrecomputed(baseUrl: string, onProgress: ReportProgress = () => {}): Promise<PrecomputedDashboardDTO | null> {
  try {
    const manifestRes = await fetch(`${baseUrl}runtime-manifest.json`);
    if (!manifestRes.ok) return null;
    const manifest = (await manifestRes.json()) as RuntimeManifest;
    if (!manifest.defaultAnalysis) return null;
    onProgress(MANIFEST_PERCENT);
    const res = await fetch(`${baseUrl}${manifest.defaultAnalysis}`);
    if (!res.ok) return null;
    const text = await readBody(res, expectedBytes(manifest, res), onProgress);
    onProgress(DOWNLOAD_END_PERCENT);
    const precomputed = JSON.parse(text) as PrecomputedDashboardDTO;
    onProgress(DONE_PERCENT);
    if (precomputed.analysis.error) return null;
    return filtersEqual(defaultFilter(precomputed.meta), precomputed.filter) ? precomputed : null;
  } catch {
    return null;
  }
}
