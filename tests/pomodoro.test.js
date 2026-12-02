import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { Pomodoro, formatTime } from '../src/pomodoro.js';

describe('formatTime', () => {
  test('formata mm:ss arredondando para cima', () => {
    assert.equal(formatTime(25 * 60_000), '25:00');
    assert.equal(formatTime(61_001), '01:02');
    assert.equal(formatTime(-5), '00:00');
  });
});

describe('Pomodoro', () => {
  function fakeClock() {
    let t = 0;
    return { now: () => t, advance: (ms) => { t += ms; } };
  }

  test('pausa e retoma preservando o tempo restante', () => {
    const clock = fakeClock();
    const p = new Pomodoro({ now: clock.now });
    p.start('card-1');
    clock.advance(60_000);
    p.pause();
    assert.equal(formatTime(p.timeLeft()), '24:00');
    clock.advance(10 * 60_000); // pausado: não deve contar
    assert.equal(formatTime(p.timeLeft()), '24:00');
    p.start();
    clock.advance(4 * 60_000);
    assert.equal(formatTime(p.timeLeft()), '20:00');
    p.pause();
  });

  test('dispara onFinish com o card em foco', () => {
    const clock = fakeClock();
    let finished = null;
    const p = new Pomodoro({ now: clock.now, onFinish: (f) => { finished = f; } });
    p.start('card-42');
    clock.advance(25 * 60_000);
    p.tick();
    assert.deepEqual(finished, { mode: 'focus', cardId: 'card-42' });
    assert.equal(p.running, false);
  });

  test('trocar de modo reinicia a duração', () => {
    const p = new Pomodoro();
    p.setMode('short');
    assert.equal(formatTime(p.timeLeft()), '05:00');
    p.setMode('inexistente');
    assert.equal(p.mode, 'short');
  });
});
