import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {z} from 'zod';

import type {LessonBlockContext} from '../../lesson-config';
import {colors, fonts, tokens} from '../../theme';

export const CalloutScenePropsSchema = z
  .object({
    title: z.string(),
    body: z.string(),
  })
  .strict();

export type CalloutSceneProps = z.infer<typeof CalloutScenePropsSchema>;

export const CalloutScene: React.FC<{
  title: string;
  body: string;
  context: LessonBlockContext;
}> = ({title, body, context}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  const reveal = spring({frame, fps, config: {damping: 200}});
  const y = interpolate(reveal, [0, 1], [24, 0]);
  const opacity = interpolate(reveal, [0, 1], [0, 1]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.background,
        padding: 96,
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 1280,
          margin: '0 auto',
          padding: '40px 44px',
          borderRadius: 28,
          border: 'none',
          backgroundColor: colors.panelSoft,
          boxShadow: tokens.shadow.card,
          transform: `translateY(${y}px)`,
          opacity,
        }}
      >
        <div
          style={{
            fontFamily: fonts.brand,
            fontSize: 14,
            fontWeight: 800,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: colors.muted,
            marginBottom: 14,
          }}
        >
          Key Point
        </div>
        <div
          style={{
            fontFamily: fonts.display,
            fontSize: 56,
            fontWeight: 800,
            letterSpacing: '-0.01em',
            color: colors.text,
            marginBottom: 18,
            lineHeight: 1.05,
          }}
        >
          {title}
        </div>
        <div
          style={{
            fontFamily: fonts.body,
            fontSize: 26,
            lineHeight: 1.35,
            color: colors.text,
            maxWidth: 980,
          }}
        >
          {body}
        </div>
      </div>
    </AbsoluteFill>
  );
};
