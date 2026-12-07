import type { TranscriptSegment } from "@/types/lesson";

export interface TranscriptChunk {
  index: number;
  startTime: number;
  endTime: number;
  text: string;
  segments: TranscriptSegment[];
}

/**
 * Formats seconds into MM:SS or HH:MM:SS.
 */
export function formatTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

/**
 * Builds a YouTube timestamp link (?t=Ns or &t=Ns).
 */
export function buildTimestampUrl(videoUrl: string, seconds: number): string {
  const t = Math.max(0, Math.floor(seconds));
  try {
    const url = new URL(videoUrl);
    url.searchParams.set("t", `${t}s`);
    return url.toString();
  } catch {
    const sep = videoUrl.includes("?") ? "&" : "?";
    return `${videoUrl}${sep}t=${t}s`;
  }
}

/**
 * Cleans and normalizes raw caption segments:
 * - Normalizes whitespace and decodes common HTML entities
 * - Removes music/applause noise tags if standalone
 * - Deduplicates consecutive overlapping auto-captions
 * - Preserves chronological order and timestamps
 */
export function cleanTranscriptSegments(
  rawSegments: Array<{
    id?: string;
    startTime: number;
    endTime?: number;
    text: string;
  }>
): TranscriptSegment[] {
  const cleaned: TranscriptSegment[] = [];
  let prevText = "";

  const sorted = [...rawSegments].sort((a, b) => a.startTime - b.startTime);

  for (let i = 0; i < sorted.length; i++) {
    const seg = sorted[i];
    const normalized = seg.text
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\s+/g, " ")
      .trim();

    if (!normalized) continue;
    if (/^\[(music|applause|laughter|inaudible)\]$/i.test(normalized)) continue;

    // Skip exact duplicate consecutive lines (common in rolling YouTube auto-captions)
    if (normalized.toLowerCase() === prevText.toLowerCase()) continue;

    // If the new line starts with the previous line (rolling caption expansion), keep only the new suffix
    let finalText = normalized;
    if (
      prevText.length > 10 &&
      normalized.toLowerCase().startsWith(prevText.toLowerCase())
    ) {
      const suffix = normalized.slice(prevText.length).trim();
      if (!suffix) continue;
      finalText = suffix;
    }

    prevText = normalized;
    cleaned.push({
      id: seg.id || `seg_${i + 1}`,
      startTime: Math.max(0, Number(seg.startTime) || 0),
      endTime:
        typeof seg.endTime === "number" && Number.isFinite(seg.endTime)
          ? Math.max(seg.startTime, seg.endTime)
          : undefined,
      text: finalText,
    });
  }

  return cleaned;
}

/**
 * Groups consecutive short caption segments into readable paragraphs (~20-35 seconds or sentence boundaries)
 * while preserving the startTime of each group.
 */
export function groupTranscriptSegments(
  segments: TranscriptSegment[],
  maxGroupSeconds = 25
): TranscriptSegment[] {
  if (segments.length === 0) return [];
  const groups: TranscriptSegment[] = [];
  let current: TranscriptSegment = { ...segments[0] };

  for (let i = 1; i < segments.length; i++) {
    const seg = segments[i];
    const elapsed = seg.startTime - current.startTime;
    const endsSentence = /[.!?]$/.test(current.text);

    if (elapsed >= maxGroupSeconds || (endsSentence && elapsed >= 10)) {
      groups.push(current);
      current = { ...seg };
    } else {
      current.text = `${current.text} ${seg.text}`.replace(/\s+/g, " ").trim();
      current.endTime = seg.endTime ?? seg.startTime;
    }
  }
  groups.push(current);

  return groups.map((g, idx) => ({ ...g, id: `grp_${idx + 1}` }));
}

/**
 * Splits a transcript into chunks under `maxChars` while preserving timestamp ranges.
 */
export function chunkTranscript(
  segments: TranscriptSegment[],
  maxChars = 3500
): TranscriptChunk[] {
  if (segments.length === 0) return [];

  const chunks: TranscriptChunk[] = [];
  let currentSegments: TranscriptSegment[] = [];
  let currentLength = 0;

  for (const seg of segments) {
    const line = `[${formatTimestamp(seg.startTime)} | ${Math.floor(seg.startTime)}s] ${seg.text}\n`;
    if (currentLength + line.length > maxChars && currentSegments.length > 0) {
      const first = currentSegments[0];
      const last = currentSegments[currentSegments.length - 1];
      chunks.push({
        index: chunks.length,
        startTime: first.startTime,
        endTime: last.endTime ?? last.startTime,
        text: currentSegments
          .map((s) => `[${formatTimestamp(s.startTime)} | ${Math.floor(s.startTime)}s] ${s.text}`)
          .join("\n"),
        segments: currentSegments,
      });
      // Keep 1 segment overlap for context continuity
      currentSegments = [last, seg];
      currentLength =
        `[${formatTimestamp(last.startTime)} | ${Math.floor(last.startTime)}s] ${last.text}\n`.length +
        line.length;
    } else {
      currentSegments.push(seg);
      currentLength += line.length;
    }
  }

  if (currentSegments.length > 0) {
    const first = currentSegments[0];
    const last = currentSegments[currentSegments.length - 1];
    chunks.push({
      index: chunks.length,
      startTime: first.startTime,
      endTime: last.endTime ?? last.startTime,
      text: currentSegments
        .map((s) => `[${formatTimestamp(s.startTime)} | ${Math.floor(s.startTime)}s] ${s.text}`)
        .join("\n"),
      segments: currentSegments,
    });
  }

  return chunks;
}
