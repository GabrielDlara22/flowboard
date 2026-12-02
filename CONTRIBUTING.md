# Como contribuir

Obrigado pelo interesse! 💜

1. Faça um fork e crie uma branch: `git checkout -b feat/minha-ideia`
2. Rode o projeto com `npm start` e os testes com `npm test`
3. Regras de negócio novas vão em `src/store.js` **com teste** em `tests/`
4. Use commits no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/) (`feat:`, `fix:`, `docs:`...)
5. Abra um Pull Request descrevendo o que mudou e por quê

## Padrões

- Sem dependências externas, mantenha o projeto plug and play
- Nunca use `innerHTML` com dados do usuário; prefira `textContent`
- Funções em `store.js` devem ser puras: recebem o estado e devolvem um novo
