import {AbsoluteFill, Sequence, useVideoConfig} from 'remotion';

export type LessonWithCoverRenderContext = {
  contentDurationFrames: number;
  coverFrames: number;
  outroFrames: number;
  fps: number;
  durationInFrames: number;
};

type LessonWithCoverProps = {
  cover: React.ReactNode;
  outro?: React.ReactNode;
  children: (context: LessonWithCoverRenderContext) => React.ReactNode;
  showCover?: boolean;
  coverDurationFrames?: number;
  showOutro?: boolean;
  outroDurationFrames?: number;
};

export const LessonWithCover: React.FC<LessonWithCoverProps> = ({
  cover,
  outro,
  children,
  showCover = true,
  coverDurationFrames,
  showOutro = false,
  outroDurationFrames,
}) => {
  const {fps, durationInFrames} = useVideoConfig();
  const resolvedCoverDuration = Math.max(
    1,
    coverDurationFrames ?? Math.round(3 * fps),
  );
  const resolvedOutroDuration = Math.max(
    1,
    outroDurationFrames ?? resolvedCoverDuration,
  );
  const coverFrames = showCover ? resolvedCoverDuration : 0;
  const outroFrames = showOutro ? resolvedOutroDuration : 0;
  const contentDurationFrames = Math.max(
    1,
    durationInFrames - coverFrames - outroFrames,
  );

  return (
    <AbsoluteFill>
      {showCover ? (
        <Sequence durationInFrames={resolvedCoverDuration}>{cover}</Sequence>
      ) : null}

      <Sequence from={coverFrames} durationInFrames={contentDurationFrames}>
        {children({
          contentDurationFrames,
          coverFrames,
          outroFrames,
          fps,
          durationInFrames,
        })}
      </Sequence>

      {showOutro && outro ? (
        <Sequence
          from={coverFrames + contentDurationFrames}
          durationInFrames={resolvedOutroDuration}
        >
          {outro}
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};
