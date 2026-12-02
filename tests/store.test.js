import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, addCard, updateCard, deleteCard, moveCard, cardsIn,
  filterCards, normalizeTags, recordPomodoro, stats, serialize, deserialize, seedState,
} from '../src/store.js';

const NOW = new Date('2026-06-15T12:00:00').getTime();
const DAY = 86_400_000;

function board(...titles) {
  return titles.reduce((s, t) => addCard(s, { title: t }, NOW), createState());
}

describe('addCard', () => {
  test('cria card com valores padrão', () => {
    const s = addCard(createState(), { title: '  Estudar  ' }, NOW);
    assert.equal(s.cards.length, 1);
    const [c] = s.cards;
    assert.equal(c.title, 'Estudar');
    assert.equal(c.column, 'todo');
    assert.equal(c.priority, 'media');
    assert.equal(c.completedAt, null);
  });

  test('não altera o estado original (imutável)', () => {
    const s0 = createState();
    addCard(s0, { title: 'x' });
    assert.equal(s0.cards.length, 0);
  });

  test('rejeita título vazio e coluna inválida', () => {
    assert.throws(() => addCard(createState(), { title: '   ' }), /vazio/);
    assert.throws(() => addCard(createState(), { title: 'a', column: 'nope' }), /inválida/);
  });

  test('prioridade desconhecida vira média', () => {
    const s = addCard(createState(), { title: 'a', priority: 'urgente!!' });
    assert.equal(s.cards[0].priority, 'media');
  });
});

describe('updateCard / deleteCard', () => {
  test('atualiza apenas os campos enviados', () => {
    let s = board('a');
    const id = s.cards[0].id;
    s = updateCard(s, id, { priority: 'alta', tags: 'Trabalho, #foco' });
    assert.equal(s.cards[0].title, 'a');
    assert.equal(s.cards[0].priority, 'alta');
    assert.deepEqual(s.cards[0].tags, ['trabalho', 'foco']);
  });

  test('exclui por id', () => {
    const s = board('a', 'b');
    const after = deleteCard(s, s.cards[0].id);
    assert.deepEqual(after.cards.map((c) => c.title), ['b']);
  });
});

describe('moveCard', () => {
  test('move entre colunas e marca conclusão', () => {
    let s = board('a');
    const id = s.cards[0].id;
    s = moveCard(s, id, 'done', 0, NOW);
    assert.equal(s.cards[0].column, 'done');
    assert.equal(s.cards[0].completedAt, NOW);
    assert.equal(s.history.length, 1);
  });

  test('reordena dentro da mesma coluna', () => {
    let s = board('a', 'b', 'c');
    const c = s.cards[2].id;
    s = moveCard(s, c, 'todo', 0);
    assert.deepEqual(cardsIn(s, 'todo').map((x) => x.title), ['c', 'a', 'b']);
  });

  test('índice maior que a coluna manda para o fim', () => {
    let s = board('a', 'b');
    s = moveCard(s, s.cards[0].id, 'todo', 99);
    assert.deepEqual(cardsIn(s, 'todo').map((x) => x.title), ['b', 'a']);
  });

  test('sair de "Feito" limpa a data de conclusão', () => {
    let s = board('a');
    const id = s.cards[0].id;
    s = moveCard(s, id, 'done', 0, NOW);
    s = moveCard(s, id, 'doing');
    assert.equal(s.cards[0].completedAt, null);
  });

  test('reordenar dentro de "Feito" não duplica histórico', () => {
    let s = board('a');
    const id = s.cards[0].id;
    s = moveCard(s, id, 'done', 0, NOW);
    s = moveCard(s, id, 'done', 0, NOW + 1000);
    assert.equal(s.history.length, 1);
    assert.equal(s.cards[0].completedAt, NOW);
  });

  test('id inexistente não altera nada', () => {
    const s = board('a');
    assert.equal(moveCard(s, 'fantasma', 'done'), s);
  });
});

describe('filterCards', () => {
  test('busca por título, descrição e #tag (todas as palavras)', () => {
    let s = createState();
    s = addCard(s, { title: 'Relatório mensal', tags: ['trabalho'] });
    s = addCard(s, { title: 'Academia', description: 'treino de perna', tags: ['saude'] });
    assert.equal(filterCards(s.cards, 'relatório').length, 1);
    assert.equal(filterCards(s.cards, '#saude').length, 1);
    assert.equal(filterCards(s.cards, 'treino perna').length, 1);
    assert.equal(filterCards(s.cards, 'treino braço').length, 0);
    assert.equal(filterCards(s.cards, '').length, 2);
  });
});

describe('normalizeTags', () => {
  test('remove #, duplicadas, vazias e limita a 8', () => {
    assert.deepEqual(normalizeTags('#A, a b,,  c'), ['a', 'b', 'c']);
    assert.equal(normalizeTags('1 2 3 4 5 6 7 8 9 10').length, 8);
  });
});

describe('stats', () => {
  test('calcula progresso, pomodoros e semana', () => {
    let s = board('a', 'b', 'c', 'd');
    s = moveCard(s, s.cards[0].id, 'done', 0, NOW);
    s = recordPomodoro(s, s.cards[1].id, NOW);
    const r = stats(s, NOW);
    assert.equal(r.total, 4);
    assert.equal(r.done, 1);
    assert.equal(r.progress, 25);
    assert.equal(r.pomodoros, 1);
    assert.equal(r.week.length, 7);
    assert.equal(r.week[6].count, 1);
  });

  test('streak conta dias seguidos e tolera hoje vazio', () => {
    let s = board('a', 'b', 'c');
    const [a, b, c] = s.cards.map((x) => x.id);
    s = moveCard(s, a, 'done', 0, NOW - DAY);
    s = moveCard(s, b, 'done', 0, NOW - 2 * DAY);
    assert.equal(stats(s, NOW).streak, 2);
    s = moveCard(s, c, 'done', 0, NOW);
    assert.equal(stats(s, NOW).streak, 3);
  });

  test('quadro vazio não divide por zero', () => {
    assert.equal(stats(createState(), NOW).progress, 0);
  });
});

describe('serialize / deserialize', () => {
  test('ida e volta preserva os dados', () => {
    const s = seedState(NOW);
    assert.deepEqual(deserialize(serialize(s)), s);
  });

  test('descarta cards corrompidos e rejeita arquivo inválido', () => {
    const s = deserialize({ cards: [{ title: 'ok', column: 'todo' }, { column: 'todo' }, { title: 'x', column: '???' }, null] });
    assert.equal(s.cards.length, 1);
    assert.throws(() => deserialize('{"foo": 1}'), /inválido/);
    assert.throws(() => deserialize('isso não é json'));
  });
});
