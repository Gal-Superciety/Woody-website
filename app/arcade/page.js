import Image from 'next/image';
import Link from 'next/link';
import ForestActivityStats from '../components/ForestActivityStats';
import styles from './ArcadeHub.module.css';

export const metadata = {
  title: 'WOODY Arcade | Forest Adventure & Mini Games',
  description: 'Explore Forest Adventure and free mini-game demos in the WOODY universe.',
};

const games = [
  {
    href: '/forest-adventure',
    kind: 'forest',
    number: '01',
    type: 'PLATFORM ADVENTURE',
    name: 'Forest Adventure',
    description: 'Cross five chapters, escape the dragons and race the clock in Coin Rush.',
    tags: ['5 chapters', 'Touch & keyboard', 'Player records'],
    action: 'Explore Forest Adventure',
  },
  {
    href: '/woody-casino',
    kind: 'demo',
    number: '02',
    type: 'CASUAL DEMOS',
    name: 'Mini Games',
    description: 'Try Lucky Fruits, Forest Wheel and Blackjack with fictional credits.',
    tags: ['3 mini games', 'No wallet needed', 'No real prizes'],
    action: 'Explore Mini Games',
  },
];

function CardArt({ kind }) {
  return kind === 'forest' ? (
    <div className={styles.art} aria-hidden="true">
      <svg viewBox="0 0 480 160" preserveAspectRatio="xMidYMax slice">
        <circle cx="346" cy="48" r="44" fill="#c7ed9f" opacity=".58" />
        <path d="M0 117 85 60l55 36 58-43 81 62 77-41 124 48v38H0Z" fill="#31655b" />
        <path d="M0 139 98 105l91 32 91-25 64 18 136-21v51H0Z" fill="#19433f" />
        <path d="M0 149l98-15 76 8 103-13 68 10 135-7v28H0Z" fill="#102927" />
        <path d="M44 38 14 112h16l-20 23h69l-18-23h13Zm76 25-26 57h11l-14 17h57l-14-17h11Zm294-44-31 81h17l-26 31h80l-22-31h15Z" fill="#0b2523" />
        <path d="M165 160c74-31 135-11 184-32-66 16-132-6-221 32Z" fill="#c1df8d" opacity=".55" />
      </svg>
    </div>
  ) : (
    <div className={styles.art} aria-hidden="true">
      <svg viewBox="0 0 480 160" preserveAspectRatio="xMidYMid slice">
        <path d="M-25 155 201-20M58 190 326-12M164 184 436-21M263 181 505 0" stroke="#f1b067" strokeWidth="1" opacity=".24" />
        <circle cx="344" cy="79" r="55" fill="#261b27" stroke="#fcca86" strokeWidth="3" />
        <circle cx="344" cy="79" r="44" fill="none" stroke="#ac7454" strokeDasharray="3 9" />
        <path d="M327 67l7 25 10-19 10 19 8-25" fill="none" stroke="#ffdea1" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <g transform="rotate(-16 204 84)">
          <rect x="176" y="46" width="56" height="76" rx="8" fill="#f3d9ac" stroke="#fff1d2" />
          <path d="m205 61-14 21 14 21 14-21Z" fill="#ad483b" />
        </g>
        <path d="M80 60h24M92 48v24M414 113h18m-9-9v18" stroke="#ffdc99" strokeWidth="2" opacity=".85" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export default function ArcadeHub() {
  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>WOODY UNIVERSE <span>/</span> ARCADE</p>
            <h1>WOODY <em>Arcade</em></h1>
            <p className={styles.intro}>Explore the forest campaign, race your own ghost, or try a free mini-game demo.</p>
            <Link href="/profile" className={styles.profile}>My player profile <span aria-hidden="true">↗</span></Link>
          </div>
          <div className={styles.mascot} aria-hidden="true">
            <Image src="/woody-hero.png" alt="" width={729} height={1024} sizes="(max-width: 580px) 118px, 250px" priority />
          </div>
        </header>
        <Link href="/forest-adventure/skybridge" className={styles.feature}>
          <div>
            <p className={styles.kicker}>FOREST ADVENTURE / CHAPTER 06 BONUS</p>
            <h2>Skybridge Trials</h2>
            <p>Race across the canopy, earn a medal and challenge your personal-best ghost.</p>
          </div>
          <span className={styles.featureAction}>Start free trial ↗</span>
        </Link>
        <section aria-labelledby="arcade-games">
          <h2 className={styles.sectionTitle} id="arcade-games">Choose a game</h2>
          <div className={styles.grid}>
            {games.map(game => (
              <Link key={game.href} href={game.href} className={styles.card} data-kind={game.kind}>
                <div className={styles.cardTop}><span>{game.type}</span><span>{game.number}</span></div>
                <CardArt kind={game.kind} />
                <div className={styles.cardBody}>
                  <h3>{game.name}</h3>
                  <p>{game.description}</p>
                  <ul aria-label="Game features" className={styles.tags}>{game.tags.map(tag => <li key={tag}>{tag}</li>)}</ul>
                  <span className={styles.action}>{game.action} <span aria-hidden="true">↗</span></span>
                </div>
              </Link>
            ))}
          </div>
        </section>
        <div className={styles.activity}>
          <ForestActivityStats />
        </div>
        <p className={styles.note}>Mini-game credits never leave the demo and have no monetary value. Forest Adventure scores are not currently eligible for token rewards.</p>
      </div>
    </main>
  );
}
