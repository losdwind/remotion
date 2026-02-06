import {AbsoluteFill, staticFile} from 'remotion';
import {Background} from './Background';
import {colors, fonts} from '../theme';

type EndCardProps = {
  titleLines?: string[];
  badgeLabel?: string;
  badgeMeta?: string;
  accentColor?: string;
  artFile?: string;
  nextLessonLabel?: string;
  nextLessonTitle?: string;
};

const getArt = (artFile?: string) => staticFile(artFile ?? 'cover/cover.svg');

export const EndCard: React.FC<EndCardProps> = ({
  titleLines = ['Lesson Complete', 'Thanks for Watching'],
  badgeLabel = 'HackQuest',
  badgeMeta,
  accentColor,
  artFile,
  nextLessonLabel,
  nextLessonTitle,
}) => {
  const accent = accentColor ?? colors.accent;
  const coverArt = getArt(artFile);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.background,
        color: colors.text,
        fontFamily: fonts.display,
      }}
    >
      <Background />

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

      {(badgeLabel || badgeMeta) && (
        <div
          style={{
            position: 'absolute',
            left: 92,
            top: 74,
            minWidth: 260,
            padding: '10px 18px',
            borderRadius: 999,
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
          top: 210,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        {titleLines.map((line, index) => (
          <div
            key={`${line}-${index}`}
            style={{
              fontSize: index === 0 ? 84 : 100,
              fontWeight: 700,
              lineHeight: 1.05,
              textTransform: 'capitalize',
              whiteSpace: 'nowrap',
            }}
          >
            {line}
          </div>
        ))}
      </div>

      <div
        style={{
          position: 'absolute',
          right: 96,
          bottom: 96,
          width: 420,
          padding: '22px 26px',
          borderRadius: 20,
          backgroundColor: 'rgba(255, 255, 255, 0.9)',
          border: `1px solid ${colors.borderSoft}`,
          boxShadow: `0 16px 40px ${colors.shadow}`,
          fontFamily: fonts.body,
        }}
      >
        <div
          style={{
            fontSize: 16,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            color: colors.muted,
            marginBottom: 10,
          }}
        >
          {nextLessonLabel ?? 'Next Up'}
        </div>
        <div
          style={{
            fontSize: 24,
            fontWeight: 700,
            color: colors.text,
          }}
        >
          {nextLessonTitle ?? 'Continue the series in the next lesson.'}
        </div>
      </div>
    </AbsoluteFill>
  );
};
