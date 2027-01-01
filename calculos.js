// Datas e regras das metas. Sem tela aqui, para dar para testar com o Node.
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const data = s => new Date(s + 'T12:00:00');
export const soma = (s, n) => { const d = data(s); d.setDate(d.getDate() + n); return iso(d); };
export const segunda = s => soma(s, -((data(s).getDay() + 6) % 7));
export const chave = (ciclo, s) => ciclo === 'semana' ? segunda(s) : ciclo === 'mes' ? s.slice(0, 7) : 'total';

export function totais(meta) {
  const t = {};
  const ini = meta.inicio ? chave(meta.ciclo, meta.inicio) : '';
  for (const [d, n] of Object.entries(meta.log || {})) {
    const k = chave(meta.ciclo, d);
    if (meta.ciclo !== 'total' && k < ini) continue;
    t[k] = (t[k] || 0) + n;
  }
  return t;
}

// Etapa atual é calculada a partir dos registros: bateu, passa para a próxima; desfez, volta.
export function situacao(meta, hoje) {
  const t = totais(meta), et = meta.etapas;
  let i = 0, cheios = 0;
  if (meta.ciclo === 'total') {
    const feito = t.total || 0;
    while (i < et.length && feito >= et[i].alvo) i++;
    const e = et[Math.min(i, et.length - 1)];
    return { i, fim: i === et.length, etapa: e, feito, alvo: e.alvo, cheios: 0 };
  }
  for (const k of Object.keys(t).sort()) {
    if (i >= et.length - 1) break; // a última etapa é contínua
    if (t[k] >= et[i].alvo && ++cheios >= (et[i].ciclos || 1)) { i++; cheios = 0; }
  }
  const e = et[i];
  if (i === et.length - 1) cheios = Object.entries(t).filter(([k, v]) => v >= e.alvo).length;
  return { i, fim: false, etapa: e, feito: t[chave(meta.ciclo, hoje)] || 0, alvo: e.alvo, cheios };
}

const texto = v => typeof v === 'string';
export function valido(x) {
  if (!x || !texto(x.id) || !/^[\w-]{1,80}$/.test(x.id)) return false;
  if (x.tipo === 'meta') return texto(x.nome) && ['semana', 'mes', 'total'].includes(x.ciclo) && Array.isArray(x.etapas) && x.etapas.length > 0 &&
    x.etapas.every(e => e && texto(e.nome) && Number.isFinite(e.alvo) && e.alvo > 0) &&
    Object.entries(x.log || {}).every(([d, n]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(n));
  if (x.tipo === 'tarefa') return texto(x.nome) && /^\d{4}-\d{2}-\d{2}$/.test(x.data);
  return x.tipo === 'revisao';
}
