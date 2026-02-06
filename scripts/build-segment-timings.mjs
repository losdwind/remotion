import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..');
const coursesRoot = path.join(repoRoot, 'courses');
const lessonRoot = path.join(
  coursesRoot,
  'course-1-stablecoin-protocol',
  'Unit 1 Background Foundations',
  '1 DeFi Landscape',
);
const defaultSegmentsJson = path.join(lessonRoot, 'voiceover-en-segments.json');
const defaultSegmentsDir = path.join(lessonRoot, 'audio', 'segments');
const defaultOutput = path.join(
  lessonRoot,
  'voiceover-en-segment-timings.json',
);

const args = process.argv.slice(2);
const getArg = (flag) => {
  const index = args.indexOf(flag);
  if (index === -1) return null;
  return args[index + 1] ?? null;
};

const DEFAULT_GAP_MS = 250;
const gapMsRaw = getArg('--gap-ms');
const envGapMsRaw = process.env.HQ_SEGMENT_GAP_MS;
const gapMs = Math.max(
  0,
  Number(gapMsRaw ?? envGapMsRaw ?? DEFAULT_GAP_MS) || 0,
);

const rawSegments = getArg('--segments') ?? defaultSegmentsJson;
const rawSegmentsDir = getArg('--segments-dir') ?? defaultSegmentsDir;
const rawOutput = getArg('--output') ?? defaultOutput;

const segmentsJsonPath = path.resolve(rawSegments);
const segmentsDir = path.resolve(rawSegmentsDir);
const outputPath = path.resolve(rawOutput);

const segmentsRaw = await fs.readFile(segmentsJsonPath, 'utf8');
const segments = JSON.parse(segmentsRaw);

const timings = [];
let cursorMs = 0;

for (let index = 0; index < segments.length; index += 1) {
  const segment = segments[index];
  const id = Number(segment.id);
  const filename = `${String(id).padStart(3, '0')}.mp3`;
  const filePath = path.join(segmentsDir, filename);
  const probe = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    {encoding: 'utf8'},
  );

  if (probe.status !== 0) {
    throw new Error(`ffprobe failed for ${filePath}`);
  }

  const durationSec = Number(String(probe.stdout).trim());
  if (!Number.isFinite(durationSec)) {
    throw new Error(`Invalid duration for ${filePath}`);
  }
  const durationMs = Math.max(1, Math.round(durationSec * 1000));

  timings.push({
    id,
    startMs: cursorMs,
    durationMs,
  });
  cursorMs += durationMs;
  const isLast = index === segments.length - 1;
  if (!isLast && gapMs) {
    cursorMs += gapMs;
  }
}

await fs.writeFile(outputPath, JSON.stringify(timings, null, 2), 'utf8');

console.log(
  `Wrote ${timings.length} timings to ${outputPath}${gapMs ? ` (gap ${gapMs}ms)` : ''}`,
);
