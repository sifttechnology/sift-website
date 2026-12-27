import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { vai } from '../scripts/scorri.js';
import { flow, getY, guideH, setY, toTop } from './flow.js';
import EuroMap from './EuroMap.jsx';
import { COMPANIES, EXTRA, LISTS, CHAPTERS } from './lynx-data.js';
import { scarica } from './pdf.js';
import { ASP, Copertina, Pannello, oggi } from './Report.jsx';
import { Coda } from './Coda.jsx';
import { FIG, Figura, servizio } from './Figure.jsx';

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const it = (v) => String(v).replace('.', ',');
const tot = (l) => l.reduce((a, x) => a + x.v, 0);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Riga di un'azienda, come nelle liste dell'app: il quadratino prende sempre lo stesso colore
const TINTE = ['#d5eef0', '#faedc0', '#e0f0e8', '#fbe3e6', '#e6e2f6'];
const tinta = (c) => TINTE[[...c.id].reduce((a, x) => a + x.charCodeAt(0), 0) % TINTE.length];
const Av = ({ c, big }) => <span class={big ? 'av big' : 'av'} style={{ background: tinta(c) }}>{c.initials}</span>;
const TAG = { cliente: 'Cliente', fornitore: 'Fornitore', seguire: 'Da seguire' };
const GEN = { accordi: 'Accordi', persone: 'Persone', prodotti: 'Prodotti', investimenti: 'Investimenti' };
const SENSO = {
  accordi: 'Un accordo nuovo può cambiare volumi e fornitori. Chiedi quale parte è ancora da assegnare.',
  persone: 'Cercano una competenza che oggi manca. È un buon momento per farsi conoscere, prima che il ruolo sia coperto.',
  prodotti: 'La gamma si sta muovendo. Controlla se quello che offri si adatta alla parte nuova.',
  investimenti: 'Stanno spendendo per crescere. Conviene presentarsi prima che le scelte sugli impianti siano chiuse.',
};
const cerca = (t) => t.toLowerCase().trim();
function Company({ c, open, tag }) {
  return <button type="button" class="lx-co" onClick={() => open(c.id)}><Av c={c} /><b>{c.name}{tag && <em class="lx-tag">{TAG[tag]}</em>}</b><span>{c.city}, {c.land}</span><span>{cap(c.sector)}</span><Icon n="destra" s={18} /></button>;
}
function Folder({ l, n, open }) {
  const w = 300, h = 178, a = 102, b = 132, t = 24;
  const body = `M.5 ${h - 16.5}V14.5A14 14 0 0 1 14.5 .5H${a}C${a + 15} .5 ${b - 15} ${t} ${b} ${t}H${w - 16.5}A16 16 0 0 1 ${w - 0.5} ${t + 16}V${h - 16.5}A16 16 0 0 1 ${w - 16.5} ${h - 0.5}H16.5A16 16 0 0 1 .5 ${h - 16.5}Z`;
  return <button type="button" class="lx-fold" onClick={() => open(l.id)}><svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><path d={`M${a + 12} 44V13H${w - 28}A25 19 0 0 1 ${w - 3.5} 32V44Z`} fill={l.color} /><path class="b" d={body} /></svg><span class="in"><b>{l.name}</b><span><i>{n} aziende</i><i>{l.when}</i></span></span></button>;
}
export default function LynxApp({ start, onTask = () => {}, onDeep = () => {}, back }) {
  const [view, setView] = useState({ n: 'home' });
  const [mine, setMine] = useState(COMPANIES);
  const [src, setSrc] = useState(null);
  const [chap, setChap] = useState('sintesi');
  const [chat, setChat] = useState({});
  const [q, setQ] = useState('');
  const [find, setFind] = useState('');
  const [adding, setAdding] = useState(0);
  const [toast, setToast] = useState('');
  const [paese, setPaese] = useState(null);
  const [note, setNote] = useState({}), [apri, setApri] = useState(null);
  const [esc, setEsc] = useState({}), [mie, setMie] = useState({}), [link, setLink] = useState('');
  const [lq, setLq] = useState(null), [busy, setBusy] = useState(false), [sez, setSez] = useState({});
  const [liste, setListe] = useState(LISTS), [crea, setCrea] = useState(null), [tag, setTag] = useState({});
  const [verso, setVerso] = useState('exp'), [gen, setGen] = useState('tutti'), [senso, setSenso] = useState({}), [cat, setCat] = useState('tutto');
  const [asp, setAsp] = useState(ASP), [vers, setVers] = useState([]);
  const [coda, setCoda] = useState(false), [fatte, setFatte] = useState([]), [agg, setAgg] = useState(null);
  const spots = useRef({});
  const body = useRef(), tm = useRef([]), tt = useRef(), srcBtn = useRef();
  const c = view.id && view.n !== 'list' && mine.find((x) => x.id === view.id);
  const list = view.n === 'list' && liste.find((l) => l.id === view.id);

  const id = (v) => `${v.n}-${v.id || ''}`;
  // keep: torna al punto in cui si era; quiet: arrivo da un link, il tasto indietro deve uscire dalla pagina
  const go = (v, { keep, quiet } = {}) => { spots.current[id(view)] = getY(body.current); setView(v); setSrc(null); if (v.n !== 'home' && !quiet) onDeep(); requestAnimationFrame(() => { const y = spots.current[id(v)]; keep && y != null ? setY(body.current, y) : toTop(body.current); body.current?.focus({ preventScroll: true }); }); };
  const up = () => { if (view.n === 'rep') return go({ n: 'co', id: view.id, from: view.from }, { keep: true }); if (view.n === 'co' && view.from) return go({ n: 'list', id: view.from }, { keep: true }); go({ n: 'home' }, { keep: true }); };
  if (back) back.current = () => { if (view.n === 'home') return 'fuori'; if (src) { setSrc(null); return 'dentro'; } const last = view.n === 'list' || view.n === 'find' || (view.n === 'co' && !view.from); up(); return last ? 'inizio' : 'dentro'; };
  const open = (id, quiet) => { setChap('sintesi'); setQ(''); setPaese(null); setVerso('exp'); setGen('tutti'); setCat('tutto'); setVers([]); setApri(null); setLink(''); go({ n: 'co', id, from: view.n === 'list' ? view.id : view.n === 'co' ? view.from : undefined }, { quiet: quiet === true }); onTask('dossier'); };
  const openList = (id) => { setLq(null); go({ n: 'list', id }); onTask('lista'); };
  const report = () => { go({ n: 'rep', id: c.id, from: view.from }); onTask('report'); };
  const fatto = (o) => setFatte((l) => [{ id: Date.now() + Math.random(), ...o }, ...l].slice(0, 8));
  const say = (t) => { setToast(t); clearTimeout(tt.current); tt.current = setTimeout(() => setToast(''), 2600); };
  useEffect(() => { if (start) open(start, true); }, [start]);
  useEffect(() => () => { tm.current.forEach(clearTimeout); clearTimeout(tt.current); }, []);

  const cite = (n, e) => { const b = e?.currentTarget; srcBtn.current = b; setSrc(src === n ? null : n); onTask('fonte'); if (b && flow()) { const over = b.getBoundingClientRect().bottom - (innerHeight - 260); if (over > 0) vai(scrollY + over); } };
  const closeSrc = () => { setSrc(null); srcBtn.current?.focus?.(); };
  const Ref = ({ n }) => <button type="button" class={src === n ? 'lx-ref on' : 'lx-ref'} aria-label={`Fonte ${n}`} onClick={(e) => cite(n, e)}>{n}</button>;
  const rich = (t) => t.split(/(\[\d+\])/).map((p, i) => { const m = p.match(/^\[(\d+)\]$/); return m ? <Ref key={i} n={+m[1]} /> : p; });

  function onScroll() {
    if (view.n !== 'co') return; const box = body.current, fl = flow(), top = fl ? guideH() : box.getBoundingClientRect().top; let cur = 'sintesi';
    box.querySelectorAll('[data-ch]').forEach((s) => { if (s.getBoundingClientRect().top - top < 190) cur = s.dataset.ch; });
    if (fl ? box.getBoundingClientRect().bottom < innerHeight : box.scrollTop + box.clientHeight > box.scrollHeight - 8) cur = 'fonti';
    if (cur !== chap) setChap(cur);
  }
  const jump = (id) => { const box = body.current, s = box.querySelector(`[data-ch=${id}]`); if (flow()) return vai(scrollY + s.getBoundingClientRect().top - guideH() - 64); box.scrollTo({ top: box.scrollTop + s.getBoundingClientRect().top - box.getBoundingClientRect().top - 62, behavior: reduce() ? 'auto' : 'smooth' }); };
  useEffect(() => { if (view.n !== 'co') return; const f = () => flow() && onScroll(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); });
  useEffect(() => { const n = body.current?.querySelector('.lx-chaps'); const a = n?.querySelector('[aria-current]'); if (a) n.scrollTo({ left: a.offsetLeft - 40, behavior: reduce() ? 'auto' : 'smooth' }); }, [chap]);

  function ask(text) {
    const t = text.trim(); if (!t) return; setQ(''); setSrc(null);
    const words = t.toLowerCase().match(/[a-zà-ú]{5,}/g) || [];
    const best = c.deep.map((d) => ({ d, n: words.filter((w) => d.q.toLowerCase().includes(w.slice(0, 6))).length })).sort((a, b) => b.n - a.n)[0];
    const a = best?.n ? best.d.a : 'In questa demo rispondo solo alle domande già pronte qui accanto. Nel prodotto la risposta parte dal dossier e dalle sue fonti.';
    setChat((o) => ({ ...o, [c.id]: [...(o[c.id] || []), { q: t, a }] })); onTask('domanda');
  }
  function add() {
    setAdding(1); const pace = reduce() ? 60 : 800;
    [2, 3, 4].forEach((s, i) => tm.current.push(setTimeout(() => setAdding(s), pace * (i + 1))));
    tm.current.push(setTimeout(() => { setMine((m) => [...EXTRA, ...m]); setAdding(0); say('Il dossier di Reno Silos è pronto'); fatto({ t: 'Reno Silos', d: 'Dossier pronto', co: EXTRA[0].id }); }, pace * 4));
  }
  // Rilegge le fonti del dossier una alla volta. Nella demo non cambia nulla, e lo dice.
  function aggiorna() {
    if (agg) return; const x = c, n = x.sources.length, pace = reduce() ? 40 : 420; setAgg({ id: x.id, t: x.name, i: 1, n });
    for (let i = 2; i <= n; i++) tm.current.push(setTimeout(() => setAgg({ id: x.id, t: x.name, i, n }), pace * (i - 1)));
    tm.current.push(setTimeout(() => { setAgg(null); say('Fonti rilette: nessuna novità'); fatto({ t: x.name, d: 'Fonti rilette, nessuna novità', co: x.id }); }, pace * n));
  }
  const nuovaLista = (name, ids) => { const l = { id: `l${Date.now()}`, name, ids, color: '#b9c9ea', dot: '#4d6cae', when: 'adesso' }; setListe((o) => [...o, l]); setCrea(null); return l; };
  // Il file resta nel browser: si leggono solo i nomi e si cercano fra le aziende della demo
  const importa = async (e) => {
    const f = e.currentTarget.files[0]; e.currentTarget.value = ''; if (!f) return; if (f.size > 1e6) return say('Il file è troppo grande per la demo');
    const righe = (await f.text()).split(/\r?\n/).map((x) => cerca(x.split(/[;,\t]/)[0].replace(/"/g, ''))).filter((x) => x.length > 2);
    const ids = mine.filter((x) => righe.some((k) => cerca(x.name).includes(k) || k.includes(cerca(x.name)))).map((x) => x.id);
    if (!ids.length) return say('Nessun nome del file è fra le aziende della demo'); const l = nuovaLista(f.name.replace(/\.[^.]+$/, '').slice(0, 40), ids); say(ids.length === 1 ? 'Lista creata con un’azienda' : `Lista creata con ${ids.length} aziende`); openList(l.id);
  };
  const canAdd = mine.length === COMPANIES.length;
  const Add = () => adding ? <div class="lx-add busy" role="status"><i style={{ '--s': adding / 4 }} /><span>{['', 'Cerco Reno Silos nei registri', 'Leggo sito e notizie', 'Collego dati e fonti', 'Scrivo il dossier'][adding]}</span></div>
    : canAdd ? <button type="button" class="lx-add" onClick={add}><Icon n="plus" /> Aggiungi Reno Silos</button> : null;

  const hits = useMemo(() => { const f = find.toLowerCase().trim(); return f ? mine.filter((x) => `${x.name} ${x.sector} ${x.city} ${x.land}`.toLowerCase().includes(f)) : mine; }, [find, mine]);
  const Ch = ({ id, children }) => { const i = CHAPTERS.findIndex((x) => x[0] === id), k = `${c.id}-${id}`; return <section data-ch={id} class="lx-ch"><div class="lx-ct"><h3><span>{String(i + 1).padStart(2, '0')}</span> {CHAPTERS[i][1]}</h3><button type="button" class={note[k] ? 'lx-nb si' : 'lx-nb'} aria-expanded={apri === k} aria-label={`Nota su ${CHAPTERS[i][1]}`} onClick={() => setApri(apri === k ? null : k)}><Icon n="note" s={17} /> Nota</button></div>{apri === k ? <textarea class="lx-in lx-nt" rows={2} aria-label={`La tua nota su ${CHAPTERS[i][1]}`} placeholder="Scrivi una nota per te" value={note[k] || ''} onInput={(e) => setNote((o) => ({ ...o, [k]: e.currentTarget.value }))} /> : note[k] && <p class="lx-nota">{note[k]}</p>}{children}</section>; };
  // Domande a tutta la lista: la risposta si calcola dai dossier delle aziende
  const DL = [['conf', 'Confronta fatturato e dipendenti'], ['est', 'Chi vende di più all’estero?'], ['nov', 'Che cosa è successo da poco?']];
  const inLista = list ? mine.filter((x) => list.ids.includes(x.id)) : [];
  const rispo = () => {
    const per = (f) => [...inLista].sort((a, b) => f(b) - f(a));
    if (lq === 'conf') { const r = per((x) => x.revenue.at(-1).v); return { t: `La più grande è ${r[0].name}, con ${r[0].kpi[0].v} di fatturato.`, capo: ['Azienda', 'Fatturato', 'Dipendenti'], dati: r.map((x) => [x, x.kpi[0].v, x.kpi[1].v]) }; }
    if (lq === 'est') { const r = per((x) => x.exp.share); return { t: `${r[0].name} vende fuori dal suo paese il ${r[0].exp.share}% di quello che produce.`, capo: ['Azienda', 'Vendite all’estero', 'Primo paese'], dati: r.map((x) => [x, `${x.exp.share}%`, x.exp.rows[0][0]]) }; }
    return { t: 'Il fatto più recente di ogni azienda, con la data.', capo: ['Azienda', 'Data', 'Fatto'], dati: inLista.map((x) => [x, x.signals[0].d, x.signals[0].t]) };
  };
  async function pdfLista() {
    if (busy) return; setBusy(true); const per = [...inLista].sort((a, b) => b.revenue.at(-1).v - a.revenue.at(-1).v);
    const b = [{ h: 'Le aziende a confronto' }, { tab: { capo: ['Azienda', 'Sede', 'Fatturato', 'Dipendenti', 'Estero'], col: [0.3, 0.26, 0.18, 0.14, 0.12], dati: per.map((x) => [x.name, `${x.city}, ${x.land}`, x.kpi[0].v, String(x.kpi[1].v), `${x.exp.share}%`]) } }, { h: 'Che cosa è successo da poco' }, { li: inLista.map((x) => `${x.name}, ${x.signals[0].d}: ${x.signals[0].t}`) }, { h: 'Quando farsi sentire' }, ...per.flatMap((x) => [{ h3: x.name }, { p: x.sell.when }])];
    try { await scarica({ file: 'SIFT-Lynx-lista-di-esempio.pdf', marca: 'Lynx', tema: { punto: '#0a5d46', barra: '#a9c5bc' }, titolo: list.name, sotto: 'Report di lista', asp: { ...ASP, oggi: oggi() }, meta: [per.length === 1 ? 'Un’azienda' : `${per.length} aziende`, 'Esempio, dalla demo'], blocchi: b, nota: 'Esempio dalla demo di SIFT: aziende, numeri e fonti sono inventati.', pagina: (i, n) => `Pagina ${i} di ${n}` }); say('PDF scaricato'); fatto({ t: list.name, d: 'Report di lista pronto', li: list.id }); } catch { say('Il PDF non è partito. Riprova.'); }
    setBusy(false);
  }
  const vedi = (id) => sez[id] !== false, conf = [['Punti a favore', 'good'], ['Attenzione', 'care']];
  async function pdf() {
    if (busy) return; setBusy(true);
    const S = { sintesi: [{ p: `${c.brief} [2]`, big: true }, ...c.who.map((x) => ({ p: `${x} [2]` })), { kv: [['Ragione sociale', c.legal], ...c.registry] }], prodotti: [{ kv: c.products }], mercati: [{ kv: c.where }, ...conf.flatMap(([t, k]) => [{ h3: t }, { li: c.sell[k] }]), { h3: 'Il momento giusto' }, { p: c.sell.when }], relazioni: [{ kv: c.relations }], segnali: [{ li: c.signals.map((x) => `${x.d}: ${x.t} [${x.n}]`) }],
      dogana: [{ p: `Spedizioni in export negli ultimi dodici mesi: ${c.spedizioni.reduce((a, x) => a + x.v, 0)} [${c.dn}]` }, { barre: c.spedizioni.map((x) => [x.m, x.v]), tutte: true }, { h3: 'Quota delle vendite per paese' }, { kv: c.exp.rows.map(([k, v]) => [k, `${v}%`]) }, { h3: `Import, spedizioni negli ultimi dodici mesi: ${tot(c.imp.mesi)}` }, { kv: c.imp.rows.map(([k, v]) => [k, `${v}%`]) }], bilanci: [{ h3: 'Fatturato, milioni di euro' }, { barre: c.revenue.map((r) => [String(r.y), r.v, it(r.v)]) }, { h3: 'Dipendenti' }, { barre: c.staff.map((r) => [String(r.y), r.v]) }, { p: c.figures }],
      cambiato: [{ li: c.cambi.map((x) => (x.da ? `${x.d}: ${x.k}, da ${x.da} a ${x.a} [${x.n}]` : `${x.d}: ${x.t} [${x.n}]`)) }], fonti: [{ li: c.sources.filter((x) => !esc[`${c.id}-${x.n}`]).map((x) => `[${x.n}] ${x.t}. ${x.d}, ${x.when}`) }] };
    const b = CHAPTERS.filter(([id]) => vedi(id)).flatMap(([id, t]) => [{ h: t }, ...S[id], ...(note[`${c.id}-${id}`] ? [{ h3: 'La tua nota' }, { p: note[`${c.id}-${id}`] }] : [])]);
    try { await scarica({ file: 'SIFT-Lynx-dossier-di-esempio.pdf', marca: 'Lynx', tema: { punto: '#0a5d46', barra: '#a9c5bc' }, titolo: c.name, sotto: `${cap(c.sector)}, ${c.city}`, asp: { ...asp, oggi: oggi(), perTesto: `Per ${asp.per}` }, meta: [`${c.sources.length} fonti citate`, 'Dossier di esempio, dalla demo'], blocchi: b, nota: 'Esempio dalla demo di SIFT: azienda, numeri e fonti sono inventati.', pagina: (i, n) => `Pagina ${i} di ${n}` }); say('PDF scaricato'); fatto({ t: c.name, d: 'Report in PDF pronto', co: c.id }); } catch { say('Il PDF non è partito. Riprova.'); }
    setBusy(false);
  }
  const chart = (data, unit) => { const m = Math.max(...data.map((r) => r.v)); return <div class="lx-chart" role="img" aria-label={data.map((r) => `${r.y}: ${it(r.v)} ${unit}`).join(', ')}>{data.map((r) => <div key={r.y}><b>{it(r.v)}</b><i style={{ '--v': r.v / m }} /><small>{r.y}</small></div>)}</div>; };
  const S = c && src && c.sources.find((s) => s.n === src);

  return (
    <div class="lx">
      <nav class="lx-side" aria-label="Lynx">
        <img src={`${import.meta.env.BASE_URL}lynx-logo.webp`} width="28" height="28" alt="" /><strong class="ax-marca">LYNX <i>by sift</i></strong>
        <div>
          <button type="button" aria-label="Il tuo spazio" title="Il tuo spazio" aria-current={view.n === 'home' ? 'page' : undefined} onClick={() => go({ n: 'home' })}><Icon n="grid" /><span class="lb">Spazio</span></button>
          <button type="button" aria-label="Cerca" title="Cerca" aria-current={view.n === 'find' ? 'page' : undefined} onClick={() => go({ n: 'find' })}><Icon n="search" /><span class="lb">Cerca</span></button>
          <button type="button" class="bcoda" aria-label="Coda" title="Coda" aria-expanded={coda} onClick={() => setCoda(!coda)}><Icon n="coda" /><span class="lb">Coda</span>{adding || agg ? <em class="gira" /> : fatte.length > 0 && <em>{fatte.length}</em>}</button>
        </div>
      </nav>
      <div class="lx-main" ref={body} tabIndex={-1} onScroll={onScroll} data-scorre>
        {view.n === 'home' && <div class="lx-pad grid">
          <div class="lx-apri"><h2>LYNX</h2><p>I tuoi dati, le tue ricerche</p><form class="lx-cerca" onSubmit={(e) => { e.preventDefault(); if (find.trim() && hits.length === 1) open(hits[0].id); else go({ n: 'find' }); }}><Icon n="search" /><label class="sr" for="lx-h">Cerca un’azienda</label><input id="lx-h" enterkeyhint="search" autocomplete="off" value={find} onInput={(e) => setFind(e.currentTarget.value)} placeholder="Cerca le aziende per nome, poi premi invio" /><button aria-label="Cerca"><Icon n="freccia" /></button></form>
            {find.trim() && <div class="lx-sug"><p>{hits.length ? 'Nel tuo spazio' : 'Nessuna azienda con questo nome nel tuo spazio'}</p>{hits.slice(0, 5).map((x) => <button type="button" key={x.id} onClick={() => open(x.id)}><Av c={x} /><b>{x.name}</b><span>{x.city}, {x.land}</span></button>)}</div>}</div>
          <div class="lx-tl"><h3>Liste <em>{liste.length}</em></h3><label class="lx-btn lx-imp"><input type="file" accept=".csv,.txt,text/csv,text/plain" onChange={importa} /><Icon n="su" s={18} /> Importa file</label><button type="button" class="lx-btn verde" aria-expanded={!!crea} onClick={() => setCrea(crea ? null : { nome: '', ids: [] })}><Icon n="plus" s={18} /> Nuova lista</button></div>
          {crea && <form class="lx-crea" onSubmit={(e) => { e.preventDefault(); const l = nuovaLista(crea.nome.trim(), crea.ids); say('Lista creata'); openList(l.id); }}><label for="lx-n">Nome della lista</label><input id="lx-n" class="lx-in" autocomplete="off" maxLength={40} value={crea.nome} onInput={(e) => { const nome = e.currentTarget.value; setCrea((o) => ({ ...o, nome })); }} placeholder="Per esempio: da chiamare a gennaio" />
            <div class="qs" role="group" aria-label="Scegli le aziende">{mine.map((x) => <button type="button" key={x.id} aria-pressed={crea.ids.includes(x.id)} onClick={() => setCrea((o) => ({ ...o, ids: o.ids.includes(x.id) ? o.ids.filter((k) => k !== x.id) : [...o.ids, x.id] }))}>{x.name}</button>)}</div>
            <div class="az"><button class="lx-btn verde" disabled={!crea.nome.trim() || !crea.ids.length}>Crea lista</button><button type="button" class="lx-btn" onClick={() => setCrea(null)}>Annulla</button></div></form>}
          <div class="lx-folds">{liste.map((l) => <Folder key={l.id} l={l} n={l.ids.length} open={openList} />)}</div>
          <h3>Aziende <em>{mine.length}</em></h3><div class="lx-cos">{Add()}{mine.map((x) => <Company key={x.id} c={x} open={open} tag={tag[x.id]} />)}</div>
        </div>}

        {list && <div class="lx-pad grid">
          <div class="lx-hd lista" style={{ '--t': list.color }}><button type="button" class="lx-ic" aria-label="Torna allo spazio di lavoro" onClick={up}><Icon n="back" /></button><h2>{list.name}</h2><span>{list.ids.length} aziende</span><button type="button" class="lx-btn verde" disabled={busy} onClick={pdfLista}><Icon n="giu" s={18} /> {busy ? 'Preparo il PDF' : 'Report di lista'}</button></div>
          <section class="lx-dl"><h3>Chiedi alla lista</h3><div class="qs">{DL.map(([id, t]) => <button type="button" key={id} aria-pressed={lq === id} onClick={() => { setLq(id); onTask('confronto'); }}>{t}</button>)}</div>
            <div aria-live="polite">{lq && (() => { const r = rispo(); return <><p>{r.t}</p><div class="ax-tab"><table><thead><tr>{r.capo.map((x) => <th key={x}>{x}</th>)}</tr></thead><tbody>{r.dati.map(([x, a, b]) => <tr key={x.id}><th scope="row"><button type="button" onClick={() => open(x.id)}>{x.name}</button></th><td>{a}</td><td>{b}</td></tr>)}</tbody></table></div></>; })()}</div></section>
          <h3>Aziende <em>{list.ids.length}</em></h3><div class="lx-cos">{mine.filter((x) => list.ids.includes(x.id)).map((x) => <Company key={x.id} c={x} open={open} tag={tag[x.id]} />)}</div>
          <h3>Mappa delle sedi <em>{list.ids.length}</em></h3><EuroMap items={mine.filter((x) => list.ids.includes(x.id))} open={open} />
        </div>}

        {view.n === 'find' && <div class="lx-pad grid"><h2>Cerca</h2><div class="lx-cerca"><Icon n="search" /><label class="sr" for="lx-f">Cerca per nome, settore o città</label><input id="lx-f" type="search" enterkeyhint="search" autocomplete="off" value={find} onInput={(e) => setFind(e.currentTarget.value)} placeholder="Nome, settore o città" /></div><div class="lx-cos" style={{ marginTop: '1.25rem' }}>{hits.map((x) => <Company key={x.id} c={x} open={open} tag={tag[x.id]} />)}</div>{!hits.length && <p class="sub">Nessuna azienda corrisponde a “{find}”. Prova con una città, per esempio Vienna.</p>}</div>}

        {view.n === 'co' && c && <article class="lx-dos">
          <header class="lx-hero">
            <div class="id"><button type="button" class="lx-ic" aria-label="Torna indietro" onClick={up}><Icon n="back" /></button><Av c={c} big /><div><strong>{c.name}</strong><p>P.IVA {c.vat} <mark>confermata dal registro</mark></p></div><label class="lx-sel"><Icon n="etich" s={18} /><span class="sr">Etichetta di {c.name}</span><select value={tag[c.id] || ''} onChange={(e) => { const v = e.currentTarget.value; setTag((o) => ({ ...o, [c.id]: v })); }}><option value="">Etichetta</option>{Object.entries(TAG).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label><button type="button" class="lx-btn verde" onClick={report}><Icon n="doc" s={18} /> Report</button></div>
            <form class="lx-dom" onSubmit={(e) => { e.preventDefault(); ask(q); }}><label class="sr" for="lx-q">Fai una domanda su {c.name}</label><input id="lx-q" enterkeyhint="send" autocomplete="off" value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder={`Chiedi qualcosa su ${c.name}`} /><button disabled={!q.trim()} aria-label="Chiedi"><Icon n="up" /></button></form>
          </header>
          <div class="lx-chat lx-ask">
            <div class="qs">{c.deep.map((d) => <button type="button" key={d.q} onClick={() => ask(d.q)}>{d.q}</button>)}</div>
            <div aria-live="polite">{(chat[c.id] || []).map((m, i) => <div class="turn" key={i}><b>{m.q}</b><p>{rich(m.a)}</p>{(() => { const n = [...new Set((m.a.match(/\[\d+\]/g) || []).map((x) => +x.slice(1, -1)))]; return n.length > 0 && <details class="lx-come"><summary>Come ho risposto</summary><p>Ho letto il dossier di {c.name} e ho usato queste fonti:</p><ul>{c.sources.filter((x) => n.includes(x.n)).map((x) => <li key={x.n}><b>{x.t}</b>, {x.when}</li>)}</ul></details>; })()}</div>)}</div>
          </div>
          <nav class="lx-chaps" aria-label="Sezioni del dossier">{CHAPTERS.map(([id, t], i) => <button type="button" key={id} aria-current={chap === id ? 'true' : undefined} onClick={() => jump(id)}>{t}</button>)}</nav>
          <div class="lx-body">
            {Ch({ id: 'sintesi', children: <><dl class="lx-kpi"><div><dt>Sede</dt><dd>{c.city}, {c.land}</dd></div><div><dt>Settore</dt><dd>{cap(c.sector)}</dd></div>{c.kpi.map((k) => <div key={k.l}><dt>{k.l}</dt><dd>{k.v}<Ref n={k.n} /></dd><small>{k.note}</small></div>)}</dl><p class="big">{c.brief}<Ref n={2} /></p><div class="two"><div><h4>Chi è</h4>{c.who.map((x) => <p key={x}>{x}<Ref n={2} /></p>)}</div><div><h4>Direzione</h4>{c.lead.map((x) => <p key={x}>{x}<Ref n={1} /></p>)}</div></div><h4 class="su">Anagrafica</h4><dl class="lx-kv"><div><dt>Ragione sociale</dt><dd>{c.legal}</dd></div>{c.registry.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}<p>Dati dalla visura<Ref n={1} /></p></dl><h4 class="su">Dove si trova</h4><EuroMap key={c.id} items={[c, ...mine.filter((x) => x.id !== c.id && c.relations.some(([, v]) => v.startsWith(x.name)))]} open={(id) => id !== c.id && open(id)} evid={c.id} /><p class="ld">In verde {c.name}, in nero le aziende collegate che hai nel tuo spazio.</p></> })}
            {Ch({ id: 'prodotti', children: (() => { const l = c.products.map(([k, v], i) => ({ k, v, f: (FIG[c.id] || [])[i] })), sv = l.filter((x) => servizio(x.f)).length, su = l.filter((x) => cat === 'tutto' || servizio(x.f) === (cat === 'servizi')); return <>{sv > 0 && sv < l.length && <div class="lx-gen" role="group" aria-label="Filtra il catalogo">{[['tutto', 'Tutto', l.length], ['prodotti', 'Prodotti', l.length - sv], ['servizi', 'Servizi', sv]].map(([id, t, n]) => <button type="button" key={id} aria-pressed={cat === id} onClick={() => setCat(id)}>{t} <i>{n}</i></button>)}</div>}
              <ul class="lx-prod">{su.map((x) => <li key={x.k}><Figura f={x.f} /><small>{servizio(x.f) ? 'Servizio' : 'Prodotto'}</small><b>{x.k}</b><p>{x.v}<Ref n={2} /></p></li>)}</ul><p class="ld">Le aziende della demo sono inventate, quindi al posto delle foto ci sono tavole tecniche. In Lynx vedi le foto del catalogo.</p></>; })() })}
            {Ch({ id: 'mercati', children: <><dl class="lx-kv">{c.where.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><div class="two su">{conf.map(([t, k]) => <div key={k}><h4>{t}</h4><ul class={k === 'good' ? 'yes' : 'care'}>{c.sell[k].map((x) => <li key={x}>{x}</li>)}</ul></div>)}</div><p class="when"><b>Il momento giusto.</b> {c.sell.when}</p></> })}
            {Ch({ id: 'relazioni', children: <ul class="lx-rel">{c.relations.map(([k, v]) => { const m = mine.find((x) => v.startsWith(x.name) && x.id !== c.id); return <li key={v}><span>{k}</span>{m ? <button type="button" onClick={() => open(m.id)}>{v}</button> : <b>{v}</b>}</li>; })}</ul> })}
            {Ch({ id: 'segnali', children: (() => { const g = Object.keys(GEN).filter((k) => c.signals.some((x) => x.g === k)); return <>{g.length > 1 && <div class="lx-gen" role="group" aria-label="Filtra i segnali">{['tutti', ...g].map((k) => <button type="button" key={k} aria-pressed={gen === k} onClick={() => setGen(k)}>{k === 'tutti' ? 'Tutti' : GEN[k]} <i>{k === 'tutti' ? c.signals.length : c.signals.filter((x) => x.g === k).length}</i></button>)}</div>}
              <ul class="lx-sig">{c.signals.filter((x) => gen === 'tutti' || x.g === gen).map((x) => <li key={x.t}><time>{x.d}</time><span><small>{GEN[x.g]}</small>{x.t}<Ref n={x.n} /><button type="button" class="ax-text" aria-expanded={!!senso[x.t]} onClick={() => setSenso((o) => ({ ...o, [x.t]: !o[x.t] }))}>Che cosa significa per me?</button>{senso[x.t] && <p class="se">{SENSO[x.g]}</p>}</span></li>)}</ul></>; })() })}
            {Ch({ id: 'dogana', children: (() => {
              const ex = verso === 'exp', righe = ex ? c.exp.rows : c.imp.rows, mesi = ex ? c.spedizioni : c.imp.mesi, q0 = righe.find((x) => x[0] === paese), f = q0 ? q0[1] / righe.reduce((a, x) => a + x[1], 0) : 1, d = mesi.map((x) => ({ y: x.m, v: Math.round(x.v * f) })), a = tot(c.spedizioni), b = tot(c.imp.mesi), q = a / (a + b);
              return <><div class="lx-dog"><div class="lx-cia"><svg viewBox="0 0 120 120" role="img" aria-label={`Export ${a}, import ${b}`}><circle cx="60" cy="60" r="50" /><circle cx="60" cy="60" r="50" class="e" pathLength="100" stroke-dasharray={`${q * 100} 100`} /><text x="60" y="62">{a + b}</text><text x="60" y="78" class="p">spedizioni</text></svg><dl><div class="e"><dt>Export</dt><dd>{a}, {Math.round(q * 100)}%</dd></div><div><dt>Import</dt><dd>{b}, {100 - Math.round(q * 100)}%</dd></div></dl></div>
                <div class="gr"><div class="ax-seg" role="group" aria-label="Export o import"><button type="button" aria-pressed={ex} onClick={() => { setVerso('exp'); setPaese(null); }}>Export</button><button type="button" aria-pressed={!ex} onClick={() => { setVerso('imp'); setPaese(null); }}>Import</button></div>
                  <p class="big">{tot(d)} spedizioni in dodici mesi{q0 && <>, {paese}</>}<Ref n={c.dn} /></p>{chart(d, 'spedizioni')}</div></div>
                <h4 class="su">{ex ? 'Quota delle vendite per paese' : 'Da dove arriva la merce'}<Ref n={ex ? 3 : c.dn} /></h4><ul class="lx-exp">{righe.map(([k, v]) => <li key={k}><button type="button" aria-pressed={paese === k} onClick={() => setPaese(paese === k ? null : k)}>{k}</button><i style={{ '--v': v / Math.max(...righe.map((x) => x[1])) }} /><b>{v}%</b></li>)}</ul><p class="ld">Tocca un paese per vedere solo le sue spedizioni.</p></>; })() })}
            {Ch({ id: 'bilanci', children: <><div class="two"><div><h4>Fatturato, milioni di euro<Ref n={1} /></h4>{chart(c.revenue, 'milioni')}</div><div><h4>Dipendenti<Ref n={1} /></h4>{chart(c.staff, 'persone')}</div></div><div class="ax-tab su"><table><thead><tr><th>Anno</th><th>Fatturato</th><th>Variazione</th><th>Dipendenti</th></tr></thead><tbody>{c.revenue.map((x, i) => { const p = c.revenue[i - 1], v = p && Math.round((x.v / p.v - 1) * 100); return <tr key={x.y}><th scope="row">{x.y}</th><td>{it(x.v)} mln €</td><td>{p ? `${v > 0 ? '+' : ''}${v}%` : 'n.d.'}</td><td>{c.staff.find((k) => k.y === x.y)?.v || 'n.d.'}</td></tr>; }).reverse()}</tbody></table></div><p>{c.figures}</p></> })}
            {Ch({ id: 'cambiato', children: <ul class="lx-sig">{c.cambi.map((x) => <li key={x.t || x.k}><time>{x.d}</time><span>{x.da ? <>{x.k}: <s>{x.da}</s> <b>{x.a}</b></> : <><mark>Nuovo</mark> {x.t}</>}<Ref n={x.n} /></span></li>)}</ul> })}
            {Ch({ id: 'fonti', children: <><div class="lx-agt"><p role="status">{agg?.id === c.id ? `Rileggo la fonte ${agg.i} di ${agg.n}` : `${c.sources.length} fonti lette`}</p><button type="button" class="lx-btn" disabled={!!agg} onClick={aggiorna}><Icon n="rifai" s={18} /> Aggiorna tutte</button></div><ul class="lx-fon">{[...c.sources, ...(mie[c.id] || [])].map((x) => { const k = `${c.id}-${x.n}`; return <li key={k} class={esc[k] ? 'off' : ''}><span class="nf">{x.n}</span><div><b>{x.t}</b><small>{esc[k] ? 'Esclusa da questo dossier' : `${x.d}, ${x.when}`}</small></div><button type="button" class="lx-ic" aria-label={`Rileggi ${x.t}`} title="Rileggi" disabled={esc[k]} onClick={() => say('Fonte riletta: nessuna novità')}><Icon n="rifai" s={18} /></button><button type="button" class="lx-ic" aria-pressed={!!esc[k]} aria-label={`Escludi ${x.t}`} title={esc[k] ? 'Rimetti' : 'Escludi'} onClick={() => setEsc((o) => ({ ...o, [k]: !o[k] }))}><Icon n={esc[k] ? 'plus' : 'via'} s={18} /></button></li>; })}</ul>
              <form class="lx-agg" onSubmit={(e) => { e.preventDefault(); const t = link.trim(); if (!t) return; setMie((o) => { const l = o[c.id] || []; return { ...o, [c.id]: [...l, { n: c.sources.length + l.length + 1, t, d: 'Aggiunta da te', when: 'nella demo non viene letta' }] }; }); setLink(''); }}><label class="sr" for="lx-l">Aggiungi una fonte</label><input id="lx-l" class="lx-in" autocomplete="off" value={link} onInput={(e) => setLink(e.currentTarget.value)} placeholder="https://azienda.example/pagina" /><button class="lx-btn" disabled={!link.trim()}>Aggiungi fonte</button></form></> })}
          </div>
        </article>}

        {view.n === 'rep' && c && <div class="lx-pad rep"><div class="lx-hd"><button type="button" class="lx-ic" aria-label="Torna al dossier" onClick={up}><Icon n="back" /></button><h2><span>{c.name} / </span>Report</h2><button type="button" class="lx-btn dark" disabled={busy || !CHAPTERS.some(([id]) => vedi(id))} onClick={pdf}><Icon n="giu" s={18} /> {busy ? 'Preparo il PDF' : 'Scarica PDF'}</button></div>
          <Pannello secs={CHAPTERS} sez={sez} setSez={setSez} asp={asp} setAsp={setAsp} vers={vers} setVers={setVers} say={say} />
          <div class="rp-d"><Copertina asp={asp} marca="Lynx" titolo={c.name} sotto={`${cap(c.sector)}, ${c.city}`} />
          <article class={asp.serif ? 'lx-paper' : 'lx-paper lin'} style={{ '--b': asp.col }}><p class="ax-testa"><b>SIFT TECHNOLOGY</b><span>LYNX | {c.name}</span></p><h2>{c.name}</h2><p class="sub">{cap(c.sector)}, {c.city}</p><dl>{c.kpi.map((k) => <div key={k.l}><dt>{k.l}</dt><dd>{k.v}</dd><small>{k.note}</small></div>)}</dl>
            {CHAPTERS.filter(([id]) => vedi(id)).map(([id, t]) => <section key={id}><h3>{t}</h3>{{
              sintesi: <p>{c.brief} [2]</p>, prodotti: <ul>{c.products.map(([k, v]) => <li key={k}>{k}: {v}</li>)}</ul>, mercati: <p>{c.where.map((x) => x.join(': ')).join('. ')}. {c.sell.when}</p>, relazioni: <ul>{c.relations.map(([k, v]) => <li key={v}>{k}: {v}</li>)}</ul>, segnali: <ul>{c.signals.map((x) => <li key={x.t}>{x.d}: {x.t} [{x.n}]</li>)}</ul>,
              dogana: <p>In dodici mesi {tot(c.spedizioni)} spedizioni in export e {tot(c.imp.mesi)} in import [{c.dn}]</p>, bilanci: <p>{c.figures} [1]</p>, cambiato: <ul>{c.cambi.map((x) => <li key={x.t || x.k}>{x.d}: {x.da ? `${x.k}: da ${x.da} a ${x.a}` : x.t} [{x.n}]</li>)}</ul>, fonti: <ul>{c.sources.filter((x) => !esc[`${c.id}-${x.n}`]).map((x) => <li key={x.n}>[{x.n}] {x.t}. {x.d}, {x.when}</li>)}</ul>,
            }[id]}{note[`${c.id}-${id}`] && <p class="lx-nota">{note[`${c.id}-${id}`]}</p>}</section>)}</article></div></div>}
      </div>
      {S && <aside class="lx-src" role="dialog" aria-label={`Fonte ${S.n}`} onKeyDown={(e) => e.key === 'Escape' && closeSrc()}><div><b>Fonte {S.n}: {S.t}</b><button type="button" class="lx-ic" aria-label="Chiudi la fonte" onClick={closeSrc}><Icon n="x" /></button></div><p>{S.d}</p><p class="d">{S.when}</p></aside>}
      {coda && <Coda chiudi={() => setCoda(false)} svuota={() => setFatte([])} ora={adding ? { t: 'Reno Silos', d: 'Scrivo il dossier', p: adding / 5 } : agg ? { t: agg.t, d: `Rileggo la fonte ${agg.i} di ${agg.n}`, p: agg.i / (agg.n + 1) } : null} fatte={fatte.map((f) => ({ ...f, apri: () => (f.co ? open(f.co) : openList(f.li)) }))} />}
      <div class={toast ? 'ax-toast on' : 'ax-toast'} role="status">{toast}</div>
    </div>
  );
}
