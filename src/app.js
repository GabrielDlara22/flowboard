import {
  COLUMNS, addCard, updateCard, deleteCard, moveCard, cardsIn, filterCards,
  recordPomodoro, stats, serialize, deserialize, seedState, createState,
} from './store.js';
import { Pomodoro, MODES, formatTime } from './pomodoro.js';

const STORAGE_KEY = 'flowboard:v1';
const THEME_KEY = 'flowboard:theme';
const $ = (sel, root = document) => root.querySelector(sel);

// ---------- Estado & persistência ----------
let state = load();
let query = '';
let editingId = null;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? deserialize(raw) : seedState();
  } catch {
    return seedState();
  }
}

function commit(next) {
  state = next;
  try { localStorage.setItem(STORAGE_KEY, serialize(state)); } catch { /* modo privado */ }
  render();
}

// ---------- Renderização ----------
const board = $('#board');

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  for (const child of [].concat(children)) if (child != null) node.append(child);
  return node;
}

function render() {
  board.replaceChildren(...COLUMNS.map(renderColumn));
  const s = stats(state);
  $('#overall-progress').style.width = `${s.progress}%`;
  renderTimerCard();
}

function renderColumn(col) {
  const all = cardsIn(state, col.id);
  const visible = filterCards(all, query);
  const list = el('div', { className: 'cards' });
  list.dataset.column = col.id;

  if (!visible.length) {
    list.append(el('div', { className: 'empty', textContent: query ? 'Nada encontrado' : 'Solte tarefas aqui' }));
  }
  for (const card of visible) list.append(renderCard(card));

  const section = el('section', { className: 'column' }, [
    el('header', { className: 'column-header' }, [
      el('h2', { textContent: col.title }),
      el('span', { className: 'count', textContent: query ? `${visible.length}/${all.length}` : String(all.length) }),
    ]),
    list,
  ]);
  section.dataset.column = col.id;
  wireDropZone(section, list, col.id);
  return section;
}

function renderCard(card) {
  const node = el('article', { className: 'card', tabIndex: 0, draggable: true });
  Object.assign(node.dataset, { id: card.id, priority: card.priority, column: card.column });
  if (timer.cardId === card.id) node.classList.add('focused');

  const meta = el('div', { className: 'card-meta' }, card.tags.map((t) => {
    const tag = el('span', { className: 'tag', textContent: `#${t}`, title: 'Filtrar por esta tag' });
    tag.addEventListener('click', (e) => { e.stopPropagation(); setQuery(`#${t}`); });
    return tag;
  }));
  if (card.pomodoros) meta.append(el('span', { className: 'tomato', textContent: `🍅 ${card.pomodoros}` }));

  const play = el('button', { className: 'play', textContent: '▶', title: 'Focar nesta tarefa', type: 'button' });
  play.addEventListener('click', (e) => { e.stopPropagation(); focusOn(card.id); });

  node.append(el('h3', { textContent: card.title }));
  if (card.description) node.append(el('p', { textContent: card.description }));
  node.append(meta);
  if (card.column !== 'done') node.append(play);

  node.addEventListener('click', () => openEditor(card.id));
  node.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') openEditor(card.id);
    if (e.key === 'Delete') removeCard(card.id);
    // Acessibilidade: mover com setas sem mouse
    const idx = COLUMNS.findIndex((c) => c.id === card.column);
    if (e.key === 'ArrowRight' && idx < COLUMNS.length - 1) moveAndFocus(card.id, COLUMNS[idx + 1].id);
    if (e.key === 'ArrowLeft' && idx > 0) moveAndFocus(card.id, COLUMNS[idx - 1].id);
  });
  node.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', card.id);
    e.dataTransfer.effectAllowed = 'move';
    requestAnimationFrame(() => node.classList.add('dragging'));
  });
  node.addEventListener('dragend', () => node.classList.remove('dragging'));
  return node;
}

function moveAndFocus(id, column) {
  commit(moveCard(state, id, column));
  if (column === 'done') celebrate();
  $(`.card[data-id="${CSS.escape(id)}"]`)?.focus();
}

// ---------- Drag & drop ----------
const indicator = el('div', { className: 'drop-indicator' });

function dropIndex(list, y) {
  const cards = [...list.querySelectorAll('.card:not(.dragging)')];
  const i = cards.findIndex((c) => y < c.getBoundingClientRect().top + c.offsetHeight / 2);
  return { index: i === -1 ? cards.length : i, before: cards[i] ?? null };
}

function wireDropZone(section, list, columnId) {
  section.addEventListener('dragover', (e) => {
    e.preventDefault();
    section.classList.add('drag-over');
    const { before } = dropIndex(list, e.clientY);
    list.insertBefore(indicator, before);
  });
  section.addEventListener('dragleave', (e) => {
    if (!section.contains(e.relatedTarget)) { section.classList.remove('drag-over'); indicator.remove(); }
  });
  section.addEventListener('drop', (e) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain');
    const card = state.cards.find((c) => c.id === id);
    if (!card) return;
    // O índice visual considera só os cards visíveis; converte para o índice real na coluna
    const { before } = dropIndex(list, e.clientY);
    const all = cardsIn(state, columnId).filter((c) => c.id !== id);
    const realIndex = before ? all.findIndex((c) => c.id === before.dataset.id) : all.length;
    indicator.remove();
    const wasDone = card.column === 'done';
    commit(moveCard(state, id, columnId, realIndex));
    if (columnId === 'done' && !wasDone) celebrate();
  });
}

// ---------- Editor ----------
const dialog = $('#card-dialog');
const form = $('#card-form');

function openEditor(id = null) {
  editingId = id;
  const card = state.cards.find((c) => c.id === id);
  $('#dialog-title').textContent = card ? 'Editar tarefa' : 'Nova tarefa';
  $('#btn-delete').hidden = !card;
  form.title.value = card?.title ?? '';
  form.description.value = card?.description ?? '';
  form.priority.value = card?.priority ?? 'media';
  form.tags.value = card?.tags.join(', ') ?? '';
  dialog.showModal();
  form.title.focus();
}

dialog.addEventListener('close', () => {
  if (dialog.returnValue !== 'save') return;
  const data = {
    title: form.title.value,
    description: form.description.value,
    priority: form.priority.value,
    tags: form.tags.value,
  };
  try {
    commit(editingId ? updateCard(state, editingId, data) : addCard(state, data));
    toast(editingId ? 'Tarefa atualizada' : 'Tarefa criada ✨');
  } catch (err) {
    toast(err.message);
  }
});

$('#btn-delete').addEventListener('click', () => {
  dialog.close();
  removeCard(editingId);
});

function removeCard(id) {
  const before = state;
  commit(deleteCard(state, id));
  toast('Tarefa excluída', { label: 'Desfazer', run: () => commit(before) });
}

// ---------- Busca ----------
const search = $('#search');
function setQuery(q) {
  query = q;
  search.value = q;
  render();
}
search.addEventListener('input', () => { query = search.value; render(); });

// ---------- Pomodoro ----------
const timerEl = $('#timer');
const timer = new Pomodoro({
  onTick: (t) => {
    const left = formatTime(t.timeLeft());
    $('#timer-display').textContent = left;
    $('#timer-toggle').textContent = t.running ? 'Pausar' : 'Iniciar';
    timerEl.classList.toggle('running', t.running);
    document.title = t.running ? `${left} · ${MODES[t.mode].label} — Flowboard` : 'Flowboard — Kanban + Pomodoro';
  },
  onFinish: ({ mode, cardId }) => {
    beep();
    if (mode === 'focus') {
      commit(recordPomodoro(state, cardId));
      notify('🍅 Pomodoro concluído!', 'Hora de uma pausa.');
      const next = state.pomodoros % 4 === 0 ? 'long' : 'short';
      selectMode(next);
    } else {
      notify('Pausa encerrada', 'Bora voltar ao foco!');
      selectMode('focus');
    }
  },
});

function selectMode(mode) {
  timer.setMode(mode);
  document.querySelectorAll('.timer-modes button').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
}

function focusOn(cardId) {
  selectMode('focus');
  timer.cardId = cardId;
  timer.start(cardId);
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  render();
  toast('Foco iniciado — 25 minutos 🍅');
}

function renderTimerCard() {
  const card = state.cards.find((c) => c.id === timer.cardId);
  $('#timer-card').textContent = card ? `🎯 ${card.title}` : 'Nenhuma tarefa selecionada';
}

document.querySelectorAll('.timer-modes button').forEach((b) =>
  b.addEventListener('click', () => selectMode(b.dataset.mode)));
$('#timer-toggle').addEventListener('click', () => (timer.running ? timer.pause() : timer.start()));
$('#timer-reset').addEventListener('click', () => timer.reset());

function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.25, 0.5].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.2, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.2);
    });
  } catch { /* sem áudio */ }
}

function notify(title, body) {
  toast(title);
  if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
    new Notification(title, { body, icon: 'icon.svg' });
  }
}

// ---------- Estatísticas ----------
$('#btn-stats').addEventListener('click', () => {
  const s = stats(state);
  $('#stat-grid').replaceChildren(...[
    [s.done, 'tarefas concluídas'],
    [`${s.progress}%`, 'do quadro concluído'],
    [s.pomodoros, 'pomodoros focados'],
    [`${s.streak} 🔥`, s.streak === 1 ? 'dia seguido' : 'dias seguidos'],
  ].map(([v, l]) => el('div', { className: 'stat' }, [el('strong', { textContent: v }), el('span', { textContent: l })])));

  const max = Math.max(1, ...s.week.map((d) => d.count));
  const fmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
  $('#chart').replaceChildren(...s.week.map(({ day, count }) => {
    const bar = el('div');
    bar.style.height = `${(count / max) * 100}%`;
    bar.title = `${count} concluída(s)`;
    return el('div', { className: 'bar' }, [el('span', { textContent: count }), bar, el('span', { textContent: fmt.format(day).replace('.', '') })]);
  }));
  $('#stats-dialog').showModal();
});

// ---------- Tema ----------
const root = document.documentElement;
root.dataset.theme = localStorage.getItem(THEME_KEY)
  ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
$('#btn-theme').addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_KEY, root.dataset.theme);
});

// ---------- Importar / exportar ----------
$('#btn-export').addEventListener('click', () => {
  const blob = new Blob([serialize(state)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `flowboard-${new Date().toISOString().slice(0, 10)}.json` });
  a.click();
  URL.revokeObjectURL(a.href);
  closeMenu();
});

$('#file-import').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    commit(deserialize(await file.text()));
    toast(`Importado: ${state.cards.length} tarefas`);
  } catch (err) {
    toast(`Erro ao importar: ${err.message}`);
  }
  e.target.value = '';
  closeMenu();
});

$('#btn-reset').addEventListener('click', () => {
  const before = state;
  commit(createState());
  toast('Quadro limpo', { label: 'Desfazer', run: () => commit(before) });
  closeMenu();
});

function closeMenu() { $('.menu').open = false; }

// ---------- Toast ----------
let toastTimer;
function toast(message, action) {
  const t = $('#toast');
  t.replaceChildren(message);
  if (action) {
    const btn = el('button', { textContent: action.label, className: 'btn ghost', type: 'button' });
    btn.style.cssText = 'margin-left:12px;padding:4px 10px;color:inherit;border-color:currentColor;pointer-events:auto';
    btn.addEventListener('click', () => { action.run(); t.classList.remove('show'); });
    t.append(btn);
  }
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 5000 : 2200);
}

function celebrate() {
  toast('Mandou bem! ✅');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 24; i++) {
    const p = el('span', { textContent: ['🎉', '✨', '⭐', '💜'][i % 4] });
    p.style.cssText = `position:fixed;left:${50 + (Math.random() - 0.5) * 30}%;top:60%;font-size:20px;pointer-events:none;z-index:60;transition:transform 1s ease-out,opacity 1s`;
    document.body.append(p);
    requestAnimationFrame(() => {
      p.style.transform = `translate(${(Math.random() - 0.5) * 400}px, ${-200 - Math.random() * 250}px) rotate(${Math.random() * 360}deg)`;
      p.style.opacity = '0';
    });
    setTimeout(() => p.remove(), 1100);
  }
}

// ---------- Atalhos ----------
document.addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
  if (typing || document.querySelector('dialog[open]')) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); openEditor(); }
  if (e.key === '/') { e.preventDefault(); search.focus(); }
  if (e.key === ' ' && e.target === document.body) { e.preventDefault(); $('#timer-toggle').click(); }
});
$('#btn-new').addEventListener('click', () => openEditor());

// ---------- PWA ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

render();
