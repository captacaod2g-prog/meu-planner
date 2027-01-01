# Meu Planner

Metas com etapas, prazos, registro semanal e mensal e revisão. Funciona no celular e no computador (instalável), sem internet, e sincroniza pela conta Google (mesmo Firebase dos outros apps, em `usuarios/{uid}/planner`).

Este repositório é público: não coloque dados pessoais aqui. O plano pessoal entra por **Ajustes → Importar**.

- `calculos.js`: regras das metas (passagem automática de etapa)
- `app.js`: telas
- `style.css`: visual
- Ao publicar uma mudança, aumente a versão em `sw.js`.
