import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {z} from 'zod';

import type {LessonBlockContext} from '../../lesson-config';
import {colors, fonts} from '../../theme';
import type {StoryboardInjected} from '../types';
import {CardShell} from './CardShell';

export const TableCardPropsSchema = z
  .object({
    title: z.string(),
    columns: z.array(z.string()).min(1),
    rows: z.array(z.array(z.string())),
  })
  .strict()
  .superRefine((val, ctx) => {
    for (let i = 0; i < val.rows.length; i += 1) {
      if (val.rows[i]?.length !== val.columns.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rows', i],
          message: `Row ${i} must have ${val.columns.length} columns`,
        });
      }
    }
  });

export type TableCardProps = z.infer<typeof TableCardPropsSchema>;

export const TableCard: React.FC<
  TableCardProps & {context: LessonBlockContext; hq?: StoryboardInjected}
> = ({title, columns, rows}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const reveal = spring({frame, fps, config: {damping: 200}});
  const y = interpolate(reveal, [0, 1], [18, 0]);
  const opacity = interpolate(reveal, [0, 1], [0, 1]);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.background,
        padding: 96,
        justifyContent: 'center',
      }}
    >
      <div style={{transform: `translateY(${y}px)`, opacity}}>
        <CardShell eyebrow="Table" title={title}>
          <div
            style={{
              marginTop: 12,
              borderRadius: 20,
              overflow: 'hidden',
              backgroundColor: colors.background,
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${columns.length}, 1fr)`,
                gap: 0,
                padding: 14,
                backgroundColor: colors.panelSoft,
                fontFamily: fonts.brand,
                fontSize: 12,
                fontWeight: 900,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: colors.muted,
              }}
            >
              {columns.map((c) => (
                <div key={c}>{c}</div>
              ))}
            </div>
            <div style={{display: 'flex', flexDirection: 'column'}}>
              {rows.map((r, rowIdx) => (
                <div
                  key={rowIdx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${columns.length}, 1fr)`,
                    gap: 0,
                    padding: 14,
                    fontFamily: fonts.body,
                    fontSize: 18,
                    color: colors.text,
                    backgroundColor: rowIdx % 2 === 0 ? colors.background : colors.panelSoft,
                  }}
                >
                  {r.map((cell, cellIdx) => (
                    <div key={cellIdx} style={{paddingRight: 10}}>
                      {cell}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </CardShell>
      </div>
    </AbsoluteFill>
  );
};
