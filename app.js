import { criarNuvem } from './nuvem.js';
import { iso, data, soma, segunda, chave, totais, situacao, valido } from './calculos.js';

const K = 'planner-itens';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const AREAS = { Trabalho: '#4c6fff', Saúde: '#17a673', Finanças: '#e0900b', Pessoal: '#d6508a' };
const CICLO = { semana: 'por semana', mes: 'por mês', total: 'no total' };
let itens = [];
try { itens = (JSON.parse(localStorage.getItem(K)) || []).filter(valido); } catch {}
let vista = 'hoje', periodo = 'semana', desloc = 0;

const hoje = () => iso(new Date());
const curta = s => data(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const metas = () => itens.filter(x => x.tipo === 'meta').sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
const tarefas = () => itens.filter(x => x.tipo === 'tarefa').sort((a, b) => a.data.localeCompare(b.data));
const persistir = () => { try { localStorage.setItem(K, JSON.stringify(itens)); } catch { avisar('Não consegui salvar neste aparelho.'); } };

const nuvem = criarNuvem({ app: 'planner', colecao: 'planner', botao: $('#conta'),
  locais: () => itens, aplicar: l => { itens = l.filter(valido); persistir(); desenhar(); } });

function salvar(x) {
  const i = itens.findIndex(y => y.id === x.id);
  i < 0 ? itens.push(x) : itens[i] = x;
  persistir(); nuvem.mudou(x.id, x); desenhar();
}
function apagar(id) { itens = itens.filter(x => x.id !== id); persistir(); nuvem.mudou(id, null); desenhar(); }
let tempo;
function avisar(t) { const a = $('#aviso'); a.textContent = t; a.className = 'on'; clearTimeout(tempo); tempo = setTimeout(() => a.className = '', 4000); }

function registrar(id, n) {
  const m = structuredClone(itens.find(x => x.id === id)), d = hoje();
  const antes = situacao(m, d);
  if (m.ciclo !== 'total' && m.inicio && chave(m.ciclo, d) < chave(m.ciclo, m.inicio)) return avisar(`Essa meta começa em ${curta(m.inicio)}.`);
  m.log ||= {};
  if (n < 0) {
    // desfaz o registro mais recente do período atual
    const k = chave(m.ciclo, d);
    const dia = Object.keys(m.log).filter(x => m.log[x] > 0 && (m.ciclo === 'total' || chave(m.ciclo, x) === k)).sort().pop();
    if (!dia) return;
    m.log[dia]--;
  } else m.log[d] = (m.log[d] || 0) + n;
  const depois = situacao(m, d);
  salvar(m);
  if (depois.fim && !antes.fim) avisar(`🏆 ${m.nome}: todas as etapas concluídas!`);
  else if (depois.i > antes.i) avisar(`🎉 Etapa batida! Agora: ${depois.etapa.nome}`);
  else if (n > 0 && antes.feito < antes.alvo && depois.feito >= depois.alvo) avisar('✅ Meta do período batida!');
}

const barra = (v, a, cor) => `<div class="barra" role="progressbar" aria-valuenow="${v}" aria-valuemax="${a}"><i style="width:${Math.min(100, v / a * 100)}%;background:${cor}"></i></div>`;
function prazo(p) {
  if (!p) return '';
  const dias = Math.round((data(p) - data(hoje())) / 864e5);
  return `<span class="prazo ${dias < 0 ? 'atrasado' : dias <= 7 ? 'perto' : ''}">${dias < 0 ? 'atrasada' : 'até'} ${curta(p)}${dias >= 0 && dias <= 30 ? ` · ${dias}d` : ''}</span>`;
}

function cartao(m, detalhe) {
  const s = situacao(m, hoje()), cor = AREAS[m.area] || '#777', ok = s.fim || s.feito >= s.alvo;
  const futuro = m.inicio && m.inicio > hoje();
  return `<article class="card ${ok ? 'feita' : ''}" style="--area:${cor}">
    <div class="cab"><div><small>${esc(m.area)}${futuro ? ` · começa ${curta(m.inicio)}` : ''}</small><h3>${esc(m.nome)}</h3>
    <p>${s.fim ? 'Concluída 🏆' : esc(s.etapa.nome)}</p></div><div class="num">${s.feito}<em>/${s.alvo}</em></div></div>
    ${barra(s.feito, s.alvo, cor)}
    <div class="pe">${s.fim ? '' : prazo(s.etapa.prazo)}<span class="espaco"></span>
    <button data-acao="menos" data-id="${m.id}" aria-label="Desfazer um em ${esc(m.nome)}">−</button>
    <button class="mais" data-acao="mais" data-id="${m.id}" aria-label="Registrar em ${esc(m.nome)}">+1</button></div>
    ${detalhe ? `<ol class="etapas">${m.etapas.map((e, i) => `<li class="${i < s.i ? 'ok' : i === s.i ? 'atual' : ''}"><b>${esc(e.nome)}</b>
      <small>${e.alvo} ${esc(m.unidade || '')} ${CICLO[m.ciclo]}${m.ciclo !== 'total' && i < m.etapas.length - 1 ? ` · bater em ${e.ciclos || 1} ${m.ciclo === 'mes' ? 'meses' : 'semanas'}${i === s.i ? ` (${s.cheios} feitas)` : ''}` : ''}${e.prazo ? ` · até ${curta(e.prazo)}` : ''}</small></li>`).join('')}</ol>
      <div class="linha"><button data-acao="editar" data-id="${m.id}">Editar</button></div>` : ''}
  </article>`;
}

const linhaTarefa = t => `<li class="${t.feita ? 'ok' : ''}"><input type="checkbox" data-acao="marcar" data-id="${t.id}" ${t.feita ? 'checked' : ''} aria-label="${esc(t.nome)}">
  <button class="txt" data-acao="editar" data-id="${t.id}">${esc(t.nome)}<small>${esc(t.area || '')} · ${t.data < hoje() && !t.feita ? '<b class="atrasado">atrasada</b> ' : ''}${curta(t.data)}</small></button></li>`;

const vazio = () => `<section class="card boas"><h2>Vamos começar?</h2><p>Importe o arquivo do seu plano, entre com Google se já importou em outro aparelho, ou crie sua primeira meta.</p>
  <div class="linha"><button class="pri" data-acao="importar">Importar meu plano</button><button data-acao="nova-meta">Criar meta</button></div></section>`;

const VISTAS = {
  hoje() {
    const h = hoje(), ms = metas().filter(m => !situacao(m, h).fim);
    if (!itens.length) return ['Hoje', '', vazio()];
    const batidas = ms.filter(m => { const s = situacao(m, h); return s.feito >= s.alvo; }).length;
    const ts = tarefas().filter(t => !t.feita && t.data <= soma(segunda(h), 13));
    return ['Hoje', data(h).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }),
      `<section class="painel"><p>Constância antes de intensidade</p><strong>${batidas} de ${ms.length}</strong><span>metas no alvo agora</span>${barra(batidas, ms.length || 1, '#ffc54d')}</section>
      <div class="colunas"><div><h2>Registrar</h2><div class="grade">${ms.map(m => cartao(m)).join('')}</div></div>
      <div><h2>Próximas tarefas</h2><ul class="lista card">${ts.map(linhaTarefa).join('') || '<li>Nada pendente por aqui. 🙌</li>'}</ul>
      <button data-acao="nova-tarefa">+ Tarefa</button></div></div>`];
  },
  metas() {
    const feitas = tarefas().filter(t => t.feita);
    return ['Metas', 'Etapas, prazos e o que vem depois', `<div class="linha topo"><button class="pri" data-acao="nova-meta">+ Meta</button><button data-acao="nova-tarefa">+ Tarefa</button></div>
      <div class="grade dupla">${metas().map(m => cartao(m, true)).join('')}</div>
      ${feitas.length ? `<h2>Tarefas concluídas</h2><ul class="lista card">${feitas.map(linhaTarefa).join('')}</ul>` : ''}`];
  },
  ritmo() {
    const h = hoje();
    const ks = [...Array(8)].map((_, i) => {
      if (periodo === 'semana') return soma(segunda(h), (i - 7) * 7);
      const d = data(h.slice(0, 7) + '-01'); d.setMonth(d.getMonth() + i - 7); return iso(d).slice(0, 7);
    });
    const rotulo = k => periodo === 'semana' ? curta(k) : data(k + '-01').toLocaleDateString('pt-BR', { month: 'short' });
    const lista = metas().map(m => {
      // meta semanal vista por mês (e mensal vista por semana) soma os registros do período
      const t = {};
      for (const [d, n] of Object.entries(m.log || {})) t[chave(periodo, d)] = (t[chave(periodo, d)] || 0) + n;
      const alvo = m.ciclo === periodo ? situacao(m, h).alvo : 0;
      const max = Math.max(alvo, 1, ...ks.map(k => t[k] || 0));
      return `<article class="card" style="--area:${AREAS[m.area] || '#777'}"><h3>${esc(m.nome)}</h3>
        <small>${alvo ? `Alvo: ${alvo} ${CICLO[m.ciclo]}` : 'Total registrado no período'}</small>
        <div class="colunas8">${ks.map(k => `<div class="${alvo && t[k] >= alvo ? 'bateu' : ''}"><b>${t[k] || 0}</b><i style="height:${(t[k] || 0) / max * 70 + 3}px"></i><small>${rotulo(k)}</small></div>`).join('')}</div></article>`;
    }).join('');
    return ['Ritmo', 'Últimos 8 períodos', `<div class="abas">${['semana', 'mes'].map(p => `<button data-acao="periodo" data-id="${p}" aria-pressed="${p === periodo}">${p === 'semana' ? 'Semanal' : 'Mensal'}</button>`).join('')}</div>
      <div class="grade dupla">${lista || '<p>Crie metas para ver o ritmo.</p>'}</div>`];
  },
  revisao() {
    const h = hoje();
    let k;
    if (periodo === 'semana') k = soma(segunda(h), desloc * 7);
    else { const d = data(h.slice(0, 7) + '-01'); d.setMonth(d.getMonth() + desloc); k = iso(d).slice(0, 7); }
    const id = `rev-${periodo}-${k}`, r = itens.find(x => x.id === id) || {};
    const resumo = metas().filter(m => m.ciclo === periodo).map(m => {
      const v = totais(m)[k] || 0, alvo = situacao(m, h).alvo;
      return `<li>${v >= alvo ? '✅' : '◻️'} ${esc(m.nome)} <b>${v}/${alvo}</b></li>`;
    }).join('');
    return ['Revisão', periodo === 'semana' ? `Semana de ${curta(k)} a ${curta(soma(k, 6))}` : data(k + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
      `<div class="abas">${['semana', 'mes'].map(p => `<button data-acao="periodo" data-id="${p}" aria-pressed="${p === periodo}">${p === 'semana' ? 'Semanal' : 'Mensal'}</button>`).join('')}
      <span class="espaco"></span><button data-acao="voltar" aria-label="Período anterior">‹</button><button data-acao="avancar" aria-label="Próximo período">›</button></div>
      <ul class="lista card">${resumo || '<li>Sem metas neste tipo de período.</li>'}</ul>
      <form id="rev" class="card" data-id="${id}">${[['funcionou', 'O que funcionou'], ['travou', 'O que travou'], ['ajustes', 'Ajustes para o próximo']].map(([n, l]) => `<label>${l}<textarea name="${n}" rows="3">${esc(r[n])}</textarea></label>`).join('')}<button class="pri">Salvar revisão</button></form>`];
  },
  ajustes: () => ['Ajustes', 'Seus dados', `<section class="card"><h3>Sincronização</h3><p>Use o botão no topo para entrar com Google e ver os mesmos dados no celular e no computador.</p></section>
    <section class="card"><h3>Backup</h3><p>Salve uma cópia de vez em quando. Importar atualiza itens com o mesmo código e acrescenta os novos.</p>
    <div class="linha"><button data-acao="exportar">Salvar backup</button><button data-acao="importar">Importar</button></div></section>
    <section class="card"><h3>Instalar</h3><p>No celular: menu do navegador → Adicionar à tela inicial. No PC: ícone de instalar na barra de endereço.</p></section>`]
};

function desenhar() {
  // não redesenha a revisão enquanto a pessoa digita
  if (vista === 'revisao' && document.activeElement?.tagName === 'TEXTAREA') return;
  const [t, s, html] = VISTAS[vista]();
  $('#titulo').textContent = t; $('#sub').textContent = s; $('#tela').innerHTML = html;
  document.querySelectorAll('#nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === vista ? 'page' : 'false'));
}

const campo = (n, l, v = '', tipo = 'text', extra = '') => `<label>${l}<input name="${n}" type="${tipo}" value="${esc(v)}" ${extra}></label>`;
const opcoes = (n, l, obj, v) => `<label>${l}<select name="${n}">${Object.entries(obj).map(([k, r]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${r}</option>`).join('')}</select></label>`;

function formulario(tipo, x) {
  const d = $('#dlg'), areas = Object.fromEntries(Object.keys(AREAS).map(a => [a, a]));
  const linhas = (x?.etapas || [{ nome: '', alvo: 1 }]).map(e => [e.nome, e.alvo, e.ciclos || 1, e.prazo || ''].join(' | ')).join('\n');
  d.innerHTML = `<form><h2>${x ? 'Editar' : 'Nova'} ${tipo}</h2>${campo('nome', 'Nome', x?.nome, 'text', 'required maxlength="120"')}${opcoes('area', 'Área', areas, x?.area)}
    ${tipo === 'tarefa' ? campo('data', 'Prazo', x?.data || hoje(), 'date', 'required') :
      `${opcoes('ciclo', 'Conta', { semana: 'por semana', mes: 'por mês', total: 'no total (acumulado)' }, x?.ciclo)}${campo('unidade', 'Unidade (vezes, vendas, livros…)', x?.unidade)}${campo('inicio', 'Começa em', x?.inicio || hoje(), 'date')}
      <label>Etapas, uma por linha: nome | alvo | quantas vezes bater | prazo (AAAA-MM-DD)<textarea name="etapas" rows="4" required>${esc(linhas)}</textarea></label>`}
    <div class="linha">${x ? '<button type="button" name="excluir" class="perigo">Excluir</button>' : ''}<span class="espaco"></span><button type="button" name="fechar">Cancelar</button><button class="pri">Salvar</button></div></form>`;
  d.querySelector('[name=fechar]').onclick = () => d.close();
  const ex = d.querySelector('[name=excluir]');
  if (ex) ex.onclick = () => { if (confirm(`Excluir "${x.nome}"?`)) { d.close(); apagar(x.id); } };
  d.querySelector('form').onsubmit = ev => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.target));
    const novo = { ...x, ...f, nome: f.nome.trim(), tipo, id: x?.id || crypto.randomUUID() };
    if (tipo === 'meta') {
      novo.etapas = f.etapas.split('\n').filter(l => l.trim()).map(l => {
        const [nome, alvo, ciclos, p] = l.split('|').map(s => s.trim());
        return { nome, alvo: Number(alvo) || 1, ciclos: Number(ciclos) || 1, ...(/^\d{4}-\d{2}-\d{2}$/.test(p) && { prazo: p }) };
      });
      novo.log ||= {}; novo.ordem ??= itens.length;
    }
    if (!valido(novo)) return avisar('Confira os campos.');
    d.close(); salvar(novo);
  };
  d.showModal();
}

function importar() {
  const i = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
  i.onchange = async () => {
    try {
      const lista = JSON.parse(await i.files[0].text());
      const bons = lista.filter(valido);
      if (!bons.length) throw 0;
      for (const x of bons) {
        const velho = itens.find(y => y.id === x.id);
        if (velho?.log) x.log = { ...x.log, ...velho.log }; // não perde o que já foi registrado
        salvar(x);
      }
      avisar(`${bons.length} itens importados.`);
    } catch { avisar('Arquivo inválido.'); }
  };
  i.click();
}

document.addEventListener('click', e => {
  const v = e.target.closest('#nav button');
  if (v) { vista = v.dataset.v; desloc = 0; document.activeElement.blur(); desenhar(); return scrollTo(0, 0); }
  const b = e.target.closest('[data-acao]');
  if (!b) return;
  const { acao, id } = b.dataset, x = itens.find(y => y.id === id);
  ({
    mais: () => registrar(id, 1), menos: () => registrar(id, -1),
    marcar: () => salvar({ ...x, feita: b.checked }),
    editar: () => formulario(x.tipo, x), 'nova-meta': () => formulario('meta'), 'nova-tarefa': () => formulario('tarefa'),
    periodo: () => { periodo = id; desloc = 0; desenhar(); },
    voltar: () => { desloc--; desenhar(); }, avancar: () => { desloc++; desenhar(); },
    importar,
    exportar: () => {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(itens, null, 1)], { type: 'application/json' })), download: `planner-backup-${hoje()}.json` });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  })[acao]?.();
});
document.addEventListener('submit', e => {
  if (e.target.id !== 'rev') return;
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  document.activeElement.blur();
  salvar({ id: e.target.dataset.id, tipo: 'revisao', ...f });
  avisar('Revisão salva.');
});
document.addEventListener('visibilitychange', () => document.hidden || desenhar()); // vira o dia/semana sozinho
desenhar();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
