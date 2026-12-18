'use client';

import { useEffect, useReducer, useRef } from 'react';
import Link from 'next/link';
import styles from './WoodyMiniGames.module.css';
import {
  createRoundOutcome, demoReducer, formatCredits, handValue, initialDemoState, WHEEL_GRADIENT,
} from './miniGamesScore.mjs';

const RULES = {
  slots: 'Five lines: three rows and two diagonals. Each match returns 5× the demo bet.',
  roulette: 'Total return: 2× for red or black, 4× for green.',
  blackjack: 'Dealer stands on 17. Natural blackjack pays 3:2; an equal hand returns your bet.',
};

export default function WoodyMiniGames() {
  const table = useRef(null);
  const [state, dispatch] = useReducer(demoReducer, undefined, initialDemoState);
  const {cards, credits, game, message, messageType, reels, rouletteColor, round, settlement, wager, wheelTurn, winningCells} = state;
  const spinning = round?.game === 'slots';
  const wheelSpinning = round?.game === 'roulette';
  const roundActive = Boolean(round);

  useEffect(() => {
    if (!round || round.game === 'blackjack') return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(
      () => dispatch({type: 'reveal', id: round.id}),
      reduceMotion ? 0 : round.game === 'slots' ? 750 : 3500,
    );
    return () => window.clearTimeout(timer);
  }, [round]);

  const reset = () => dispatch({type: 'reset'});
  const chooseGame = id => {
    dispatch({type: 'game', game: id});
    table.current?.focus({preventScroll: true});
    table.current?.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };
  const setBet = change => dispatch({type: 'bet', change});
  const setRouletteColor = color => dispatch({type: 'color', color});
  const play = () => {
    if (!roundActive) dispatch({type: 'start', game, outcome: createRoundOutcome(game)});
  };
  const hit = () => dispatch({type: 'hit', id: round?.id});
  const stand = () => dispatch({type: 'stand', id: round?.id});
  const title = game === 'slots' ? 'Lucky Fruits' : game === 'roulette' ? 'Forest Wheel' : 'Blackjack';

  return <>
    <main className={styles.page}>
      <div className={styles.container}>
        <div className={styles.breadcrumb}><Link href="/arcade">WOODY ARCADE</Link><span>/</span><strong>MINI GAMES</strong></div>
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <div className={styles.kicker}><span className={styles.dot} /> A NEW WOODY EXPERIENCE</div>
            <h1>MINI GAMES<br/><em>IN THE FOREST.</em></h1>
            <p>Take a break between adventures. Try the games with demo credits and see what the WOODY arcade could become.</p>
            <a className={styles.cta} href="#games">CHOOSE A GAME <span>↓</span></a>
          </div>
          <div className={styles.heroArt} aria-hidden="true"><div className={styles.orbitOne}/><div className={styles.orbitTwo}/><div className={styles.moon}/><div className={styles.mascot}><span>W</span></div><i>✦</i><b>+25</b></div>
          <div className={styles.creditCard}><span>DEMO CREDITS</span><strong>◉ {formatCredits(credits)}</strong><small>Fictional · no real value</small></div>
        </section>

        <section className={styles.walletSection} aria-label="WOODY player account">
          <div className={styles.sectionHeader}>
            <div><div className={styles.kicker}>ONE WALLET · ONE PLAYER PROFILE</div><h2>Bring your WOODY ID</h2></div>
            <span>SHARED ACROSS WOODY GAMES</span>
          </div>
          <p className={styles.walletNote}>Manage xPortal and your player name in one place. The games below remain free demos; no real WOODY or EGLD is wagered.</p>
          <Link href="/profile?returnTo=%2Fwoody-casino" className="cta cta-orange mt-4 inline-flex px-5 py-3 text-sm font-bold">
            Open my player profile →
          </Link>
        </section>

        <section id="games" className={styles.games}>
          <div className={styles.sectionHeader}><div><div className={styles.kicker}>PICK YOUR NEXT MOVE</div><h2>Games in the woods</h2></div><span>03 GAMES · DEMO MODE</span></div>
          <div className={styles.gameGrid}>
            {[['slots','🍒','Lucky Fruits','Match the symbols.'],['roulette','◎','Forest Wheel','Pick a color and spin.'],['blackjack','♠','Blackjack','Get close to 21.']].map(([id,icon,name,desc])=><button key={id} onClick={()=>chooseGame(id)} disabled={roundActive} className={`${styles.gameCard} ${game===id?styles.active:''}`} aria-pressed={game===id}><span className={styles.gameIcon}>{icon}</span><strong>{name}</strong><small>{desc}</small><span className={styles.playLabel}>PLAY ↗</span></button>)}
          </div>
        </section>

        <section ref={table} className={styles.table} tabIndex={-1} aria-labelledby="mini-game-title">
          <header className={styles.tableHeader}><div><div className={styles.kicker}>NOW PLAYING</div><h2 id="mini-game-title">{title}</h2></div><span className={styles.live}><i/> DEMO</span></header>
          <div className={styles.playArea}>
            {game==='slots' && <><div className={styles.slotFrame}><div className={`${styles.reels} ${spinning?styles.reelsSpinning:''}`}>{reels.map((icon,i)=><div key={i} className={`${styles.reel} ${spinning?styles.bounce:''} ${winningCells.includes(i)?styles.winningReel:''}`}>{spinning?'✦':icon}</div>)}</div></div><div className={styles.paylineLabel}>5 WIN LINES <span>3 × 3</span></div></>}
            {game==='roulette' && <><span className={`${styles.pointer} ${wheelSpinning?styles.pointerActive:''}`}>▼</span><div className={styles.wheel} style={{transform:`rotate(${wheelTurn}deg)`, background: WHEEL_GRADIENT}}><span>W</span></div><div className={styles.colors}>{[['red','RED'],['black','BLACK'],['green','GREEN']].map(([color,label])=><button key={color} onClick={()=>setRouletteColor(color)} disabled={roundActive} className={`${styles.color} ${styles[color]} ${rouletteColor===color?styles.colorActive:''}`} aria-pressed={rouletteColor===color}>{label}</button>)}</div></>}
            {game==='blackjack' && cards && <div className={styles.hands}><div><small>YOU <b>{handValue(cards.player)}</b></small><div className={styles.cardRow}>{cards.player.map((card,i)=><PlayingCard card={card} key={i}/>)}</div></div><span>VS</span><div><small>DEALER <b>{cards.done?handValue(cards.dealer):'?'}</b></small><div className={styles.cardRow}>{cards.dealer.map((card,i)=><PlayingCard card={card} hidden={i===1&&!cards.done} key={i}/>)}</div></div></div>}
            {game==='blackjack' && !cards && <div className={styles.blackjackIntro}><span>♠</span><b>21</b><small>Deal yourself in.</small></div>}
            <div role="status" className={`${styles.message} ${messageType==='win'?styles.messageWin:messageType==='loss'?styles.messageLoss:''}`}>{message}</div>
            {settlement && <dl className={styles.roundSummary} aria-label="Round settlement">
              <div><dt>Gross return</dt><dd>{formatCredits(settlement.gross)}</dd></div>
              <div><dt>Net change</dt><dd>{settlement.net > 0 ? '+' : ''}{formatCredits(settlement.net)}</dd></div>
              <div><dt>Demo balance</dt><dd>{formatCredits(settlement.balance)}</dd></div>
            </dl>}
            <p className={styles.rulesNote}>{RULES[game]}</p>
            <div className={styles.controls}><span className={styles.betLabel}>DEMO BET</span><div className={styles.betControl}><button onClick={()=>setBet(-5)} disabled={roundActive || wager <= 5} aria-label="Decrease demo bet">−</button><strong>{wager}</strong><button onClick={()=>setBet(5)} disabled={roundActive || wager >= 200} aria-label="Increase demo bet">+</button></div>{game==='blackjack'&&cards&&!cards.done?<><button className={styles.secondaryButton} onClick={hit}>HIT</button><button className={styles.secondaryButton} onClick={stand}>STAND</button></>:<button className={styles.primaryButton} onClick={play} disabled={roundActive}>{spinning||wheelSpinning?'PLAYING…':'PLAY ROUND'}</button>}</div>
          </div>
        </section>

        <aside className={styles.notice}><span>✳</span><div><strong>Just a demo</strong><p>Credits are fictional, stay in your browser and cannot be purchased, transferred or withdrawn. No wallet or real WOODY tokens are connected.</p></div><button onClick={reset}>RESET DEMO</button></aside>
        <footer className={styles.footer}><span>WOODY ARCADE / MINI GAMES</span><a href="/forest-adventure">PLAY FOREST ADVENTURE ↗</a></footer>
      </div>
    </main>
  </>;
}

function PlayingCard({card,hidden=false}) {
  return <div className={`${styles.playingCard} ${['♥','♦'].includes(card.suit)?styles.redCard:''} ${hidden?styles.hiddenCard:''}`}>{hidden?<span/>:<><span>{card.rank}</span><span className={styles.suit}>{card.suit}</span></>}</div>;
}
