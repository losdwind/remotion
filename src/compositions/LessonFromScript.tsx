import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useDelayRender,
  useVideoConfig,
} from 'remotion';
import {Audio} from '@remotion/media';

import {Cover} from '../components/Cover';
import {EndCard} from '../components/EndCard';
import {Background} from '../components/Background';
import {CaptionLayer} from '../components/CaptionLayer';
import {ProgressBar} from '../components/ProgressBar';
import {SectionPanel} from '../components/SectionPanel';
import {SegmentStoryboard} from '../components/SegmentStoryboard';
import {colors, fonts} from '../theme';
import type {LessonBlockContext, SectionPanelSection} from '../lesson-config';
import {storyboardComponentsRegistry} from '../storyboard-components-registry';
import {LessonWithCover} from './LessonWithCover';
import {resolveLessonPublicPath} from '../lib/lesson-paths';

type LessonMeta = {
  schema_version: string;
  id: string;
  courseId: string;
  unitId: string;
  lessonId: string;
  title: string;
  unitLabel: string;
  courseLabel: string;
  fps?: number;
  accentColor: string;
  resolution?: {width: number; height: number};
  cover?: {
    enabled: boolean;
    durationFrames: number;
    lessonLabel?: string;
    lessonTitle?: string;
    heroFile?: string;
    brandLogoFile?: string;
    brandWordmarkFile?: string;
  };
  outro?: {
    enabled: boolean;
    durationFrames: number;
    lessonLabel?: string;
    lessonTitle?: string;
    heroFile?: string;
    brandLogoFile?: string;
    brandWordmarkFile?: string;
    titleLines?: string[];
    badgeLabel?: string;
    badgeMeta?: string;
    artFile?: string;
    nextLessonLabel?: string;
    nextLessonTitle?: string;
  };
  sections?: SectionPanelSection[];
  assets: {
    audioMerged: string;
    segmentTimings: string;
    captionsLines: string;
    audioSegmentsDir?: string;
  };
  scriptFile?: string;
};

export type LessonFromScriptProps = {
  metaFile: string;
  voiceoverVolume?: number;
  voiceoverFadeSec?: number;
  showCover?: boolean;
  coverDurationFrames?: number;
  showOutro?: boolean;
  outroDurationFrames?: number;
};

const HeaderOverlay: React.FC<{
  unitLabel: string;
  lessonTitle: string;
  courseLabel: string;
  lessonLabel?: string;
}> = ({unitLabel, lessonTitle, courseLabel, lessonLabel}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const headerReveal = spring({frame, fps, config: {damping: 200}});
  const headerTranslate = interpolate(headerReveal, [0, 1], [16, 0]);
  const headerOpacity = interpolate(headerReveal, [0, 1], [0, 1]);

  return (
    <div
      style={{
        position: 'absolute',
        right: 80,
        top: 36,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 6,
        transform: `translateY(${headerTranslate}px)`,
        opacity: headerOpacity,
      }}
    >
      {lessonLabel ? (
        <span
          style={{
            padding: '4px 10px',
            borderRadius: 999,
            backgroundColor: colors.accent,
            border: `1px solid ${colors.border}`,
            fontFamily: fonts.body,
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: colors.text,
          }}
        >
          {lessonLabel}
        </span>
      ) : null}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 2,
          fontFamily: fonts.body,
          textTransform: 'uppercase',
          letterSpacing: '0.16em',
        }}
      >
        <span style={{fontSize: 12, fontWeight: 600, color: colors.text}}>
          {courseLabel}
        </span>
        <span style={{fontSize: 11, fontWeight: 600, color: colors.muted}}>
          {unitLabel}
        </span>
      </div>
      <div
        style={{
          marginTop: 6,
          fontFamily: fonts.body,
          fontSize: 12,
          fontWeight: 600,
          color: colors.muted,
        }}
      >
        {lessonTitle}
      </div>
    </div>
  );
};

const SectionPanelOverlay: React.FC<{
  sections: SectionPanelSection[];
  accentColor: string;
  durationFrames: number;
}> = ({sections, accentColor, durationFrames}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const timeMs = (frame / fps) * 1000;
  const totalMs = (durationFrames / fps) * 1000;

  const sectionDurationMs = totalMs / Math.max(1, sections.length);
  const sectionIndex = Math.min(
    Math.max(0, sections.length - 1),
    Math.floor(timeMs / sectionDurationMs),
  );
  const sectionStartMs = sectionIndex * sectionDurationMs;
  const sectionFrame = ((timeMs - sectionStartMs) / 1000) * fps;
  const sectionReveal = spring({
    frame: Math.max(0, sectionFrame),
    fps,
    config: {damping: 200},
  });

  const current = sections[sectionIndex] ?? sections[0];
  if (!current) return null;

  return (
    <SectionPanel
      title={current.title}
      items={current.items}
      reveal={sectionReveal}
      accentColor={accentColor}
    />
  );
};

const deriveScriptFileFromMeta = (metaFile: string) => {
  // Default convention: same directory `source/script.json`.
  const parts = metaFile.split('/');
  parts[parts.length - 1] = 'script.json';
  return parts.join('/');
};

export const LessonFromScript: React.FC<LessonFromScriptProps> = ({
  metaFile,
  voiceoverVolume = 0.95,
  voiceoverFadeSec = 1.2,
  showCover,
  coverDurationFrames,
  showOutro,
  outroDurationFrames,
}) => {
  const [meta, setMeta] = useState<LessonMeta | null>(null);
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender());

  const fetchMeta = useCallback(async () => {
    try {
      const response = await fetch(staticFile(metaFile));
      const data = (await response.json()) as LessonMeta;
      setMeta(data);
      continueRender(handle);
    } catch (err) {
      cancelRender(err);
    }
  }, [cancelRender, continueRender, handle, metaFile]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  if (!meta) return null;

  const accentColor = meta.accentColor ?? colors.accent;
  const resolvedShowCover = showCover ?? meta.cover?.enabled ?? false;
  const resolvedCoverFrames = coverDurationFrames ?? meta.cover?.durationFrames ?? 1;
  const resolvedShowOutro = showOutro ?? meta.outro?.enabled ?? false;
  const resolvedOutroFrames = outroDurationFrames ?? meta.outro?.durationFrames ?? 1;

  const scriptFile = meta.scriptFile ?? deriveScriptFileFromMeta(metaFile);
  const resolvedScriptFile =
    resolveLessonPublicPath(metaFile, scriptFile) ?? scriptFile;
  const resolvedTimingsFile =
    resolveLessonPublicPath(metaFile, meta.assets.segmentTimings) ??
    meta.assets.segmentTimings;
  const resolvedCaptionsFile =
    resolveLessonPublicPath(metaFile, meta.assets.captionsLines) ??
    meta.assets.captionsLines;
  const resolvedAudioMerged =
    resolveLessonPublicPath(metaFile, meta.assets.audioMerged) ??
    meta.assets.audioMerged;
  const resolvedCoverHero =
    resolveLessonPublicPath(metaFile, meta.cover?.heroFile) ??
    meta.cover?.heroFile;
  const resolvedOutroHero =
    resolveLessonPublicPath(metaFile, meta.outro?.heroFile) ??
    meta.outro?.heroFile;
  const resolvedOutroArt =
    resolveLessonPublicPath(metaFile, meta.outro?.artFile) ??
    meta.outro?.artFile;

  return (
    <LessonWithCover
      showCover={resolvedShowCover}
      coverDurationFrames={resolvedCoverFrames}
      showOutro={resolvedShowOutro}
      outroDurationFrames={resolvedOutroFrames}
      cover={
        <Cover
          courseLabel={meta.courseLabel}
          unitLabel={meta.unitLabel}
          lessonLabel={meta.cover?.lessonLabel}
          lessonTitle={meta.cover?.lessonTitle ?? meta.title}
          heroFile={resolvedCoverHero ?? undefined}
          brandLogoFile={meta.cover?.brandLogoFile}
          brandWordmarkFile={meta.cover?.brandWordmarkFile}
          accentColor={accentColor}
        />
      }
      outro={
        meta.outro ? (
          <EndCard
            courseLabel={meta.courseLabel}
            unitLabel={meta.unitLabel}
            lessonLabel={meta.outro.lessonLabel}
            lessonTitle={meta.outro.lessonTitle ?? meta.title}
            heroFile={resolvedOutroHero ?? undefined}
            brandLogoFile={meta.outro.brandLogoFile}
            brandWordmarkFile={meta.outro.brandWordmarkFile}
            titleLines={meta.outro.titleLines}
            badgeLabel={meta.outro.badgeLabel}
            badgeMeta={meta.outro.badgeMeta}
            artFile={resolvedOutroArt ?? undefined}
            accentColor={accentColor}
            nextLessonLabel={meta.outro.nextLessonLabel}
            nextLessonTitle={meta.outro.nextLessonTitle}
          />
        ) : null
      }
    >
      {({contentDurationFrames}) => (
        <LessonFromScriptContent
          meta={meta}
          metaFile={metaFile}
          scriptFile={resolvedScriptFile}
          accentColor={accentColor}
          voiceoverVolume={voiceoverVolume}
          voiceoverFadeSec={voiceoverFadeSec}
          timingsFile={resolvedTimingsFile}
          captionsFile={resolvedCaptionsFile}
          audioMergedFile={resolvedAudioMerged}
          contentDurationFrames={contentDurationFrames}
        />
      )}
    </LessonWithCover>
  );
};

const LessonFromScriptContent: React.FC<{
  meta: LessonMeta;
  metaFile: string;
  scriptFile: string;
  timingsFile: string;
  captionsFile: string;
  audioMergedFile: string;
  accentColor: string;
  voiceoverVolume: number;
  voiceoverFadeSec: number;
  contentDurationFrames: number;
}> = ({
  meta,
  metaFile,
  scriptFile,
  timingsFile,
  captionsFile,
  audioMergedFile,
  accentColor,
  voiceoverVolume,
  voiceoverFadeSec,
  contentDurationFrames,
}) => {
  const {fps, durationInFrames} = useVideoConfig();
  const frame = useCurrentFrame();
  const voiceoverFadeFrames = Math.max(1, voiceoverFadeSec * fps);

  const voiceoverGain = useMemo(() => {
    if (!audioMergedFile) return () => 0;
    return (f: number) => {
      const fadeIn = interpolate(
        f,
        [0, voiceoverFadeFrames],
        [0, voiceoverVolume],
        {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        },
      );
      const fadeOut = interpolate(
        f,
        [durationInFrames - voiceoverFadeFrames, durationInFrames],
        [voiceoverVolume, 0],
        {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        },
      );
      return Math.min(fadeIn, fadeOut);
    };
  }, [
    durationInFrames,
    audioMergedFile,
    voiceoverFadeFrames,
    voiceoverVolume,
  ]);

  const context: LessonBlockContext = useMemo(
    () => ({
      contentDurationFrames,
      blockDurationFrames: contentDurationFrames,
      accentColor,
      fps,
    }),
    [accentColor, contentDurationFrames, fps],
  );

  return (
    <AbsoluteFill style={{fontFamily: fonts.body, color: colors.text}}>
      <Background />

      {audioMergedFile ? (
        <Audio
          src={staticFile(audioMergedFile)}
          volume={voiceoverGain(frame)}
        />
      ) : null}

      <SegmentStoryboard
        scriptFile={scriptFile}
        timingsFile={timingsFile}
        components={storyboardComponentsRegistry}
        context={context}
        metaFile={metaFile}
      />

      {meta.sections?.length ? (
        <SectionPanelOverlay
          sections={meta.sections}
          accentColor={accentColor}
          durationFrames={contentDurationFrames}
        />
      ) : null}

      <HeaderOverlay
        unitLabel={meta.unitLabel}
        lessonTitle={meta.title}
        courseLabel={meta.courseLabel}
        lessonLabel={meta.cover?.lessonLabel}
      />

      <CaptionLayer captionsFile={captionsFile} />

      <ProgressBar
        progress={contentDurationFrames === 0 ? 0 : frame / contentDurationFrames}
        accentColor={accentColor}
      />
    </AbsoluteFill>
  );
};
