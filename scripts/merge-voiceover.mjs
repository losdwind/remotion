import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..');
const coursesRoot = path.join(repoRoot, 'courses');
const segmentsDir = path.join(
  coursesRoot,
  'course-1-stablecoin-protocol',
  'Unit 1 Background Foundations',
  '1 DeFi Landscape',
  'audio',
  'segments',
);
const defaultSegmentsJson = path.join(
  coursesRoot,
  'course-1-stablecoin-protocol',
  'Unit 1 Background Foundations',
  '1 DeFi Landscape',
  'voiceover-en-segments.json',
);
const outputPath = path.join(
  coursesRoot,
  'course-1-stablecoin-protocol',
  'Unit 1 Background Foundations',
  '1 DeFi Landscape',
  'audio',
  'voiceover.mp3',
);
const listPath = path.join(
  coursesRoot,
  'course-1-stablecoin-protocol',
  'Unit 1 Background Foundations',
  '1 DeFi Landscape',
  'audio',
  'segments',
  'concat.txt',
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

const segmentsJsonPath = getArg('--segments')
  ? path.resolve(getArg('--segments'))
  : defaultSegmentsJson;

const segmentsRaw = await fs.readFile(segmentsJsonPath, 'utf8');
const segments = JSON.parse(segmentsRaw);
const entries = segments
  .map((segment) => String(segment.id).padStart(3, '0') + '.mp3')
  .sort();

if (entries.length === 0) {
  throw new Error(`No mp3 segments found in ${segmentsDir}`);
}

const missing = [];
for (const file of entries) {
  try {
    await fs.access(path.join(segmentsDir, file));
  } catch {
    missing.push(file);
  }
}

if (missing.length) {
  throw new Error(
    `Missing ${missing.length} segment files in ${segmentsDir}: ${missing.slice(0, 5).join(', ')}`,
  );
}

const sampleRate = 44100;
const channelLayout = 'mono';
let result;

if (gapMs <= 0) {
  const concatLines = entries
    .map((file) => `file '${path.join(segmentsDir, file)}'`)
    .join('\n');

  await fs.writeFile(listPath, concatLines, 'utf8');

  result = spawnSync(
    'ffmpeg',
    [
      '-y',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      listPath,
      '-c:a',
      'libmp3lame',
      '-b:a',
      '192k',
      '-ar',
      String(sampleRate),
      '-ac',
      '1',
      outputPath,
    ],
    {stdio: 'inherit'},
  );
} else {
  // Build a filter graph that inserts a short silence between each segment.
  const inputArgs = [];
  const filterParts = [];
  const concatInputs = [];
  let inputIndex = 0;

  const gapSec = gapMs / 1000;

  for (let i = 0; i < entries.length; i += 1) {
    const file = entries[i];
    const filePath = path.join(segmentsDir, file);
    inputArgs.push('-i', filePath);
    filterParts.push(
      `[${inputIndex}:a]aformat=sample_fmts=fltp:channel_layouts=${channelLayout},aresample=${sampleRate}[a${inputIndex}]`,
    );
    concatInputs.push(`[a${inputIndex}]`);
    inputIndex += 1;

    const isLast = i === entries.length - 1;
    if (!isLast) {
      inputArgs.push(
        '-f',
        'lavfi',
        '-t',
        String(gapSec),
        '-i',
        `anullsrc=r=${sampleRate}:cl=${channelLayout}`,
      );
      filterParts.push(
        `[${inputIndex}:a]aformat=sample_fmts=fltp:channel_layouts=${channelLayout},aresample=${sampleRate}[a${inputIndex}]`,
      );
      concatInputs.push(`[a${inputIndex}]`);
      inputIndex += 1;
    }
  }

  const concatCount = inputIndex;
  const filterComplex = `${filterParts.join(';')};${concatInputs.join('')}concat=n=${concatCount}:v=0:a=1[aout]`;

  result = spawnSync(
    'ffmpeg',
    [
      '-y',
      ...inputArgs,
      '-filter_complex',
      filterComplex,
      '-map',
      '[aout]',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '192k',
      '-ar',
      String(sampleRate),
      '-ac',
      '1',
      outputPath,
    ],
    {stdio: 'inherit'},
  );
}

if (result.status !== 0) {
  throw new Error('ffmpeg failed to merge voiceover segments');
}

console.log(
  `Merged ${entries.length} segments into ${outputPath}${gapMs ? ` (gap ${gapMs}ms)` : ''}`,
);
