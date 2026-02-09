import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {parseScriptMd} from './lib/parse-script-md.mjs';
import {resolveDefaultLessonRoot} from './lib/default-lesson-root.mjs';
import {resolveMetaFileAbsPath} from './lib/resolve-meta-path.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..', '..');
const coursesRoot = path.join(repoRoot, 'courses');

const args = process.argv.slice(2);
const getArg = (flag) => {
  const index = args.indexOf(flag);
  if (index === -1) return null;
  return args[index + 1] ?? null;
};

const defaultLessonRoot = await resolveDefaultLessonRoot(coursesRoot);

const lessonRoot = path.resolve(getArg('--lesson-root') ?? defaultLessonRoot);

const metaPath = path.join(lessonRoot, 'source', 'lesson.meta.json');
const mdPath = path.join(lessonRoot, 'source', 'script.md');
const jsonPath = path.join(lessonRoot, 'source', 'script.json');
let scriptPath = mdPath;
try {
  await fs.access(mdPath);
} catch {
  scriptPath = jsonPath;
}

const meta = JSON.parse(await fs.readFile(metaPath, 'utf8'));
const scriptRaw = await fs.readFile(scriptPath, 'utf8');
const script = scriptPath.toLowerCase().endsWith('.md')
  ? {segments: parseScriptMd(scriptRaw)}
  : JSON.parse(scriptRaw);

if (!meta.id || typeof meta.id !== 'string') {
  throw new Error(`Invalid meta.id in ${metaPath}`);
}
if (!meta.assets?.segmentTimings) {
  throw new Error(`Missing meta.assets.segmentTimings in ${metaPath}`);
}
if (!Array.isArray(script.segments) || script.segments.length === 0) {
  throw new Error(`No segments in ${scriptPath}`);
}

const scriptIds = script.segments.map((s) => Number(s.id)).filter((n) => Number.isFinite(n));
const scriptSet = new Set(scriptIds);
if (scriptSet.size !== scriptIds.length) {
  throw new Error(`Duplicate segment ids in ${scriptPath}`);
}

const timingsPath =
  resolveMetaFileAbsPath({
    repoRoot,
    coursesRoot,
    metaAbsPath: metaPath,
    value: meta.assets.segmentTimings,
  }) ?? path.join(coursesRoot, meta.assets.segmentTimings);
const timings = JSON.parse(await fs.readFile(timingsPath, 'utf8'));
const timingIds = (Array.isArray(timings) ? timings : []).map((t) => Number(t.id));
const timingSet = new Set(timingIds);

const missingInTimings = scriptIds.filter((id) => !timingSet.has(id)).sort((a, b) => a - b);
const extraInTimings = timingIds.filter((id) => !scriptSet.has(id)).sort((a, b) => a - b);
if (missingInTimings.length) {
  throw new Error(
    `Timings missing ids from script: ${missingInTimings.slice(0, 10).join(', ')}`,
  );
}
if (extraInTimings.length) {
  throw new Error(
    `Timings has extra ids not in script: ${extraInTimings.slice(0, 10).join(', ')}`,
  );
}

console.log('Validation passed.');
