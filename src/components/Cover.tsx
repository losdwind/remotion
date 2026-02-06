import {AbsoluteFill, staticFile, useCurrentFrame, interpolate, spring} from 'remotion';
import {Background} from './Background';
import {colors, fonts} from '../theme';

type CoverProps = {
  courseLabel?: string;
  unitLabel?: string;
  lessonLabel?: string;
  lessonTitle?: string;
  heroFile?: string;
  brandLogoFile?: string;
  brandWordmarkFile?: string;
  accentColor?: string;
  titleLines?: string[];
  badgeLabel?: string;
  badgeMeta?: string;
};

const getStaticAsset = (file: string | undefined, fallback: string) =>
  staticFile(file ?? fallback);

export const Cover: React.FC<CoverProps> = ({
  courseLabel,
  unitLabel,
  lessonLabel,
  lessonTitle,
  heroFile,
  brandLogoFile,
  brandWordmarkFile,
  accentColor,
  titleLines = ['HackQuest', 'Branding', 'Guideline'],
  badgeLabel,
  badgeMeta,
}) => {
  const frame = useCurrentFrame();
  const fps = 30;

  const accent = accentColor ?? colors.accent;
  const resolvedCourse = courseLabel ?? badgeLabel;
  const resolvedUnit = unitLabel ?? badgeMeta;
  const resolvedLessonTitle =
    lessonTitle ?? titleLines[1] ?? titleLines[0] ?? 'Lesson Title';
  const resolvedLessonLabel = lessonLabel ?? titleLines[2];
  const heroSrc = heroFile ? staticFile(heroFile) : null;
  const lockupSrc = brandWordmarkFile
    ? staticFile(brandWordmarkFile)
    : brandLogoFile
      ? null
      : staticFile('brand/logo-full-horizontal.svg');
  const logoSrc =
    brandWordmarkFile || !brandLogoFile ? null : staticFile(brandLogoFile);

  // Animation values - start visible at frame 0
  const logoSpring = spring({frame, fps, config: {damping: 200}});
  const labelsSpring = spring({frame, fps, delay: 0, config: {damping: 200}});
  const titleSpring = spring({frame, fps, delay: 0, config: {damping: 200}});
  const badgeSpring = spring({frame, fps, delay: 0, config: {damping: 180}});

  const logoTranslate = interpolate(logoSpring, [0, 1], [0, 0]);
  const logoOpacity = interpolate(logoSpring, [0, 1], [1, 1]);

  const labelsOpacity = interpolate(labelsSpring, [0, 1], [1, 1]);
  const labelsTranslate = interpolate(labelsSpring, [0, 1], [0, 0]);

  const titleScale = interpolate(titleSpring, [0, 1], [1, 1]);
  const titleOpacity = interpolate(titleSpring, [0, 1], [1, 1]);

  const badgeScale = interpolate(badgeSpring, [0, 1], [1, 1]);
  const badgeOpacity = interpolate(badgeSpring, [0, 1], [1, 1]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.background,
        color: colors.text,
        fontFamily: fonts.display,
      }}
    >
      <Background />

      {heroSrc ? (
        <img
          alt=""
          src={heroSrc}
          style={{
            position: 'absolute',
            right: -120,
            top: 120,
            width: 920,
            opacity: 0.18,
            filter: 'saturate(0.85)',
            pointerEvents: 'none',
          }}
        />
      ) : null}

      <div
        style={{
          position: 'absolute',
          left: 92,
          top: 70,
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          transform: `translateY(${logoTranslate}px)`,
          opacity: logoOpacity,
        }}
      >
        {lockupSrc ? (
          <img
            alt=""
            src={lockupSrc}
            style={{
              height: 44,
              display: 'block',
            }}
          />
        ) : logoSrc ? (
          <img
            alt=""
            src={logoSrc}
            style={{
              width: 52,
              height: 52,
              display: 'block',
            }}
          />
        ) : null}
      </div>

      <div
        style={{
          position: 'absolute',
          left: 92,
          top: 190,
          width: 960,
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
          transform: `translateY(${labelsTranslate}px)`,
          opacity: labelsOpacity,
        }}
      >
        {(resolvedCourse || resolvedUnit) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              fontFamily: fonts.body,
              fontSize: 14,
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.22em',
              color: colors.muted,
            }}
          >
            {resolvedCourse ? <span>{resolvedCourse}</span> : null}
            {resolvedCourse && resolvedUnit ? (
              <span style={{opacity: 0.4}}>•</span>
            ) : null}
            {resolvedUnit ? <span>{resolvedUnit}</span> : null}
          </div>
        )}

        <div
          style={{
            fontSize: 98,
            fontWeight: 700,
            lineHeight: 1.05,
            textTransform: 'capitalize',
            letterSpacing: '-0.01em',
            transform: `scale(${titleScale})`,
            opacity: titleOpacity,
            transformOrigin: 'top left',
          }}
        >
          {resolvedLessonTitle}
        </div>

        {resolvedLessonLabel ? (
          <div
            style={{
              alignSelf: 'flex-start',
              marginTop: 12,
              padding: '8px 16px',
              borderRadius: 6,
              backgroundColor: accent,
              border: `1.5px solid ${colors.border}`,
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              boxShadow: `0 2px 8px ${colors.shadow}`,
              transform: `scale(${badgeScale})`,
              opacity: badgeOpacity,
            }}
          >
            {resolvedLessonLabel}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
