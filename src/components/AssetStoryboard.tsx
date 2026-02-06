import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import type {ComponentType} from 'react';
import {
  AbsoluteFill,
  spring,
  staticFile,
  useCurrentFrame,
  useDelayRender,
  useVideoConfig,
  Video,
} from 'remotion';
import {colors, fonts} from '../theme';
import type {LessonBlockContext} from '../lesson-config';
import {ChartCard} from './ChartCard';

type SegmentTiming = {
  id: number;
  startMs: number;
  durationMs: number;
};

type ChartConfig = {
  title: string;
  series: {label: string; value: number}[];
  maxValue?: number;
  position?: {left: number; top: number};
  size?: {width: number; height: number};
  accentColor?: string;
};

type StoryboardSegment = {
  id: number;
  sceneType?: string;
  sceneContent?: string;
  assetRef?: string;
  componentName?: string;
  markdown?: string;
  json?: Record<string, unknown>;
};

type ResolvedSegment = StoryboardSegment & {
  startMs: number;
  durationMs: number;
};

type AssetStoryboardProps = {
  assetsFile: string;
  timingsFile?: string;
  defaultDurationMs?: number;
  watch?: boolean;
  watchIntervalMs?: number;
  components?: Record<string, ComponentType<any>>;
  context: LessonBlockContext;
};

const getFieldValue = (line: string, label: string) => {
  const regex = new RegExp(`^${label}\\s*:\\s*(.+)$`, 'i');
  const match = regex.exec(line);
  return match ? match[1].trim() : null;
};

const normalizeAssetRef = (value?: string | null) => {
  if (!value) return null;
  const cleaned = value.trim();
  if (!cleaned) return null;
  if (/^(none|n\/a|null)$/i.test(cleaned)) return null;
  return cleaned;
};

const parseStoryboard = (markdown: string): StoryboardSegment[] => {
  const lines = markdown.split(/\r?\n/);
  const segments: StoryboardSegment[] = [];
  let current: StoryboardSegment | null = null;
  let fence: {lang: string; buffer: string[]} | null = null;

  const flush = () => {
    if (current) {
      segments.push(current);
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    const segmentMatch = /^##\s+Segment\s+(\d+)/i.exec(line.trim());
    if (segmentMatch && !fence) {
      flush();
      current = {id: Number(segmentMatch[1])};
      continue;
    }

    if (!current) {
      continue;
    }

    if (fence) {
      if (/^```/.test(line.trim())) {
        const content = fence.buffer.join('\n').trim();
        if (fence.lang === 'markdown') {
          current.markdown = content;
        } else if (fence.lang === 'json') {
          try {
            current.json = JSON.parse(content) as Record<string, unknown>;
          } catch {
            current.json = undefined;
          }
        }
        fence = null;
      } else {
        fence.buffer.push(rawLine);
      }
      continue;
    }

    const fenceMatch = /^```(\w+)?/.exec(line.trim());
    if (fenceMatch) {
      fence = {lang: (fenceMatch[1] ?? '').toLowerCase(), buffer: []};
      continue;
    }

    const typeValue =
      getFieldValue(line, 'Scene Type') ??
      getFieldValue(line, 'Visual Type') ??
      getFieldValue(line, 'Type');
    if (typeValue) {
      current.sceneType = typeValue;
      continue;
    }

    const contentValue =
      getFieldValue(line, 'Scene Content') ??
      getFieldValue(line, 'Visual Notes') ??
      getFieldValue(line, 'Content');
    if (contentValue) {
      current.sceneContent = contentValue;
      continue;
    }

    const assetValue =
      getFieldValue(line, 'Asset Ref') ??
      getFieldValue(line, 'Asset');
    if (assetValue) {
      current.assetRef = normalizeAssetRef(assetValue) ?? undefined;
      continue;
    }

    const componentValue = getFieldValue(line, 'Component');
    if (componentValue) {
      current.componentName = componentValue.trim();
      continue;
    }
  }

  flush();
  return segments;
};

const parseSlideMarkdown = (markdown?: string, fallbackTitle?: string) => {
  const lines = (markdown ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  let title: string | undefined;
  let subtitle: string | undefined;
  const bullets: string[] = [];
  const paragraphs: string[] = [];

  for (const line of lines) {
    if (/^#{1,6}\s+/.test(line)) {
      const text = line.replace(/^#{1,6}\s+/, '').trim();
      if (!title) {
        title = text;
      } else if (!subtitle) {
        subtitle = text;
      } else {
        paragraphs.push(text);
      }
      continue;
    }

    if (/^[-*+]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      bullets.push(line.replace(/^([-*+]|\d+\.)\s+/, '').trim());
      continue;
    }

    paragraphs.push(line);
  }

  if (!title && fallbackTitle) {
    title = fallbackTitle;
  }

  return {title, subtitle, bullets, paragraphs};
};

const resolveChartConfig = (segment: StoryboardSegment): ChartConfig | null => {
  const json = segment.json;
  if (!json || typeof json !== 'object') return null;
  const chart = (json as {chart?: unknown}).chart;
  const candidate = (chart ?? json) as Partial<ChartConfig>;
  if (!candidate || typeof candidate !== 'object') return null;
  if (!candidate.title || !candidate.series) return null;
  return candidate as ChartConfig;
};

const resolveComponentProps = (segment: StoryboardSegment) => {
  const json = segment.json;
  if (!json || typeof json !== 'object') return {};
  if ('props' in json && typeof (json as {props?: unknown}).props === 'object') {
    return (json as {props: Record<string, unknown>}).props ?? {};
  }
  if ('chart' in json) return {};
  return json as Record<string, unknown>;
};

const isVideoRef = (assetRef?: string | null) => {
  if (!assetRef) return false;
  const hasVideoExtension = /\.(mp4|mov|webm|mkv)(\?.*)?$/i.test(assetRef);
  if (/^https?:\/\//i.test(assetRef)) {
    return hasVideoExtension;
  }
  return hasVideoExtension;
};

export const AssetStoryboard: React.FC<AssetStoryboardProps> = ({
  assetsFile,
  timingsFile,
  defaultDurationMs,
  watch,
  watchIntervalMs,
  components,
  context,
}) => {
  const [segments, setSegments] = useState<StoryboardSegment[] | null>(null);
  const [timings, setTimings] = useState<SegmentTiming[] | null>(null);
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender());
  const hasContinuedRef = useRef(false);
  const lastAssetsRef = useRef<string | null>(null);
  const lastTimingsRef = useRef<string | null>(null);
  const warnedRef = useRef(false);

  const buildStaticUrl = useCallback((file: string, cacheBust: boolean) => {
    const url = staticFile(file);
    if (!cacheBust) return url;
    const separator = url.includes('?') ? '&' : '?';
    return `${url}${separator}t=${Date.now()}`;
  }, []);

  const loadStoryboard = useCallback(async (options?: {
    initial?: boolean;
    cacheBust?: boolean;
    silent?: boolean;
  }) => {
    const initial = options?.initial ?? false;
    const cacheBust = options?.cacheBust ?? false;
    const silent = options?.silent ?? false;

    try {
      const assetsResponse = await fetch(buildStaticUrl(assetsFile, cacheBust), {
        cache: 'no-store',
      });
      const assetsMarkdown = await assetsResponse.text();
      let parsedTimings: SegmentTiming[] | null = null;
      let timingsKey: string | null = null;

      if (timingsFile) {
        const timingsResponse = await fetch(
          buildStaticUrl(timingsFile, cacheBust),
          {cache: 'no-store'},
        );
        parsedTimings = (await timingsResponse.json()) as SegmentTiming[];
        timingsKey = JSON.stringify(parsedTimings);
      }

      if (
        lastAssetsRef.current === assetsMarkdown &&
        lastTimingsRef.current === timingsKey
      ) {
        if (initial && !hasContinuedRef.current) {
          continueRender(handle);
          hasContinuedRef.current = true;
        }
        return;
      }

      const parsedSegments = parseStoryboard(assetsMarkdown);
      lastAssetsRef.current = assetsMarkdown;
      lastTimingsRef.current = timingsKey;

      setSegments(parsedSegments);
      setTimings(parsedTimings);

      if (initial && !hasContinuedRef.current) {
        continueRender(handle);
        hasContinuedRef.current = true;
      }
    } catch (error) {
      if (silent) {
        if (!warnedRef.current) {
          warnedRef.current = true;
          // eslint-disable-next-line no-console
          console.warn('[AssetStoryboard] Failed to refresh storyboard', error);
        }
        return;
      }

      cancelRender(error);
    }
  }, [
    assetsFile,
    buildStaticUrl,
    timingsFile,
    cancelRender,
    continueRender,
    handle,
  ]);

  useEffect(() => {
    loadStoryboard({initial: true, cacheBust: true});
  }, [loadStoryboard]);

  useEffect(() => {
    if (!watch) return;
    if (typeof window === 'undefined') return;

    const interval = Math.max(250, watchIntervalMs ?? 750);
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      loadStoryboard({cacheBust: true, silent: true});
    }, interval);

    return () => window.clearInterval(timer);
  }, [loadStoryboard, watch, watchIntervalMs]);

  const resolvedSegments = useMemo<ResolvedSegment[]>(() => {
    if (!segments) return [];
    const fallbackDuration = defaultDurationMs ?? 8000;
    const timingMap = new Map(
      (timings ?? []).map((entry) => [entry.id, entry]),
    );

    return segments.map((segment, index) => {
      const timing = timingMap.get(segment.id);
      if (timing) {
        return {
          ...segment,
          startMs: timing.startMs,
          durationMs: timing.durationMs,
        };
      }
      return {
        ...segment,
        startMs: index * fallbackDuration,
        durationMs: fallbackDuration,
      };
    });
  }, [segments, timings, defaultDurationMs]);

  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const timeMs = (frame / fps) * 1000;

  const active = useMemo(() => {
    if (!resolvedSegments.length) return null;
    const direct = resolvedSegments.find(
      (segment) =>
        timeMs >= segment.startMs &&
        timeMs < segment.startMs + segment.durationMs,
    );
    return direct ?? resolvedSegments[resolvedSegments.length - 1];
  }, [resolvedSegments, timeMs]);

  if (!active) {
    return null;
  }

  const localFrame = Math.max(
    0,
    ((timeMs - active.startMs) / 1000) * fps,
  );
  const reveal = spring({frame: localFrame, fps, config: {damping: 200}});

  const sceneType = active.sceneType?.toLowerCase() ?? '';
  const chartConfig = resolveChartConfig(active);
  const componentName = active.componentName;
  const customComponent = componentName ? components?.[componentName] : null;

  const shouldRenderComponent = Boolean(customComponent);
  const shouldRenderChart =
    !shouldRenderComponent &&
    Boolean(chartConfig) &&
    (!sceneType || /chart|graph/.test(sceneType));
  const shouldRenderVideo =
    !shouldRenderComponent &&
    !shouldRenderChart &&
    Boolean(active.assetRef) &&
    (isVideoRef(active.assetRef) || /video/.test(sceneType));
  const shouldRenderSlide =
    !shouldRenderComponent &&
    !shouldRenderChart &&
    !shouldRenderVideo &&
    (/slide|outline|ppt|deck|card/.test(sceneType) ||
      Boolean(active.markdown) ||
      Boolean(active.sceneContent));

  const slideContent = parseSlideMarkdown(active.markdown, active.sceneContent);

  if (shouldRenderComponent && customComponent) {
    const Component = customComponent;
    const componentProps = resolveComponentProps(active);
    return <Component {...componentProps} context={context} />;
  }

  if (shouldRenderChart && chartConfig) {
    return (
      <ChartCard
        title={chartConfig.title}
        series={chartConfig.series}
        maxValue={chartConfig.maxValue}
        accentColor={chartConfig.accentColor ?? context.accentColor ?? colors.accent}
        position={chartConfig.position}
        size={chartConfig.size}
      />
    );
  }

  if (shouldRenderVideo && active.assetRef) {
    const src = /^https?:\/\//i.test(active.assetRef)
      ? active.assetRef
      : staticFile(active.assetRef);
    const fallbackOffthreadVideoProps = /^https?:\/\//i.test(active.assetRef)
      ? {crossOrigin: 'anonymous' as const}
      : undefined;
    return (
      <AbsoluteFill style={{backgroundColor: colors.background}}>
        <Video
          src={src}
          fallbackOffthreadVideoProps={fallbackOffthreadVideoProps}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
          }}
        />
      </AbsoluteFill>
    );
  }

  if (shouldRenderSlide) {
    return (
      <AbsoluteFill
        style={{
          padding: 96,
          justifyContent: 'center',
          alignItems: 'flex-start',
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            padding: '36px 48px',
            borderRadius: 28,
            backgroundColor: colors.panelSoft,
            border: `1px solid ${colors.borderSoft}`,
            boxShadow: `0 20px 50px ${colors.shadow}`,
            transform: `translateY(${(1 - reveal) * 18}px)`,
            opacity: reveal,
          }}
        >
          {slideContent.title ? (
            <div
              style={{
                fontFamily: fonts.display,
                fontSize: 44,
                fontWeight: 700,
                color: colors.text,
                marginBottom: 12,
              }}
            >
              {slideContent.title}
            </div>
          ) : null}
          {slideContent.subtitle ? (
            <div
              style={{
                fontFamily: fonts.body,
                fontSize: 22,
                color: colors.muted,
                marginBottom: 20,
              }}
            >
              {slideContent.subtitle}
            </div>
          ) : null}
          {slideContent.paragraphs.map((paragraph) => (
            <div
              key={paragraph}
              style={{
                fontFamily: fonts.body,
                fontSize: 20,
                color: colors.text,
                marginBottom: 12,
              }}
            >
              {paragraph}
            </div>
          ))}
          {slideContent.bullets.length ? (
            <div
              style={{
                display: 'grid',
                gap: 14,
                marginTop: 8,
              }}
            >
              {slideContent.bullets.map((bullet) => (
                <div
                  key={bullet}
                  style={{
                    display: 'flex',
                    gap: 12,
                    alignItems: 'flex-start',
                    fontFamily: fonts.body,
                    fontSize: 22,
                    color: colors.text,
                  }}
                >
                  <span style={{color: colors.muted}}>-</span>
                  <span>{bullet}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        padding: 96,
        justifyContent: 'center',
        alignItems: 'center',
        fontFamily: fonts.body,
        color: colors.text,
      }}
    >
      <div
        style={{
          maxWidth: 1200,
          padding: '32px 40px',
          borderRadius: 20,
          backgroundColor: colors.panelSoft,
          border: `1px solid ${colors.borderSoft}`,
          boxShadow: `0 18px 40px ${colors.shadow}`,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontSize: 18,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            color: colors.muted,
            marginBottom: 12,
          }}
        >
          Missing Asset
        </div>
        <div style={{fontSize: 24, fontWeight: 600}}>
          {active.sceneContent ?? active.assetRef ?? 'Scene not configured.'}
        </div>
      </div>
    </AbsoluteFill>
  );
};
