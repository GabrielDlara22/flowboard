<div align="center">

<img src="icon.svg" width="72" alt="Flowboard" />

# Flowboard

**Kanban + Pomodoro em um só lugar. Rápido, offline e sem nenhuma dependência.**

![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-f7df1e?logo=javascript&logoColor=000)
![Zero dependências](https://img.shields.io/badge/depend%C3%AAncias-0-20c997)
![PWA](https://img.shields.io/badge/PWA-offline-7c5cff)
![Testes](https://img.shields.io/badge/testes-node%3Atest-339933?logo=node.js&logoColor=fff)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)

<img src="docs/screenshot.png" alt="Screenshot do Flowboard" width="900" />

</div>

---

## ✨ Funcionalidades

- 🗂️ **Kanban com arrastar e soltar**: três colunas, reordenação e indicador de posição
- 🍅 **Pomodoro integrado**: clique no ▶ de uma tarefa e foque nela. Cada pomodoro fica registrado no card
- 📊 **Estatísticas**: progresso do quadro, gráfico dos últimos 7 dias e sequência de dias produtivos 🔥
- 🔎 **Busca instantânea**: por texto ou `#tag`, com várias palavras ao mesmo tempo
- 🌓 **Tema claro/escuro**: respeita a preferência do sistema
- 📴 **Funciona offline (PWA)**: dá para instalar como app no celular ou no desktop
- 💾 **Salvo automaticamente** no navegador, com **exportar/importar JSON** para backup
- ↩️ **Desfazer** ao excluir tarefas ou limpar o quadro
- ⌨️ **Atalhos e acessibilidade**: navegação por teclado, `aria-live` e `prefers-reduced-motion`
- 🔔 **Notificação e alerta sonoro** quando o pomodoro termina, mesmo com a aba em segundo plano

## ⌨️ Atalhos

| Tecla | Ação |
|---|---|
| <kbd>N</kbd> | Nova tarefa |
| <kbd>/</kbd> | Buscar |
| <kbd>Espaço</kbd> | Iniciar/pausar o timer |
| <kbd>Enter</kbd> | Editar o card em foco |
| <kbd>←</kbd> <kbd>→</kbd> | Mover o card em foco entre colunas |
| <kbd>Delete</kbd> | Excluir o card em foco |
| <kbd>Esc</kbd> | Fechar janela |

## 🚀 Rodando localmente

Só precisa do [Node.js](https://nodejs.org) 18 ou superior. Não tem nada para instalar.

```bash
npm start      # abre em http://localhost:5173
npm test       # roda os testes
```

> Também funciona com qualquer servidor estático (ex.: `python3 -m http.server`).

## 🌐 Publicação automática

Todo push na branch `main` roda os testes (Node 18, 20 e 22) e, se passarem, **publica o site no GitHub Pages** pelo workflow em [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).

## 🏗️ Arquitetura

```
├── index.html            # estrutura da página
├── src/
│   ├── store.js          # regras de negócio: funções puras e imutáveis
│   ├── pomodoro.js       # timer baseado em timestamp (preciso em 2º plano)
│   ├── app.js            # camada de interface (DOM, eventos, drag & drop)
│   └── styles.css        # tema com CSS custom properties
├── sw.js                 # service worker (offline)
├── tests/                # testes com o runner nativo do Node
└── scripts/serve.js      # servidor de desenvolvimento sem dependências
```

**Decisões de design**

- **Lógica separada da interface:** todo o estado passa por funções puras em `store.js`. Isso facilita testar e evita bugs de mutação.
- **Timer por timestamp:** em vez de decrementar um contador a cada segundo (que atrasa quando o navegador limita abas inativas), o timer guarda o horário de término.
- **Importação defensiva:** arquivos JSON importados são validados campo a campo. Dados corrompidos são descartados sem quebrar o app.
- **Sem `innerHTML` com dados do usuário:** tudo é renderizado com `textContent`, o que elimina XSS.
- **Zero dependências:** sem build, sem `node_modules`, sem vulnerabilidades de terceiros.

## 🧪 Testes

```
✔ addCard · updateCard · deleteCard · moveCard
✔ filterCards · normalizeTags · stats (progresso, semana, streak)
✔ serialize/deserialize (incluindo arquivos corrompidos)
✔ Pomodoro (pausar/retomar, fim do ciclo, troca de modo)
```

## 🛣️ Ideias futuras

- [ ] Múltiplos quadros
- [ ] Prazos com lembretes
- [ ] Sincronização entre dispositivos
- [ ] Colunas personalizáveis

Contribuições são bem-vindas, veja o [CONTRIBUTING.md](CONTRIBUTING.md).

## 📄 Licença

[MIT](LICENSE)
