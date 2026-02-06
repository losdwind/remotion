import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..');
const coursesRoot = path.join(repoRoot, 'courses');
const lessonRoot = path.join(
  coursesRoot,
  'course-1-stablecoin-protocol',
  'Unit 1 Background Foundations',
  '1 DeFi Landscape',
);

const args = process.argv.slice(2);
const getArg = (flag) => {
  const index = args.indexOf(flag);
  if (index === -1) return null;
  return args[index + 1] ?? null;
};

const segmentsPath = path.resolve(
  getArg('--segments') ??
    path.join(lessonRoot, 'generated', 'voiceover-en-segments.json'),
);
const storyboardPath = path.resolve(
  getArg('--storyboard') ?? path.join(lessonRoot, 'source', 'assets-en.md'),
);
const skipTimings = args.includes('--no-timings');
const timingsPathRaw = getArg('--timings');
const timingsPath = skipTimings
  ? null
  : path.resolve(
      timingsPathRaw ??
        path.join(
          lessonRoot,
          'generated',
          'voiceover-en-segment-timings.json',
        ),
    );
const audioDir = path.resolve(
  getArg('--audio-dir') ??
    path.join(lessonRoot, 'generated', 'audio', 'segments'),
);

const parseStoryboardSegmentIds = (markdown) => {
  const ids = [];
  const lines = markdown.split(/\r?\n/);
  for (const line of lines) {
    const match = /^##\s+Segment\s+(\d+)\s*$/i.exec(line.trim());
    if (match) ids.push(Number(match[1]));
  }
  return ids;
};

const uniqCounts = (values) => {
  const map = new Map();
  for (const value of values) map.set(value, (map.get(value) ?? 0) + 1);
  return map;
};

const formatList = (values, limit = 10) => {
  const slice = values.slice(0, limit);
  const suffix = values.length > limit ? ` …(+${values.length - limit})` : '';
  return `${slice.join(', ')}${suffix}`;
};

const fail = (message) => {
  // eslint-disable-next-line no-console
  console.error(`✗ ${message}`);
  process.exitCode = 1;
};

const ok = (message) => {
  // eslint-disable-next-line no-console
  console.log(`✓ ${message}`);
};

const exists = async (filePath) => {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
};

const main = async () => {
  const segmentsRaw = await fs.readFile(segmentsPath, 'utf8');
  const segments = JSON.parse(segmentsRaw);
  const segmentIds = segments.map((s) => Number(s.id));

  if (!Array.isArray(segments) || !segments.length) {
    fail(`Segments JSON is empty or not an array: ${segmentsPath}`);
    return;
  }

  if (segmentIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    const bad = segmentIds.filter((id) => !Number.isInteger(id) || id <= 0);
    fail(`Segments JSON contains invalid ids: ${formatList(bad)}`);
  } else {
    ok(`Segments: ${segments.length}`);
  }

  const segmentIdCounts = uniqCounts(segmentIds);
  const dupSegments = [...segmentIdCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([id]) => id)
    .sort((a, b) => a - b);
  if (dupSegments.length) {
    fail(`Duplicate segment ids in segments JSON: ${formatList(dupSegments)}`);
  } else {
    ok('Segments JSON ids are unique');
  }

  const storyboardRaw = await fs.readFile(storyboardPath, 'utf8');
  const storyboardIds = parseStoryboardSegmentIds(storyboardRaw);
  if (!storyboardIds.length) {
    fail(`Storyboard has no "## Segment N" headers: ${storyboardPath}`);
  } else {
    ok(`Storyboard segments: ${storyboardIds.length}`);
  }

  const storyboardIdCounts = uniqCounts(storyboardIds);
  const dupStoryboard = [...storyboardIdCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([id]) => id)
    .sort((a, b) => a - b);
  if (dupStoryboard.length) {
    fail(`Duplicate segment ids in storyboard: ${formatList(dupStoryboard)}`);
  } else if (storyboardIds.length) {
    ok('Storyboard ids are unique');
  }

  // Compare id sets.
  const segmentSet = new Set(segmentIds);
  const storyboardSet = new Set(storyboardIds);
  const missingInStoryboard = segmentIds
    .filter((id) => !storyboardSet.has(id))
    .sort((a, b) => a - b);
  const extraInStoryboard = storyboardIds
    .filter((id) => !segmentSet.has(id))
    .sort((a, b) => a - b);

  if (missingInStoryboard.length) {
    fail(
      `Storyboard missing segment ids present in segments JSON: ${formatList(missingInStoryboard)}`,
    );
  } else {
    ok('Storyboard covers all segment ids');
  }

  if (extraInStoryboard.length) {
    fail(
      `Storyboard has extra segment ids not present in segments JSON: ${formatList(extraInStoryboard)}`,
    );
  } else {
    ok('Storyboard has no extra segment ids');
  }

  // Order check: we expect same order as segments JSON.
  const storyboardInSegmentOrder = segmentIds.filter((id) => storyboardSet.has(id));
  const sameOrder =
    storyboardIds.length === storyboardInSegmentOrder.length &&
    storyboardIds.every((id, index) => id === storyboardInSegmentOrder[index]);
  if (!sameOrder && storyboardIds.length && storyboardInSegmentOrder.length) {
    fail(
      'Storyboard segment order does not match segments JSON order (this can cause wrong scene-to-voice alignment)',
    );
  } else if (storyboardIds.length) {
    ok('Storyboard order matches segments JSON');
  }

  // Optional: timings sanity check.
  if (timingsPath) {
    const timingsExists = await exists(timingsPath);
    if (!timingsExists) {
      fail(`Timings file not found: ${timingsPath}`);
    } else {
      const timingsRaw = await fs.readFile(timingsPath, 'utf8');
      const timings = JSON.parse(timingsRaw);
      if (!Array.isArray(timings) || !timings.length) {
        fail(`Timings JSON is empty or not an array: ${timingsPath}`);
      } else {
        const timingIds = timings.map((t) => Number(t.id));
        const missingInTimings = segmentIds.filter(
          (id) => !new Set(timingIds).has(id),
        );
        const extraInTimings = timingIds.filter((id) => !segmentSet.has(id));
        if (missingInTimings.length) {
          fail(
            `Timings missing segment ids: ${formatList(
              missingInTimings.sort((a, b) => a - b),
            )}`,
          );
        }
        if (extraInTimings.length) {
          fail(
            `Timings has extra ids: ${formatList(
              extraInTimings.sort((a, b) => a - b),
            )}`,
          );
        }

        let lastStart = -1;
        for (const entry of timings) {
          const startMs = Number(entry.startMs);
          const durationMs = Number(entry.durationMs);
          if (!Number.isFinite(startMs) || startMs < 0) {
            fail(`Timings contains invalid startMs for id=${entry.id}`);
            break;
          }
          if (!Number.isFinite(durationMs) || durationMs <= 0) {
            fail(`Timings contains invalid durationMs for id=${entry.id}`);
            break;
          }
          if (startMs < lastStart) {
            fail('Timings startMs is not non-decreasing');
            break;
          }
          lastStart = startMs;
        }

        if (process.exitCode !== 1) {
          ok(`Timings look sane: ${timings.length} entries`);
        }
      }
    }
  }

  // Audio presence check.
  const missingAudio = [];
  for (const id of segmentIds) {
    const filename = `${String(id).padStart(3, '0')}.mp3`;
    const filePath = path.join(audioDir, filename);
    // eslint-disable-next-line no-await-in-loop
    if (!(await exists(filePath))) missingAudio.push(filename);
  }
  if (missingAudio.length) {
    fail(
      `Missing audio segment files in ${audioDir}: ${formatList(missingAudio)}`,
    );
  } else {
    ok('All segment audio files exist');
  }

  if (process.exitCode === 1) {
    // eslint-disable-next-line no-console
    console.error('\nValidation failed.');
  } else {
    // eslint-disable-next-line no-console
    console.log('\nValidation passed.');
  }
};

await main();
