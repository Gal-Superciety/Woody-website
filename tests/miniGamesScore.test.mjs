import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createRoundOutcome, demoReducer, formatCredits, handValue, initialDemoState,
  scoreSlots, wheelTurnForSector, WHEEL_GRADIENT, WHEEL_SECTORS,
} from '../app/woody-casino/miniGamesScore.mjs';

const start = (state, outcome) => demoReducer(state, {type: 'start', game: state.game, outcome});
const select = game => demoReducer(initialDemoState(), {type: 'game', game});
const reveal = (state, id = state.round.id) => demoReducer(state, {type: 'reveal', id});
const deck = (...ranks) => ranks.map((rank, i) => ({rank, suit: ['♠', '♥', '♦', '♣'][i % 4]}));

test('slots use only three rows and two diagonals, not vertical matches', () => {
  assert.deepEqual(scoreSlots(['A','B','C','A','B','C','A','B','C']), {lines: 0, winningCells: []});
  assert.deepEqual(scoreSlots(['A','X','A','Y','A','Z','A','B','A']), {lines: 2, winningCells: [0,4,8,2,6]});
  assert.equal(scoreSlots(Array(9).fill('A')).lines, 5);
});

test('one slot reservation per round, each winning line once and correct gross/net/balance', () => {
  const pending = start(initialDemoState(), Array(9).fill('🍒'));
  assert.equal(pending.credits, 1950);
  assert.strictEqual(start(pending, Array(9).fill('🍒')), pending);
  assert.strictEqual(demoReducer(pending, {type:'bet', change:5}), pending);
  assert.strictEqual(demoReducer(pending, {type:'game', game:'roulette'}), pending);
  const completed = reveal(pending);
  assert.deepEqual(completed.settlement, {id: 1, gross: 1250, net: 1200, balance: 3200});
  assert.strictEqual(reveal(completed, 1), completed);
  assert.equal(formatCredits(completed.credits), '1,600');
});

test('cancelled round cannot settle after reset or affect later rounds', () => {
  const pending = start(initialDemoState(), Array(9).fill('🍒'));
  const reset = demoReducer(pending, {type:'reset'});
  assert.equal(reset.credits, 2000);
  assert.strictEqual(reveal(reset, 1), reset);
  const next = start(reset, ['A','B','C','A','B','C','A','B','C']);
  assert.strictEqual(reveal(next, 1), next);
  assert.equal(reveal(next).credits, 1950);
});

test('wheel uses matching visual sectors and computes exact losses and returns', () => {
  const state = select('roulette');
  let turn = 0;
  WHEEL_SECTORS.forEach((color, sector) => {
    turn = wheelTurnForSector(turn, sector);
    assert.equal(Math.floor(((360 - turn % 360) % 360) / 30), sector);
    assert.match(WHEEL_GRADIENT, new RegExp(`var\\(--wheel-${color}, [^)]+\\) ${sector * 30}deg ${(sector + 1) * 30}deg`));
    const pending = start(demoReducer(state, {type:'color', color}), sector);
    assert.strictEqual(demoReducer(pending, {type:'color', color: color === 'red' ? 'green' : 'red'}), pending);
    const held = reveal(pending);
    assert.equal(held.settlement.gross, color === 'green' ? 200 : 100);
    assert.equal(held.credits, color === 'green' ? 2150 : 2050);
  });
  assert.equal(reveal(start(state, 1)).settlement.net, -50);
});

test('one standard deck without replacement and flexible aces', () => {
  const dealt = createRoundOutcome('blackjack', () => 0.21);
  assert.equal(dealt.length, 52);
  assert.equal(new Set(dealt.map(card => card.rank + card.suit)).size, 52);
  assert.equal(handValue(deck('A','A','9')), 21);
  assert.equal(handValue(deck('A','A','9','K')), 21);
  assert.equal(handValue(deck('A','A','9','K','2')), 23);
});

test('natural blackjack returns exact half credits, dealer natural wins, equal naturals push', () => {
  const state = select('blackjack');
  const natural = start(state, deck('A','9','K','9'));
  assert.deepEqual(natural.settlement, {id: 1, gross: 125, net: 75, balance: 2075});
  assert.equal(formatCredits(natural.credits), '1,037.5');
  const dealerNatural = start(state, deck('4','A','K','K'));
  assert.equal(dealerNatural.round, null);
  assert.equal(dealerNatural.credits, 1950);
  assert.equal(start(state, deck('A','A','K','Q')).credits, 2000);
});

test('dealer stands on soft 17; blackjack locks bet and accepts one settlement', () => {
  const pending = start(select('blackjack'), deck('9','A','9','6','4'));
  const id = pending.round.id;
  assert.strictEqual(demoReducer(pending, {type:'bet', change:5}), pending);
  assert.strictEqual(demoReducer(pending, {type:'game', game:'slots'}), pending);
  const completed = demoReducer(pending, {type:'stand', id});
  assert.equal(completed.cards.dealer.length, 2);
  assert.equal(completed.settlement.gross, 100);
  assert.strictEqual(demoReducer(completed, {type:'stand', id}), completed);
  assert.strictEqual(demoReducer(completed, {type:'hit', id}), completed);
});

test('blackjack auto-stands on 21, dealer draws below 17, equal totals push', () => {
  const pending = start(select('blackjack'), deck('7','5','9','8','5','8'));
  const completed = demoReducer(pending, {type:'hit', id: pending.round.id});
  assert.equal(completed.cards.done, true);
  assert.equal(handValue(completed.cards.player), 21);
  assert.equal(handValue(completed.cards.dealer), 21);
  assert.deepEqual(completed.settlement, {id: 1, gross: 50, net: 0, balance: 2000});
});

test('insufficient credits never reserve a round', () => {
  const result = start({...initialDemoState(), credits: 49}, Array(9).fill('🍒'));
  assert.equal(result.credits, 49);
  assert.equal(result.round, null);
  assert.match(result.message, /Not enough/);
});
