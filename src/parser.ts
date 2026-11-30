import { parseTimestamp, formatTimestamp } from "./time.js";

export interface Subtitle {
  index: number;
  startMs: number;
  endMs: number;
  text: string;
}

const TIMING_RE =
  /^\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}[,.]\d{3})/;
const INDEX_RE = /^\s*\d+\s*$/;

/**
 * Parse an SRT file into an array of Subtitle objects.
 *
 * Cues are located by their timing line rather than by splitting on blank
 * lines, so whitespace-only separator lines, blank lines inside the text,
 * cues with no text and missing index numbers don't cause cues to be merged
 * or dropped.
 */
export function parseSrt(content: string): Subtitle[] {
  // Strip BOM and normalize line endings
  const normalized = content.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");

  // Every cue starts with a timing line, optionally preceded by its index.
  const timingLines: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (TIMING_RE.test(lines[i])) timingLines.push(i);
  }

  const hasIndex = (t: number, prevTiming: number) =>
    t - 1 > prevTiming && INDEX_RE.test(lines[t - 1]);

  const subtitles: Subtitle[] = [];

  timingLines.forEach((t, k) => {
    const prevTiming = k > 0 ? timingLines[k - 1] : -1;
    const next = k + 1 < timingLines.length ? timingLines[k + 1] : lines.length;
    // The text runs until the next cue's index line (or timing line).
    const textEnd = next < lines.length && hasIndex(next, t) ? next - 1 : next;

    const timeMatch = lines[t].match(TIMING_RE)!;
    const index = hasIndex(t, prevTiming)
      ? parseInt(lines[t - 1], 10)
      : subtitles.length + 1;
    const startMs = parseTimestamp(timeMatch[1]);
    const endMs = parseTimestamp(timeMatch[2]);
    const text = lines.slice(t + 1, textEnd).join("\n").trimEnd();

    subtitles.push({ index, startMs, endMs, text });
  });

  return subtitles;
}

/**
 * Serialize an array of Subtitle objects back to SRT format.
 * Re-indexes subtitles starting from 1.
 */
export function formatSrt(subtitles: Subtitle[]): string {
  return subtitles
    .map((sub, i) => {
      const idx = i + 1;
      const start = formatTimestamp(sub.startMs);
      const end = formatTimestamp(sub.endMs);
      return `${idx}\n${start} --> ${end}\n${sub.text}`;
    })
    .join("\n\n") + "\n";
}
