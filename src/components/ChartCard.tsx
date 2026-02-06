import {spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {colors, fonts} from '../theme';
import type {ChartSeriesItem} from '../lesson-config';

type ChartCardProps = {
  title: string;
  series: ChartSeriesItem[];
  maxValue?: number;
  accentColor: string;
  position?: {left: number; top: number};
  size?: {width: number; height: number};
};

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  series,
  maxValue,
  accentColor,
  position,
  size,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const reveal = spring({frame, fps, config: {damping: 200}});
  const width = size?.width ?? 520;
  const height = size?.height ?? 280;
  const barAreaHeight = height - 90;
  const resolvedMax = Math.max(
    1,
    maxValue ?? Math.max(...series.map((item) => item.value)),
  );

  return (
    <div
      style={{
        position: 'absolute',
        left: position?.left ?? 80,
        top: position?.top ?? 520,
        width,
        height,
        padding: '20px 24px',
        borderRadius: 24,
        backgroundColor: colors.panel,
        border: '1px solid rgba(255, 255, 255, 0.12)',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
      }}
    >
      <div
        style={{
          fontFamily: fonts.display,
          fontSize: 20,
          fontWeight: 700,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: colors.muted,
        }}
      >
        {title}
      </div>
      <div style={{display: 'flex', gap: 18, alignItems: 'flex-end'}}>
        {series.map((item) => {
          const ratio = Math.min(1, item.value / resolvedMax);
          const barHeight = Math.max(8, ratio * barAreaHeight * reveal);
          return (
            <div
              key={item.label}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div
                style={{
                  width: '100%',
                  height: barHeight,
                  borderRadius: 12,
                  background: `linear-gradient(180deg, ${accentColor}, rgba(255, 255, 255, 0.1))`,
                  boxShadow: `0 10px 30px ${accentColor}55`,
                }}
              />
              <div
                style={{
                  fontFamily: fonts.body,
                  fontSize: 14,
                  fontWeight: 600,
                  color: colors.text,
                  textAlign: 'center',
                }}
              >
                {item.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
