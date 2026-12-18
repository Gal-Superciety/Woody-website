/** Browser-only fictional credit ledger. Each integer unit is half a demo credit. */
const UNITS_PER_CREDIT = 2;
const STARTING_CREDITS = 1000;
const STARTING_BET = 25;
const MIN_BET = 5;
const MAX_BET = 200;

export const SLOT_ICONS = ['🍒', '🍋', '🍇', '🍉', '⭐', '🌿'];
const STARTING_REELS = ['🍒','⭐','🌿','🍋','🍒','🍉','🌿','⭐','🍒'];
export const SLOT_PAYLINES = [[0,1,2],[3,4,5],[6,7,8],[0,4,8],[2,4,6]];
export const WHEEL_SECTORS = ['red','black','red','black','green','red','black','red','black','green','red','black'];
const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const DECK = SUITS.flatMap(suit => RANKS.map(rank => ({ rank, suit })));
const GAMES = ['slots', 'roulette', 'blackjack'];
const WHEEL_STEP = 360 / WHEEL_SECTORS.length;
const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

export const formatCredits = units => formatter.format(units / UNITS_PER_CREDIT);

export const WHEEL_GRADIENT = `conic-gradient(${WHEEL_SECTORS.map((color, i) => {
  const fallbacks = { red: '#ad413d', black: '#121820', green: '#2c7646' };
  return `var(--wheel-${color}, ${fallbacks[color]}) ${i * WHEEL_STEP}deg ${(i + 1) * WHEEL_STEP}deg`;
}).join(', ')})`;

export function wheelTurnForSector(turn, sector) {
  const currentAngle = (turn % 360 + 360) % 360;
  const targetAngle = 360 - (sector + 0.5) * WHEEL_STEP;
  return turn + 7 * 360 + (targetAngle - currentAngle + 360) % 360;
}

export function scoreSlots(reels) {
  const winningLines = SLOT_PAYLINES.filter(([a,b,c]) => reels[a] === reels[b] && reels[b] === reels[c]);
  return { lines: winningLines.length, winningCells: [...new Set(winningLines.flat())] };
}

export function handValue(hand) {
  let total = 0;
  let aces = 0;
  for (const {rank} of hand) {
    total += rank === 'A' ? 11 : ['J', 'Q', 'K'].includes(rank) ? 10 : Number(rank);
    if (rank === 'A') aces++;
  }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

const natural = hand => hand.length === 2 && handValue(hand) === 21;

export function createRoundOutcome(game, rng = Math.random) {
  if (game === 'slots') return Array.from({length: 9}, () => SLOT_ICONS[Math.floor(rng() * SLOT_ICONS.length)]);
  if (game === 'roulette') return Math.floor(rng() * WHEEL_SECTORS.length);
  const deck = [...DECK];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function initialDemoState() {
  return {
    credits: STARTING_CREDITS * UNITS_PER_CREDIT, wager: STARTING_BET, game: 'slots', nextId: 1,
    round: null, settlement: null, reels: STARTING_REELS, winningCells: [], rouletteColor: 'red',
    wheelTurn: 0, cards: null, message: 'Choose a game and try it with demo credits.', messageType: '',
  };
}

function settle(state, gross, message, messageType = '') {
  // A committed reservation can produce only one settlement.
  if (!state.round) return state;
  const { id, stake } = state.round;
  const balance = state.credits + gross;
  return {
    ...state, credits: balance, round: null,
    settlement: { id, gross, net: gross - stake, balance }, message, messageType,
  };
}

function finishBlackjack(state, cards) {
  const {player, dealer} = cards;
  const done = {...state, cards: {player, dealer, done: true}};
  const stake = state.round.stake;
  const playerTotal = handValue(player);
  const dealerTotal = handValue(dealer);
  const playerNatural = natural(player);
  const dealerNatural = natural(dealer);
  if (playerTotal > 21) return settle(done, 0, `You went over 21 (${playerTotal}).`, 'loss');
  if (playerNatural && dealerNatural) return settle(done, stake, 'Both have blackjack. Push.');
  if (playerNatural) return settle(done, stake * 5 / 2, 'Natural blackjack. Pays 3:2.', 'win');
  if (dealerNatural) return settle(done, 0, 'Dealer has blackjack.', 'loss');
  if (dealerTotal > 21 || playerTotal > dealerTotal) {
    return settle(done, stake * 2, `You won: ${playerTotal} to ${dealerTotal}.`, 'win');
  }
  if (playerTotal === dealerTotal) return settle(done, stake, `Push: ${playerTotal} to ${dealerTotal}.`);
  return settle(done, 0, `Dealer wins: ${playerTotal} to ${dealerTotal}.`, 'loss');
}

function stand(state, cards) {
  const dealer = [...cards.dealer];
  const deck = [...cards.deck];
  while (handValue(dealer) < 17 && deck.length) dealer.push(deck.shift());
  return finishBlackjack(state, {...cards, dealer});
}

function startRound(state, action) {
  if (state.round || action.game !== state.game) return state;
  const stake = state.wager * UNITS_PER_CREDIT;
  if (state.credits < stake) {
    return {...state, settlement: null, message: 'Not enough demo credits. Reset for 1,000 fictional credits.', messageType: 'loss'};
  }
  let round = {id: state.nextId, stake, game: state.game};
  const started = {
    ...state, credits: state.credits - stake, nextId: state.nextId + 1, settlement: null,
    messageType: '', winningCells: [],
  };
  if (state.game === 'slots') {
    round = {...round, outcome: action.outcome};
    return {...started, round, message: 'The reels are spinning…'};
  }
  if (state.game === 'roulette') {
    round = {...round, outcome: WHEEL_SECTORS[action.outcome], color: state.rouletteColor};
    return {...started, round, wheelTurn: wheelTurnForSector(state.wheelTurn, action.outcome), message: 'The wheel is spinning…'};
  }
  const [p1, d1, p2, d2, ...deck] = action.outcome;
  const cards = {player: [p1,p2], dealer: [d1,d2], deck, done: false};
  if (natural(cards.player) || natural(cards.dealer)) return finishBlackjack({...started, round}, cards);
  return {...started, round, cards, message: 'Hit or stand.'};
}

export function demoReducer(state, action) {
  switch (action.type) {
    case 'reset':
      return {...initialDemoState(), game: state.game, nextId: state.nextId,
        message: 'Demo reset. You received 1,000 fictional credits.'};
    case 'game':
      if (state.round || !GAMES.includes(action.game) || action.game === state.game) return state;
      return {...state, game: action.game, cards: null, winningCells: [], settlement: null,
        message: 'Choose a demo bet and start a round.', messageType: ''};
    case 'bet':
      if (state.round || ![5, -5].includes(action.change)) return state;
      return {...state, wager: Math.max(MIN_BET, Math.min(MAX_BET, state.wager + action.change))};
    case 'color':
      if (state.round || !WHEEL_SECTORS.includes(action.color)) return state;
      return {...state, rouletteColor: action.color};
    case 'start':
      return startRound(state, action);
    case 'reveal': {
      if (!state.round || state.round.id !== action.id) return state;
      const {stake, game, outcome, color} = state.round;
      if (game === 'slots') {
        const {lines, winningCells} = scoreSlots(outcome);
        const settled = {...state, reels: outcome, winningCells};
        return lines ? settle(settled, stake * 5 * lines, `${lines} winning ${lines === 1 ? 'line' : 'lines'}.`, 'win')
          : settle(settled, 0, 'No winning line.', 'loss');
      }
      if (game === 'roulette') {
        const win = outcome === color;
        return settle(state, win ? stake * (outcome === 'green' ? 4 : 2) : 0,
          `The wheel landed on ${outcome.toUpperCase()}.`, win ? 'win' : 'loss');
      }
      return state;
    }
    case 'hit': {
      if (state.round?.game !== 'blackjack' || state.round.id !== action.id || !state.cards?.deck.length) return state;
      const [card, ...deck] = state.cards.deck;
      const cards = {...state.cards, deck, player: [...state.cards.player, card]};
      const total = handValue(cards.player);
      if (total > 21) return finishBlackjack(state, cards);
      if (total === 21) return stand(state, cards);
      return {...state, cards};
    }
    case 'stand':
      if (state.round?.game !== 'blackjack' || state.round.id !== action.id) return state;
      return stand(state, state.cards);
    default:
      return state;
  }
}
