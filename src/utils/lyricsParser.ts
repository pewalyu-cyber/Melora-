export interface LyricLine {
  time: number | null;
  text: string;
}

const LRC_LINE_REGEX = /^\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;

export function parseLyrics(raw?: string): { synced: boolean; lines: LyricLine[] } {
  if (!raw || !raw.trim()) {
    return { synced: false, lines: [] };
  }

  const rawLines = raw.split(/\r?\n/);
  const parsed: LyricLine[] = [];
  let hasTimestamp = false;

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const match = trimmed.match(LRC_LINE_REGEX);
    if (match) {
      hasTimestamp = true;
      const mins = parseInt(match[1], 10);
      const secs = parseInt(match[2], 10);
      const msRaw = match[3] || '0';
      const ms = parseInt(msRaw.padEnd(3, '0').slice(0, 3), 10) / 1000;
      const text = match[4].trim();
      if (text) {
        parsed.push({
          time: mins * 60 + secs + ms,
          text,
        });
      }
    } else if (!/^\[[a-zA-Z]+:.*\]$/.test(trimmed)) {
      parsed.push({
        time: null,
        text: trimmed,
      });
    }
  }

  if (hasTimestamp) {
    parsed.sort((a, b) => (a.time ?? 0) - (b.time ?? 0));
  }

  return { synced: hasTimestamp, lines: parsed };
}

export function getActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  if (lines.length === 0) return -1;
  let active = -1;
  for (let i = 0; i < lines.length; i++) {
    const lineTime = lines[i].time;
    if (lineTime !== null && currentTime >= lineTime) {
      active = i;
    }
  }
  return active;
}
