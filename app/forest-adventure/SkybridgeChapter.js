import Link from 'next/link';

export const SKYBRIDGE_PATH = '/forest-adventure/skybridge';

export default function SkybridgeChapter({ standalone = false, busy = false }) {
  const Card = busy ? 'div' : Link;
  return (
    <Card
      id={standalone ? 'forest-chapters' : undefined}
      href={busy ? undefined : SKYBRIDGE_PATH}
      aria-disabled={busy || undefined}
      className="forest-chapter-card forest-skybridge-card"
      data-tone="violet"
    >
      <span className="forest-card-top"><span>CHAPTER 06 · BONUS</span><span>Time trial</span></span>
      <strong>Skybridge Trials</strong>
      <span className="forest-card-foot">{busy ? 'Available after this run' : <>Race your ghost · No wallet needed <span aria-hidden="true">↗</span></>}</span>
    </Card>
  );
}
