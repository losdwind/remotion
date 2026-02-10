import {useCallback, useEffect, useMemo, useState} from 'react';
import type {ComponentType} from 'react';
import {
  AbsoluteFill,
  Sequence,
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
import {resolveLessonPublicPath} from '../lib/lesson-paths';

type SegmentTiming = {
  id: number;
  startMs: number;
  durationMs: number;
};

type LessonScriptSegment = {
  id: number;
  voiceover: {
    text: string;
    postGapMs?: number;
  };
  visual?: {
    sceneType?: string;
    sceneContent?: string;
    assetRef?: string | null;
    component?: string;
    markdown?: string;
    json?: Record<string, unknown>;
  };
};

type LessonScript = {
  segments: LessonScriptSegment[];
};

type ChartConfig = {
  title: string;
  series: {label: string; value: number}[];
  maxValue?: number;
  position?: {left: number; top: number};
  size?: {width: number; height: number};
  accentColor?: string;
};

type SegmentStoryboardProps = {
  scriptFile: string;
  timingsFile: string;
  components?: Record<string, ComponentType<any>>;
  context: LessonBlockContext;
  metaFile: string;
};

type SlideTable = {
  columns: string[];
  rows: string[][];
};

type SlideContentBase = {
  title?: string;
  subtitle?: string;
  bullets: string[];
  paragraphs: string[];
};

type SlideContentDefault = SlideContentBase & {
  layout: 'default';
};

type SlideContentTable = SlideContentBase & {
  layout: 'table';
  table: SlideTable;
};

type SlideContentColumns = SlideContentBase & {
  layout: 'columns';
  columns: {left: SlideContent; right: SlideContent};
};

type SlideContent = SlideContentDefault | SlideContentTable | SlideContentColumns;

const parseSlideMarkdown = (
  markdown?: string,
  fallbackTitle?: string,
): SlideContent => {
  const lines = (markdown ?? '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const parseTable = (rawLines: string[]): SlideTable | null => {
    // Basic GitHub-flavored markdown table:
    // | A | B |
    // |---|---|
    // | 1 | 2 |
    const headerIndex = rawLines.findIndex((l) => l.includes('|'));
    if (headerIndex === -1) return null;
    const header = rawLines[headerIndex];
    const divider = rawLines[headerIndex + 1];
    if (!divider || !divider.includes('-') || !divider.includes('|')) return null;

    const splitRow = (row: string) =>
      row
        .split('|')
        .map((c) => c.trim())
        .filter((c) => c.length > 0);

    const columns = splitRow(header);
    if (columns.length < 2) return null;
    const dividerCells = splitRow(divider);
    if (dividerCells.length !== columns.length) return null;

    const rows: string[][] = [];
    for (const row of rawLines.slice(headerIndex + 2)) {
      if (!row.includes('|')) break;
      const cells = splitRow(row);
      if (cells.length === columns.length) rows.push(cells);
    }

    if (rows.length === 0) return null;
    return {columns, rows};
  };

  const hrIndex = lines.findIndex((l) => l === '---');
  const table = parseTable(lines);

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

  if (table) {
    return {layout: 'table', title, subtitle, bullets, paragraphs, table};
  }

  if (hrIndex !== -1) {
    const leftLines = lines.slice(0, hrIndex).filter((l) => l !== '---');
    const rightLines = lines.slice(hrIndex + 1).filter((l) => l !== '---');
    const left: SlideContent = parseSlideMarkdown(leftLines.join('\n'));
    const right: SlideContent = parseSlideMarkdown(rightLines.join('\n'));
    return {
      layout: 'columns',
      title: title ?? left.title ?? right.title,
      subtitle,
      bullets,
      paragraphs,
      columns: {left, right},
    };
  }

  return {layout: 'default', title, subtitle, bullets, paragraphs};
};

const resolveChartConfig = (json?: Record<string, unknown>): ChartConfig | null => {
  if (!json) return null;
  const chart = (json as {chart?: unknown}).chart;
  const candidate = (chart ?? json) as Partial<ChartConfig>;
  if (!candidate || typeof candidate !== 'object') return null;
  if (!candidate.title || !candidate.series) return null;
  return candidate as ChartConfig;
};

const resolveComponentProps = (json?: Record<string, unknown>) => {
  if (!json || typeof json !== 'object') return {};
  if ('props' in json && typeof (json as {props?: unknown}).props === 'object') {
    return (json as {props: Record<string, unknown>}).props ?? {};
  }
  if ('chart' in json) return {};
  return json as Record<string, unknown>;
};

const isVideoRef = (assetRef?: string | null) =>
  Boolean(assetRef && /\.(mp4|mov|webm|mkv)(\?.*)?$/i.test(assetRef));

const isImageRef = (assetRef?: string | null) =>
  Boolean(assetRef && /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(assetRef));

export const SegmentStoryboard: React.FC<SegmentStoryboardProps> = ({
  scriptFile,
  timingsFile,
  components,
  context,
  metaFile,
}) => {
  const [script, setScript] = useState<LessonScript | null>(null);
  const [timings, setTimings] = useState<SegmentTiming[] | null>(null);
  const {delayRender, continueRender, cancelRender} = useDelayRender();
  const [handle] = useState(() => delayRender());

  const parseScriptMd = useCallback((markdown: string): LessonScript => {
    const lines = String(markdown ?? '').split(/\r?\n/);
    const segments: LessonScriptSegment[] = [];
    let current: LessonScriptSegment | null = null;
    let fence: {lang: string; buffer: string[]} | null = null;
    let mode: 'voiceover' | null = null;

    const normalizeAssetRef = (value?: string | null) => {
      if (!value) return null;
      const cleaned = value.trim();
      if (!cleaned) return null;
      if (/^(none|n\/a|null)$/i.test(cleaned)) return null;
      return cleaned;
    };

    const getFieldValue = (line: string, label: string) => {
      const regex = new RegExp(`^${label}\\s*:\\s*(.+)$`, 'i');
      const match = regex.exec(line);
      return match ? match[1].trim() : null;
    };

    const flush = () => {
      if (!current) return;
      const text = String(current.voiceover?.text ?? '')
        .replace(/\s+/g, ' ')
        .trim();
      current.voiceover.text = text;
      // Drop empty visual.
      if (current.visual) {
        const hasVisual = Object.values(current.visual).some(
          (v) => v !== undefined && v !== null && String(v).trim() !== '',
        );
        if (!hasVisual) {
          delete current.visual;
        }
      }
      segments.push(current);
    };

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      const trimmed = line.trim();

      const segmentMatch = /^##\s+Segment\s+(\d+)/i.exec(trimmed);
      if (segmentMatch && !fence) {
        flush();
        current = {
          id: Number(segmentMatch[1]),
          voiceover: {text: ''},
          visual: {},
        };
        mode = null;
        continue;
      }

      if (!current) continue;

      if (fence) {
        if (/^```/.test(trimmed)) {
          const content = fence.buffer.join('\n').trim();
          if (fence.lang === 'markdown') {
            current.visual = current.visual ?? {};
            current.visual.markdown = content;
          } else if (fence.lang === 'json') {
            current.visual = current.visual ?? {};
            try {
              current.visual.json = JSON.parse(content) as Record<string, unknown>;
            } catch {
              current.visual.json = undefined;
            }
          }
          fence = null;
        } else {
          fence.buffer.push(rawLine);
        }
        continue;
      }

      const fenceMatch = /^```(\w+)?/.exec(trimmed);
      if (fenceMatch) {
        fence = {lang: (fenceMatch[1] ?? '').toLowerCase(), buffer: []};
        continue;
      }

      if (!trimmed) {
        if (mode === 'voiceover') {
          current.voiceover.text += '\n';
        }
        continue;
      }

      if (/^(voiceover|narration)\s*:\s*$/i.test(trimmed)) {
        mode = 'voiceover';
        continue;
      }

      const postGapValue =
        getFieldValue(trimmed, 'Post Gap Ms') ??
        getFieldValue(trimmed, 'PostGapMs');
      if (postGapValue) {
        const num = Number(postGapValue);
        if (Number.isFinite(num)) current.voiceover.postGapMs = num;
        continue;
      }

      const typeValue =
        getFieldValue(trimmed, 'Scene Type') ??
        getFieldValue(trimmed, 'Visual Type') ??
        getFieldValue(trimmed, 'Type');
      if (typeValue) {
        current.visual = current.visual ?? {};
        current.visual.sceneType = typeValue;
        continue;
      }

      const contentValue =
        getFieldValue(trimmed, 'Scene Content') ??
        getFieldValue(trimmed, 'Visual Notes') ??
        getFieldValue(trimmed, 'Content');
      if (contentValue) {
        current.visual = current.visual ?? {};
        current.visual.sceneContent = contentValue;
        continue;
      }

      const assetValue = getFieldValue(trimmed, 'Asset Ref') ?? getFieldValue(trimmed, 'Asset');
      if (assetValue) {
        current.visual = current.visual ?? {};
        current.visual.assetRef = normalizeAssetRef(assetValue);
        continue;
      }

      const componentValue = getFieldValue(trimmed, 'Component');
      if (componentValue) {
        current.visual = current.visual ?? {};
        current.visual.component = componentValue.trim();
        continue;
      }

      if (mode === 'voiceover') {
        current.voiceover.text +=
          (current.voiceover.text && !current.voiceover.text.endsWith('\n') ? ' ' : '') +
          trimmed;
      }
    }

    flush();
    return {segments};
  }, []);

  const fetchAll = useCallback(async () => {
    try {
      const [scriptRes, timingsRes] = await Promise.all([
        fetch(staticFile(scriptFile)),
        fetch(staticFile(timingsFile)),
      ]);
      const scriptText = await scriptRes.text();
      const scriptJson = scriptFile.toLowerCase().endsWith('.md')
        ? parseScriptMd(scriptText)
        : ((JSON.parse(scriptText) as unknown) as LessonScript);
      const timingsJson = (await timingsRes.json()) as SegmentTiming[];
      setScript(scriptJson);
      setTimings(timingsJson);
      continueRender(handle);
    } catch (err) {
      cancelRender(err);
    }
  }, [cancelRender, continueRender, handle, parseScriptMd, scriptFile, timingsFile]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const resolved = useMemo(() => {
    if (!script || !timings) return [];
    const timingsById = new Map(timings.map((t) => [Number(t.id), t]));
    return script.segments
      .map((seg) => {
        const timing = timingsById.get(Number(seg.id));
        if (!timing) return null;
        return {
          ...seg,
          startMs: timing.startMs,
          durationMs: timing.durationMs,
        };
      })
      .filter(Boolean) as Array<
      LessonScriptSegment & {startMs: number; durationMs: number}
    >;
  }, [script, timings]);

  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const timeMs = (frame / fps) * 1000;
  const active = useMemo(() => {
    if (!resolved.length) return null;
    const match = resolved.find(
      (seg) => timeMs >= seg.startMs && timeMs < seg.startMs + seg.durationMs,
    );
    return match ?? resolved[resolved.length - 1];
  }, [resolved, timeMs]);

  if (!active) return null;

  const localFrame = Math.max(0, ((timeMs - active.startMs) / 1000) * fps);
  const reveal = spring({frame: localFrame, fps, config: {damping: 200}});

  const visual = active.visual ?? {};
  const sceneType = visual.sceneType?.toLowerCase() ?? '';
  const assetRef = visual.assetRef ?? null;
  // Important: do not introduce hooks after early-returns in this component.
  // Compute inline to avoid hook-count changes across renders.
  const resolvedAssetRef = assetRef
    ? resolveLessonPublicPath(metaFile, assetRef) ?? assetRef
    : null;
  const componentName = visual.component;
  const customComponent = componentName ? components?.[componentName] : null;
  const componentProps = resolveComponentProps(visual.json);

  const chartConfig = resolveChartConfig(visual.json);

  const shouldRenderComponent = Boolean(customComponent);
  const shouldRenderChart =
    !shouldRenderComponent &&
    Boolean(chartConfig) &&
    (!sceneType || /chart|graph/.test(sceneType));
  const shouldRenderVideo =
    !shouldRenderComponent &&
    !shouldRenderChart &&
    Boolean(resolvedAssetRef) &&
    (isVideoRef(resolvedAssetRef) || /video/.test(sceneType)) &&
    // If the segment is explicitly a slide (markdown/content), prefer slide rendering.
    !(/slide|outline|ppt|deck|card/.test(sceneType) || Boolean(visual.markdown));
  const shouldRenderImage =
    !shouldRenderComponent &&
    !shouldRenderChart &&
    !shouldRenderVideo &&
    Boolean(resolvedAssetRef) &&
    isImageRef(resolvedAssetRef) &&
    // Allow slide + image (e.g. left text / right image) by preferring slide when requested.
    !(/slide|outline|ppt|deck|card/.test(sceneType) || Boolean(visual.markdown));
  const shouldRenderSlide =
    !shouldRenderComponent &&
    !shouldRenderChart &&
    !shouldRenderVideo &&
    !shouldRenderImage &&
    (/slide|outline|ppt|deck|card/.test(sceneType) ||
      Boolean(visual.markdown) ||
      Boolean(visual.sceneContent));

  if (shouldRenderComponent && customComponent) {
    const Component = customComponent;
    const segDurationFrames = Math.max(
      1,
      Math.round((active.durationMs / 1000) * fps),
    );
    const segContext: LessonBlockContext = {
      ...context,
      blockDurationFrames: segDurationFrames,
    };
    return <Component {...componentProps} context={segContext} />;
  }

  if (shouldRenderChart && chartConfig) {
    return (
      <ChartCard
        title={chartConfig.title}
        series={chartConfig.series}
        maxValue={chartConfig.maxValue}
        accentColor={
          chartConfig.accentColor ?? context.accentColor ?? colors.accent
        }
        position={chartConfig.position}
        size={chartConfig.size}
      />
    );
  }

  if (shouldRenderVideo && resolvedAssetRef) {
    const src = /^https?:\/\//i.test(resolvedAssetRef)
      ? resolvedAssetRef
      : staticFile(resolvedAssetRef);
    return (
      <AbsoluteFill style={{backgroundColor: colors.background}}>
        <Video
          src={src}
          style={{width: '100%', height: '100%', objectFit: 'cover'}}
        />
      </AbsoluteFill>
    );
  }

  if (shouldRenderImage && resolvedAssetRef) {
    const src = /^https?:\/\//i.test(resolvedAssetRef)
      ? resolvedAssetRef
      : staticFile(resolvedAssetRef);
    return (
      <AbsoluteFill style={{backgroundColor: colors.background}}>
        <img
          alt=""
          src={src}
          style={{width: '100%', height: '100%', objectFit: 'cover'}}
        />
      </AbsoluteFill>
    );
  }

  if (shouldRenderSlide) {
    const slideContent = parseSlideMarkdown(visual.markdown, visual.sceneContent);
    const slideImageSrc =
      resolvedAssetRef && isImageRef(resolvedAssetRef)
        ? (/^https?:\/\//i.test(resolvedAssetRef)
            ? resolvedAssetRef
            : staticFile(resolvedAssetRef))
        : null;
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
            width: '100%',
            maxWidth: 1440,
            padding: '36px 48px',
            borderRadius: 28,
            backgroundColor: colors.panelSoft,
            border: `1px solid ${colors.borderSoft}`,
            boxShadow: `0 20px 50px ${colors.shadow}`,
            transform: `translateY(${(1 - reveal) * 18}px)`,
            opacity: reveal,
            display:
              slideContent.layout === 'columns' || slideImageSrc ? 'grid' : 'block',
            gridTemplateColumns:
              slideContent.layout === 'columns' || slideImageSrc ? '1.1fr 0.9fr' : undefined,
            gap: slideContent.layout === 'columns' || slideImageSrc ? 28 : undefined,
            alignItems: 'start',
          }}
        >
          <div>
            {slideContent.title ? (
              <div
                style={{
                  fontFamily: fonts.display,
                  fontSize: 54,
                  fontWeight: 750,
                  color: colors.text,
                  marginBottom: 10,
                  letterSpacing: '-0.01em',
                }}
              >
                {slideContent.title}
              </div>
            ) : null}
            {slideContent.subtitle ? (
              <div
                style={{
                  fontFamily: fonts.body,
                  fontSize: 24,
                  color: colors.muted,
                  marginBottom: 18,
                }}
              >
                {slideContent.subtitle}
              </div>
            ) : null}

            {slideContent.layout === 'table' && 'table' in slideContent ? (
              <div
                style={{
                  marginTop: 10,
                  overflow: 'hidden',
                  borderRadius: 16,
                  border: `1px solid ${colors.borderSoft}`,
                  backgroundColor: colors.background,
                }}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${slideContent.table.columns.length}, 1fr)`,
                    gap: 0,
                    padding: 14,
                    backgroundColor: colors.panelSoft,
                    borderBottom: `1px solid ${colors.borderSoft}`,
                    fontFamily: fonts.body,
                    fontSize: 14,
                    fontWeight: 800,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    color: colors.muted,
                  }}
                >
                  {slideContent.table.columns.map((c: string) => (
                    <div key={c}>{c}</div>
                  ))}
                </div>
                <div style={{display: 'grid', gap: 0}}>
                  {slideContent.table.rows.map((row: string[], idx: number) => (
                    <div
                      key={`${idx}`}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${row.length}, 1fr)`,
                        padding: 14,
                        borderBottom:
                          idx === slideContent.table.rows.length - 1
                            ? 'none'
                            : `1px solid ${colors.borderSoft}`,
                        fontFamily: fonts.body,
                        fontSize: 18,
                        color: colors.text,
                      }}
                    >
                      {row.map((cell: string, cellIdx: number) => (
                        <div key={`${idx}-${cellIdx}`}>{cell}</div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ) : slideContent.layout === 'columns' && 'columns' in slideContent ? (
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18}}>
                <div>
                  {slideContent.columns.left.paragraphs.map((paragraph: string) => (
                    <div
                      key={paragraph}
                      style={{
                        fontFamily: fonts.body,
                        fontSize: 20,
                        color: colors.text,
                        marginBottom: 10,
                      }}
                    >
                      {paragraph}
                    </div>
                  ))}
                  {slideContent.columns.left.bullets.length ? (
                    <div style={{display: 'grid', gap: 12, marginTop: 6}}>
                      {slideContent.columns.left.bullets.map((bullet: string) => (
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
                <div>
                  {slideContent.columns.right.paragraphs.map((paragraph: string) => (
                    <div
                      key={paragraph}
                      style={{
                        fontFamily: fonts.body,
                        fontSize: 20,
                        color: colors.text,
                        marginBottom: 10,
                      }}
                    >
                      {paragraph}
                    </div>
                  ))}
                  {slideContent.columns.right.bullets.length ? (
                    <div style={{display: 'grid', gap: 12, marginTop: 6}}>
                      {slideContent.columns.right.bullets.map((bullet: string) => (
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
              </div>
            ) : (
              <>
                {slideContent.paragraphs.map((paragraph: string) => (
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
                  <div style={{display: 'grid', gap: 14, marginTop: 8}}>
                    {slideContent.bullets.map((bullet: string) => (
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
              </>
            )}
          </div>

          {slideImageSrc ? (
            <div
              style={{
                width: '100%',
                height: 520,
                borderRadius: 18,
                overflow: 'hidden',
                border: `1px solid ${colors.borderSoft}`,
                backgroundColor: colors.background,
                boxShadow: `0 12px 30px -14px ${colors.shadow}`,
              }}
            >
              <img
                alt=""
                src={slideImageSrc}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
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
          Missing Visual
        </div>
        <div style={{fontSize: 24, fontWeight: 600}}>
          {visual.sceneContent ?? assetRef ?? 'Scene not configured.'}
        </div>
      </div>
    </AbsoluteFill>
  );
};
