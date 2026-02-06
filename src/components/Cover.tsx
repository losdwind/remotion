import {AbsoluteFill, staticFile} from 'remotion';
import {fonts} from '../theme';

type CoverProps = {
  titleLines?: string[];
  badgeLabel?: string;
  badgeMeta?: string;
  artFile?: string;
};

const getCoverArt = (artFile?: string) =>
  staticFile(artFile ?? 'cover/cover.svg');

export const Cover: React.FC<CoverProps> = ({
  titleLines = ['HackQuest', 'Branding', 'Guideline'],
  badgeLabel = 'Branding Guideline',
  badgeMeta = '@2023',
  artFile,
}) => {
  const coverArt = getCoverArt(artFile);
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#FFFFFF',
        color: '#000000',
        fontFamily: fonts.brand,
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: '20.18%',
          right: '3.33%',
          bottom: '8.46%',
          left: '62.19%',
          backgroundColor: '#EDEDED',
          border: '1.063px dashed #000000',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: '18.3%',
          right: '4.39%',
          bottom: '10.34%',
          left: '61.13%',
          backgroundColor: '#FFFFFF',
          border: '1.063px solid #000000',
        }}
      />

      <img
        alt=""
        src={coverArt}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      />

      <div
        style={{
          position: 'absolute',
          left: 92,
          top: 73,
          width: 414,
          height: 52,
          backgroundColor: '#FFE866',
          border: '1.2px solid #000000',
          borderRadius: 104.589,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          fontSize: 22,
          fontWeight: 500,
          lineHeight: 1,
        }}
      >
        <span>{badgeLabel}</span>
        <span style={{textAlign: 'right'}}>{badgeMeta}</span>
      </div>

      <div
        style={{
          position: 'absolute',
          left: 92,
          top: 236,
          fontSize: 140,
          fontWeight: 700,
          lineHeight: '155px',
          textTransform: 'capitalize',
          whiteSpace: 'nowrap',
        }}
      >
        {titleLines.map((line, index) => (
          <div key={`${line}-${index}`}>{line}</div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
