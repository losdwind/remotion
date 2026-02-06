import {Composition, Folder} from 'remotion';
import {Cover} from './components/Cover';
import {lessonRegistry} from './lesson-registry';

const WIDTH = 1920;
const HEIGHT = 1080;

export const RemotionRoot: React.FC = () => {
  const nextById = lessonRegistry.reduce<
    Record<string, {label: string; title: string} | null>
  >((acc, entry) => {
    const courseEntries = lessonRegistry.filter(
      (item) => item.config.courseId === entry.config.courseId,
    );
    const currentIndex = courseEntries.indexOf(entry);
    const nextEntry = courseEntries[currentIndex + 1];

    if (!nextEntry) {
      acc[entry.config.id] = null;
      return acc;
    }

    const match = nextEntry.config.lessonId.match(/lesson-(\d+)/i);
    const fallbackNumber = currentIndex + 2;
    const nextNumber = match ? Number(match[1]) : fallbackNumber;
    const nextLabel = Number.isFinite(nextNumber)
      ? `Lesson ${nextNumber}`
      : `Lesson ${fallbackNumber}`;

    acc[entry.config.id] = {
      label: nextLabel,
      title: nextEntry.config.title,
    };
    return acc;
  }, {});

  const grouped = lessonRegistry.reduce<Record<string, typeof lessonRegistry>>(
    (acc, entry) => {
      const key = entry.folder ?? entry.config.courseId ?? 'lessons';
      if (!acc[key]) acc[key] = [];
      acc[key].push(entry);
      return acc;
    },
    {},
  );

  return (
    <>
      {Object.entries(grouped).map(([folderName, entries]) => (
        <Folder key={folderName} name={folderName}>
          {entries.flatMap((entry) => {
            const coverFrames = entry.config.cover.enabled
              ? entry.config.cover.durationFrames
              : 0;
            const outroFrames = entry.config.outro?.enabled
              ? entry.config.outro.durationFrames
              : 0;
            const totalFrames =
              entry.config.durationInFrames + coverFrames + outroFrames;

            const compositions = [];
            const nextMeta = nextById[entry.config.id] ?? null;
            const defaultProps = {
              ...entry.defaultProps,
              ...(nextMeta
                ? {
                    nextLessonLabel: nextMeta.label,
                    nextLessonTitle: nextMeta.title,
                  }
                : {}),
            };

            if (entry.config.cover.enabled) {
              compositions.push(
                <Composition
                  key={`${entry.config.id}-cover`}
                  id={`${entry.config.id}-cover`}
                  component={Cover}
                  fps={entry.config.fps}
                  width={WIDTH}
                  height={HEIGHT}
                  durationInFrames={Math.max(1, coverFrames)}
                  defaultProps={{
                    courseLabel: entry.config.cover.courseLabel,
                    unitLabel: entry.config.cover.unitLabel,
                    lessonLabel: entry.config.cover.lessonLabel,
                    lessonTitle: entry.config.cover.lessonTitle,
                    heroFile: entry.config.cover.heroFile,
                    brandLogoFile: entry.config.cover.brandLogoFile,
                    brandWordmarkFile: entry.config.cover.brandWordmarkFile,
                    titleLines: entry.config.cover.titleLines,
                    badgeLabel: entry.config.cover.badgeLabel,
                    badgeMeta: entry.config.cover.badgeMeta,
                  }}
                />,
              );
            }

            compositions.push(
              <Composition
                key={entry.config.id}
                id={entry.config.id}
                component={entry.component}
                fps={entry.config.fps}
                width={WIDTH}
                height={HEIGHT}
                durationInFrames={totalFrames}
                defaultProps={defaultProps}
              />,
            );

            return compositions;
          })}
        </Folder>
      ))}
    </>
  );
};
