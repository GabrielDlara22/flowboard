// Núcleo de estado do Flowboard: funções puras e imutáveis (fáceis de testar).

export const COLUMNS = Object.freeze([
  { id: 'todo', title: 'A fazer' },
  { id: 'doing', title: 'Fazendo' },
  { id: 'done', title: 'Feito' },
]);

export const PRIORITIES = Object.freeze(['baixa', 'media', 'alta']);

const COLUMN_IDS = COLUMNS.map((c) => c.id);
const SCHEMA_VERSION = 1;

export function uid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createState() {
  return { version: SCHEMA_VERSION, cards: [], pomodoros: 0, history: [] };
}

function assertColumn(column) {
  if (!COLUMN_IDS.includes(column)) throw new Error(`Coluna inválida: ${column}`);
}

function cleanTitle(title) {
  const t = String(title ?? '').trim();
  if (!t) throw new Error('O título não pode ficar vazio');
  return t.slice(0, 120);
}

export function addCard(state, { title, description = '', priority = 'media', column = 'todo', tags = [] }, now = Date.now()) {
  assertColumn(column);
  const card = {
    id: uid(),
    title: cleanTitle(title),
    description: String(description).trim().slice(0, 2000),
    priority: PRIORITIES.includes(priority) ? priority : 'media',
    column,
    tags: normalizeTags(tags),
    pomodoros: 0,
    createdAt: now,
    completedAt: column === 'done' ? now : null,
  };
  const history = column === 'done' ? [...state.history, { type: 'done', at: now }].slice(-500) : state.history;
  return { ...state, cards: [...state.cards, card], history };
}

export function updateCard(state, id, patch) {
  return {
    ...state,
    cards: state.cards.map((c) => {
      if (c.id !== id) return c;
      const next = { ...c };
      if ('title' in patch) next.title = cleanTitle(patch.title);
      if ('description' in patch) next.description = String(patch.description).trim().slice(0, 2000);
      if ('priority' in patch && PRIORITIES.includes(patch.priority)) next.priority = patch.priority;
      if ('tags' in patch) next.tags = normalizeTags(patch.tags);
      return next;
    }),
  };
}

export function deleteCard(state, id) {
  return { ...state, cards: state.cards.filter((c) => c.id !== id) };
}

/** Move um card para `column`, na posição `index` dentro daquela coluna. */
export function moveCard(state, id, column, index = Infinity, now = Date.now()) {
  assertColumn(column);
  const card = state.cards.find((c) => c.id === id);
  if (!card) return state;

  const wasDone = card.column === 'done';
  const moved = {
    ...card,
    column,
    completedAt: column === 'done' ? (wasDone ? card.completedAt : now) : null,
  };

  const rest = state.cards.filter((c) => c.id !== id);
  const inColumn = rest.filter((c) => c.column === column);
  const i = Math.max(0, Math.min(index, inColumn.length));

  // Insere antes do i-ésimo card da coluna (ou no fim)
  const anchor = inColumn[i];
  const cards = [...rest];
  const at = anchor ? cards.indexOf(anchor) : cards.length;
  cards.splice(at, 0, moved);

  const history = column === 'done' && !wasDone
    ? [...state.history, { type: 'done', at: now }].slice(-500)
    : state.history;

  return { ...state, cards, history };
}

export function cardsIn(state, column) {
  return state.cards.filter((c) => c.column === column);
}

export function filterCards(cards, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return cards;
  const terms = q.split(/\s+/);
  return cards.filter((c) => {
    const hay = [c.title, c.description, c.priority, ...c.tags.map((t) => `#${t}`)].join(' ').toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

export function normalizeTags(tags) {
  const list = Array.isArray(tags) ? tags : String(tags ?? '').split(/[,\s]+/);
  const seen = new Set();
  for (const raw of list) {
    const t = String(raw).trim().replace(/^#/, '').toLowerCase().slice(0, 24);
    if (t) seen.add(t);
  }
  return [...seen].slice(0, 8);
}

export function recordPomodoro(state, cardId, now = Date.now()) {
  return {
    ...state,
    pomodoros: state.pomodoros + 1,
    history: [...state.history, { type: 'pomodoro', at: now }].slice(-500),
    cards: state.cards.map((c) => (c.id === cardId ? { ...c, pomodoros: c.pomodoros + 1 } : c)),
  };
}

const DAY = 24 * 60 * 60 * 1000;

export function stats(state, now = Date.now()) {
  const total = state.cards.length;
  const done = state.cards.filter((c) => c.column === 'done').length;

  // Últimos 7 dias: tarefas concluídas por dia (mais antigo -> hoje)
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const week = Array.from({ length: 7 }, (_, i) => {
    const start = startToday.getTime() - (6 - i) * DAY;
    const count = state.history.filter((h) => h.type === 'done' && h.at >= start && h.at < start + DAY).length;
    return { day: new Date(start), count };
  });

  // Sequência de dias seguidos com pelo menos 1 tarefa concluída
  let streak = 0;
  for (let d = 0; d < 365; d++) {
    const start = startToday.getTime() - d * DAY;
    const any = state.history.some((h) => h.type === 'done' && h.at >= start && h.at < start + DAY);
    if (any) streak++;
    else if (d > 0) break; // hoje ainda pode estar em andamento
  }

  return {
    total,
    done,
    progress: total ? Math.round((done / total) * 100) : 0,
    pomodoros: state.pomodoros,
    week,
    streak,
  };
}

export function serialize(state) {
  return JSON.stringify(state, null, 2);
}

/** Lê JSON externo (import ou localStorage) com validação defensiva. */
export function deserialize(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (!data || !Array.isArray(data.cards)) throw new Error('Arquivo inválido: lista de cards ausente');
  let state = createState();
  state.pomodoros = Number.isFinite(data.pomodoros) ? data.pomodoros : 0;
  state.history = Array.isArray(data.history)
    ? data.history.filter((h) => h && typeof h.at === 'number' && ['done', 'pomodoro'].includes(h.type))
    : [];
  for (const c of data.cards) {
    if (!c || !c.title || !COLUMN_IDS.includes(c.column)) continue;
    state.cards.push({
      id: typeof c.id === 'string' ? c.id : uid(),
      title: cleanTitle(c.title),
      description: String(c.description ?? '').slice(0, 2000),
      priority: PRIORITIES.includes(c.priority) ? c.priority : 'media',
      column: c.column,
      tags: normalizeTags(c.tags ?? []),
      pomodoros: Number.isFinite(c.pomodoros) ? c.pomodoros : 0,
      createdAt: Number.isFinite(c.createdAt) ? c.createdAt : Date.now(),
      completedAt: c.column === 'done' ? (Number.isFinite(c.completedAt) ? c.completedAt : Date.now()) : null,
    });
  }
  return state;
}

export function seedState(now = Date.now()) {
  let s = createState();
  s = addCard(s, { title: 'Bem-vindo ao Flowboard 👋', description: 'Arraste os cards entre as colunas. Clique em um card para editar.', priority: 'alta', tags: ['tutorial'] }, now);
  s = addCard(s, { title: 'Aperte N para criar uma tarefa', description: 'E / para buscar. Use #tags na busca para filtrar.', tags: ['tutorial', 'atalhos'] }, now);
  s = addCard(s, { title: 'Foque com o Pomodoro 🍅', description: 'Clique no ▶ de um card para iniciar 25 minutos de foco nele.', priority: 'media', column: 'doing', tags: ['foco'] }, now);
  s = addCard(s, { title: 'Instalar como app', description: 'O Flowboard é um PWA: funciona offline e pode ser instalado.', priority: 'baixa', column: 'done', tags: ['pwa'] }, now);
  return s;
}
