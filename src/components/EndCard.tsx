import {AbsoluteFill, staticFile, useCurrentFrame, interpolate, spring} from 'remotion';
import {Background} from './Background';
import {colors, fonts} from '../theme';

type EndCardProps = {
  courseLabel?: string;
  unitLabel?: string;
  lessonLabel?: string;
  lessonTitle?: string;
  heroFile?: string;
  brandLogoFile?: string;
  brandWordmarkFile?: string;
  titleLines?: string[];
  badgeLabel?: string;
  badgeMeta?: string;
  accentColor?: string;
  artFile?: string;
  nextLessonLabel?: string;
  nextLessonTitle?: string;
};

const getArt = (artFile?: string) => (artFile ? staticFile(artFile) : null);

export const EndCard: React.FC<EndCardProps> = ({
  courseLabel,
  unitLabel,
  lessonLabel,
  lessonTitle,
  heroFile,
  brandLogoFile,
  brandWordmarkFile,
  titleLines = ['Lesson Complete', 'Thanks for Watching'],
  badgeLabel,
  badgeMeta,
  accentColor,
  artFile,
  nextLessonLabel,
  nextLessonTitle,
}) => {
  const frame = useCurrentFrame();
  const fps = 30;

  const accent = accentColor ?? colors.accent;
  const coverArt = getArt(artFile);
  const heroSrc = heroFile ? staticFile(heroFile) : null;
  const lockupSrc = brandWordmarkFile
    ? staticFile(brandWordmarkFile)
    : brandLogoFile
      ? null
      : staticFile('brand/logo-full-horizontal.svg');
  const logoSrc =
    brandWordmarkFile || !brandLogoFile ? null : staticFile(brandLogoFile);

  // Animation values
  const logoSpring = spring({frame, fps, config: {damping: 200}});
  const badgeSpring = spring({frame, fps, delay: 8, config: {damping: 200}});
  const titleSpring = spring({frame, fps, delay: 16, config: {damping: 200}});
  const cardSpring = spring({frame, fps, delay: 32, config: {damping: 180}});

  const logoTranslate = interpolate(logoSpring, [0, 1], [-40, 0]);
  const logoOpacity = interpolate(logoSpring, [0, 1], [0, 1]);

  const badgeOpacity = interpolate(badgeSpring, [0, 1], [0, 1]);
  const badgeTranslate = interpolate(badgeSpring, [0, 1], [20, 0]);

  const titleOpacity = interpolate(titleSpring, [0, 1], [0, 1]);
  const titleTranslate = interpolate(titleSpring, [0, 1], [30, 0]);

  const cardTranslate = interpolate(cardSpring, [0, 1], [60, 0]);
  const cardOpacity = interpolate(cardSpring, [0, 1], [0, 1]);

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
            right: -140,
            bottom: -160,
            width: 820,
            opacity: 0.12,
            filter: 'saturate(0.85)',
            pointerEvents: 'none',
          }}
        />
      ) : coverArt ? (
        <img
          alt=""
          src={coverArt}
          style={{
            position: 'absolute',
            right: -120,
            bottom: -140,
            width: 760,
            opacity: 0.12,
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

      {(badgeLabel || badgeMeta) && (
        <div
          style={{
            position: 'absolute',
            left: 92,
            top: 150,
            minWidth: 260,
            padding: '12px 24px',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 18,
            fontSize: 18,
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            backgroundColor: accent,
            border: `1.5px solid ${colors.border}`,
            boxShadow: `0 4px 12px ${colors.shadow}`,
            transform: `translateY(${badgeTranslate}px)`,
            opacity: badgeOpacity,
          }}
        >
          <span>{badgeLabel}</span>
          {badgeMeta ? <span>{badgeMeta}</span> : null}
        </div>
      )}

      <div
        style={{
          position: 'absolute',
          left: 92,
          top: 230,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          transform: `translateY(${titleTranslate}px)`,
          opacity: titleOpacity,
        }}
      >
        {(courseLabel || unitLabel) && (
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
            {courseLabel ? <span>{courseLabel}</span> : null}
            {courseLabel && unitLabel ? (
              <span style={{opacity: 0.4}}>•</span>
            ) : null}
            {unitLabel ? <span>{unitLabel}</span> : null}
          </div>
        )}

        {titleLines.map((line, index) => (
          <div
            key={`${line}-${index}`}
            style={{
              fontSize: index === 0 ? 110 : 64,
              fontWeight: index === 0 ? 800 : 600,
              fontFamily: index === 0 ? fonts.display : fonts.body,
              lineHeight: 1.05,
              textTransform: index === 0 ? 'uppercase' : 'none',
              letterSpacing: index === 0 ? '-0.02em' : 'normal',
              color: index === 0 ? colors.text : colors.muted,
              position: 'relative',
              display: 'inline-block',
            }}
          >
            {line}
            {index === 0 && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 8,
                  left: 0,
                  width: '100%',
                  height: 24,
                  backgroundColor: accent,
                  zIndex: -1,
                  opacity: 0.6,
                }}
              />
            )}
          </div>
        ))}

        {lessonLabel ? (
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
            }}
          >
            {lessonLabel}
          </div>
        ) : null}
      </div>

      <div
        style={{
          position: 'absolute',
          right: 96,
          bottom: 96,
          width: 420,
          padding: '24px 32px',
          borderRadius: 12,
          backgroundColor: colors.background,
          border: `1px solid ${colors.borderSoft}`,
          boxShadow: `0 20px 50px -10px ${colors.shadow}`,
          fontFamily: fonts.body,
          transform: `translateY(${cardTranslate}px)`,
          opacity: cardOpacity,
        }}
      >
        <div
          style={{
            fontSize: 13,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            color: colors.muted,
            marginBottom: 12,
          }}
        >
          {nextLessonLabel ?? 'Next Up'}
        </div>
        <div
          style={{
            fontSize: 28,
            fontWeight: 800,
            fontFamily: fonts.display,
            lineHeight: 1.2,
            color: colors.text,
          }}
        >
          {nextLessonTitle ?? 'Continue the series in the next lesson.'}
        </div>
      </div>
    </AbsoluteFill>
  );
};
