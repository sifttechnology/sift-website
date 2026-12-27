import { Suspense, lazy } from 'preact/compat';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { bring, flow, frameTop, getY, setY, toTop } from './flow.js';
import { SCENARIOS, ORDER, PARTS, score, matchScenario, prove } from './argus-data.js';
import { scarica } from './pdf.js';
import { ASP, Copertina, Pannello, oggi } from './Report.jsx';
import { Coda } from './Coda.jsx';

const EuroMap = lazy(() => import('./EuroMap.jsx')), Vicine = lazy(() => import('./Vicine.jsx')), Raggio = lazy(() => import('./Raggio.jsx'));
const grade = (s) => (s >= 85 ? 'Eccellente' : s >= 75 ? 'Buona' : s >= 65 ? 'Discreta' : 'Parziale');
const BASE = PARTS.map((p) => p[1]);
// L'ambito di ogni colonna di peso: con il lucchetto diventa obbligatorio
const AMB = ['settore', 'dove', 'dim', 'prova', 'segnali'];
const MODI = [['esplora', 'Esplora', 'Lista larga, per farti un’idea', BASE, 0, []], ['mirata', 'Mirata', 'Solo chi rispetta settore e zona, affinità da 75', BASE, 75, [0, 1]], ['segnali', 'Segnali', 'Prima chi ha novità recenti', [60, 60, 50, 50, 100], 0, []]];
const FILTRI = [['tutte', 'Tutte'], ['pref', 'Preferite'], ['si', 'Adatte'], ['conf', 'Da confermare'], ['nc', 'Non controllate'], ['alt', 'Alternative'], ['scar', 'Scartate']];
// Un criterio aggiunto a mano si cerca nella scheda dell'azienda: se non c'è una frase che lo prova, resta da controllare
const parole = (t) => t.toLowerCase().match(/[a-zà-ú0-9]{4,}/g) || [];
const frase = (c, t) => { const w = parole(t).map((x) => x.slice(0, 6)); return w.length ? [c.prod, c.model, ...c.profile.split('. '), c.sector].find((x) => w.every((k) => x.toLowerCase().includes(k))) : null; };
// Adatta: tutti i criteri provati. Da confermare: ne manca uno. Non controllata: manca la prova di un criterio aggiunto. Alternativa: vicina, ma diversa da quello che hai chiesto.
const stato = (c, off, extra) => (c.ko && !off[c.ko] ? (c.alt ? 'alt' : 'conf') : extra.some((x) => !frase(c, x)) ? 'nc' : 'si');
const SEZ = [['breve', 'In breve'], ['cerca', 'Che cosa è stato cercato'], ['conf', 'Le aziende a confronto'], ['una', 'Una pagina per azienda']];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const IC = { clienti: 'gente', fornitori: 'scatola', concorrenti: 'mira', distributori: 'camion' };
const TINTE = [['#4a8fcf', '#d9effd'], ['#ad7f24', '#f9ecd3'], ['#7a9a45', '#edf2e2'], ['#8d7bc9', '#eeeaf8'], ['#1d9a97', '#dff2f1']];
const NOMI = { si: 'Adatta', conf: 'Da confermare', nc: 'Non controllata', alt: 'Alternativa' };
function Status({ st }) { return <span class={`ax-tag ${{ si: 'ok', conf: 'warn', nc: 'nc', alt: 'alt' }[st]}`}>{NOMI[st]}</span>; }
function Vote({ c, votes, vote, big, sim, simile }) {
  const v = votes[c.id];
  return (
    <span class={big ? 'ax-votes big' : 'ax-votes'}>
      {simile && <button type="button" class="sim" aria-pressed={sim} aria-label={`Trova aziende simili a ${c.name}`} title="Simili" onClick={simile}><Icon n="simili" /><span class="lb">Simili</span></button>}
      <button type="button" class="yes" aria-pressed={v === 1} aria-label={`Metti ${c.name} tra le preferite`} title="Preferita" onClick={() => vote(c.id, 1)}><Icon n="star" /><span class="lb">Preferita</span></button>
      <button type="button" class="no" aria-pressed={v === -1} aria-label={`Scarta ${c.name}`} title="Scarta" onClick={() => vote(c.id, -1)}><Icon n="x" /><span class="lb">{v === -1 ? 'Scartata' : 'Scarta'}</span></button>
    </span>
  );
}

export default function ArgusApp({ start, onTask = () => {}, onDeep = () => {}, back }) {
  const [view, setView] = useState({ n: 'home' });
  const [key, setKey] = useState(null);
  const [text, setText] = useState('');
  const [step, setStep] = useState(0);
  const [more, setMore] = useState(false);
  const [all, setAll] = useState(false);
  const [votes, setVotes] = useState({});
  const [weights, setWeights] = useState(BASE);
  const [off, setOff] = useState({});
  const [mappa, setMappa] = useState(false);
  const [sez, setSez] = useState({});
  const [busy, setBusy] = useState(false);
  const [min, setMin] = useState(0);
  const [params, setParams] = useState(false);
  const [notes, setNotes] = useState([]);
  const [cmd, setCmd] = useState('');
  const [near, setNear] = useState(false);
  const [asked, setAsked] = useState('');
  const [past, setPast] = useState([]);
  const [toast, setToast] = useState('');
  const [extra, setExtra] = useState([]), [nuovo, setNuovo] = useState(''), [blocco, setBlocco] = useState([]);
  const [fil, setFil] = useState('tutte'), [sim, setSim] = useState(null);
  const [raggio, setRaggio] = useState(null), [file, setFile] = useState([]), [conFile, setConFile] = useState([]);
  const [nome, setNome] = useState(''), [cambia, setCambia] = useState(false), [mod, setMod] = useState([]);
  const [asp, setAsp] = useState(ASP), [vers, setVers] = useState([]);
  const [coda, setCoda] = useState(false), [fatte, setFatte] = useState([]);
  const places = useRef(null), spots = useRef({}), found = useRef(), lista = useRef();
  const body = useRef(), end = useRef(), timers = useRef([]), field = useRef();
  const sc = key && SCENARIOS[key];
  const steps = sc ? ['Leggo la richiesta e fisso i criteri', `Cerco in registri, siti e notizie`, `Leggo ${sc.read} aziende`, 'Controllo identità e fonti', 'Calcolo l’affinità'] : [];

  const pool = useMemo(() => (sc ? sc.companies.slice(0, more ? 7 : 6) : []), [sc, more]);
  const titolo = nome || sc?.title, lontano = (c) => { const x = pool.find((k) => k.id === sim); return x ? c.parts.reduce((a, v, i) => a + Math.abs(v - x.parts[i]), 0) : 0; };
  const ranked = useMemo(() => pool.map((c) => ({ ...c, s: score(c.parts, weights), st: stato(c, off, extra) })).sort((a, b) => (sim ? lontano(a) - lontano(b) : 0) || (votes[b.id] || 0) - (votes[a.id] || 0) || b.s - a.s), [pool, weights, votes, off, extra, sim]);
  // Con il lucchetto chi non prova quell'ambito esce dalla lista
  const dentro = ranked.filter((c) => !(raggio?.ids && !raggio.ids.includes(c.id)) && !blocco.some((i) => (c.ko === AMB[i] && !off[c.ko]) || (i === 3 && c.st === 'nc'))), fuori = ranked.length - dentro.length;
  const nel = (c, k) => (k === 'tutte' ? true : k === 'pref' ? votes[c.id] === 1 : k === 'scar' ? votes[c.id] === -1 : c.st === k);
  const live = dentro.filter((c) => c.s >= min && nel(c, fil));
  const adatte = dentro.filter((c) => c.st === 'si').length, mosso = weights.some((w, i) => w !== BASE[i]);
  // Quali criteri, tolti, farebbero diventare adatte altre aziende
  const stringe = sc ? sc.params.filter((p) => p[3] && !off[p[3]]).map((p) => ({ id: p[3], k: p[0], v: p[1], n: pool.filter((c) => c.ko === p[3]).length })).filter((x) => x.n) : [];
  const pesa = (i, n) => setWeights((o) => (n || o.some((x, k) => k !== i && x) ? o.map((x, k) => (k === i ? n : x)) : o));
  const togli = (id) => setOff((o) => ({ ...o, [id]: !o[id] }));

  const blocca = (i) => setBlocco((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]));
  const modo = ([, n, , w, m, b]) => { setWeights(w); setMin(m); setBlocco(b); say(`Ricerca impostata: ${n}`); };
  const aggiungi = (t) => { t = t.trim(); if (!parole(t).length || extra.includes(t)) return null; setExtra((o) => [...o, t]); setNuovo(''); setFil('tutte'); const n = pool.filter((c) => frase(c, t)).length; say(n === 1 ? 'Criterio provato da un’azienda' : `Criterio provato da ${n} aziende`); return n; };
  // keep: torna al punto in cui si era; quiet: arrivo da un link, il tasto indietro deve uscire dalla pagina
  const go = (v, { keep, quiet } = {}) => { spots.current[view.n] = getY(body.current); setView(v); if (v.n !== 'home' && !quiet) onDeep(); requestAnimationFrame(() => { const y = spots.current[v.n]; keep && y != null ? setY(body.current, y) : toTop(body.current); body.current?.focus({ preventScroll: true }); }); };
  const toRun = () => go({ n: 'run' }, { keep: true });
  if (back) back.current = () => { if (view.n === 'home') return 'fuori'; if (view.n === 'company' || (view.n === 'report' && sc && step >= 5)) { toRun(); return 'dentro'; } go({ n: 'home' }); return 'inizio'; };
  const say = (t) => { setToast(t); clearTimeout(timers.toast); timers.toast = setTimeout(() => setToast(''), 2600); };

  function run(k, q, exact, quiet, tpl) {
    timers.current.forEach(clearTimeout); timers.current = [];
    setConFile([]); setKey(k); setAsked(q); setNear(!exact); setStep(0); setMore(false); setAll(false); setVotes({}); setWeights(BASE); setOff({}); setMappa(false); setMin(0); setParams(false); setNotes([]); setExtra([]); setNuovo(''); setBlocco([]); setFil('tutte'); setSim(null); setNome(''); setCambia(false); setRaggio(null); setVers([]);
    if (tpl) { setWeights(tpl.weights); setOff(tpl.off); setExtra(tpl.extra); setBlocco(tpl.blocco); setMin(tpl.min); setRaggio(tpl.raggio); }
    setPast((p) => [{ k, q }, ...p.filter((x) => x.q !== q)].slice(0, 6));
    go({ n: 'run' }, { quiet }); onTask('cerca'); gira(k, q);
  }
  const fatto = (o) => setFatte((l) => [{ id: Date.now() + Math.random(), ...o }, ...l].slice(0, 8));
  function gira(k, q) {
    const pace = reduce() ? 60 : 720;
    for (let i = 1; i <= 5; i++) timers.current.push(setTimeout(() => { setStep(i); if (i === 5) fatto({ t: SCENARIOS[k].title, d: 'Ricerca completata', k, q }); }, pace * i));
  }
  // Rifà la ricerca tenendo criteri, pesi e voti
  const rifai = () => { timers.current.forEach(clearTimeout); timers.current = []; setStep(0); setFil('tutte'); setSim(null); setMappa(false); toTop(body.current); gira(key, asked); };
  const riapri = (p) => { if (p.k === key && p.q === asked) toRun(); else run(p.k, p.q, matchScenario(p.q).exact); };
  const rinomina = (e) => { e.preventDefault(); const t = new FormData(e.currentTarget).get('n').trim(); setCambia(false); if (!t) return; setNome(t); setPast((o) => o.map((p) => (p.q === asked ? { ...p, nome: t } : p))); };
  const salvaMod = () => { setMod((o) => [{ id: Date.now(), t: titolo, k: key, q: asked, weights, off, extra, blocco, min, raggio }, ...o].slice(0, 4)); say('Template salvato: lo trovi in Nuova ricerca'); };
  // Gli allegati restano nel browser: di testo e CSV si leggono le parole, degli altri si mostra solo il nome
  const allega = async (e) => {
    const l = [...e.currentTarget.files]; e.currentTarget.value = ''; const buoni = l.filter((f) => f.size < 5e6).slice(0, 3 - file.length); if (buoni.length < l.length) say('Al massimo tre file, fino a 5 MB l’uno');
    const letti = await Promise.all(buoni.map(async (f) => ({ id: `${f.name}-${f.size}`, n: f.name, kb: Math.max(1, Math.round(f.size / 1024)), t: /\.(txt|csv|md)$/i.test(f.name) ? (await f.text()).slice(0, 20000) : '' })));
    setFile((o) => [...o, ...letti.filter((x) => !o.some((y) => y.id === x.id))]);
  };
  const submit = (e) => { e?.preventDefault(); const q = text.trim() || (file.length ? `Aziende come quelle descritte in ${file[0].n}` : ''); if (!q) return; const m = matchScenario([text, ...file.map((f) => f.t)].join(' ').trim()); run(m.key, q, m.exact); setConFile(file); setFile([]); };
  useEffect(() => { if (start && SCENARIOS[start]) { let q = null; try { q = sessionStorage.getItem('sift-q'); sessionStorage.removeItem('sift-q'); } catch {} q = q || SCENARIOS[start].query; setText(q); run(start, q, matchScenario(q).exact, true); } }, [start]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  // Quando la lista è pronta la si porta in vista, se intanto non si è già scorso altrove
  useEffect(() => { if (step === 5 && view.n === 'run' && (flow() ? Math.abs(scrollY - frameTop()) < 220 : body.current.scrollTop < 60)) bring(found.current, body.current); }, [step]);
  useEffect(() => { if (view.n === 'run' && notes.length) bring(end.current?.previousElementSibling, body.current, flow() ? 'center' : 'end'); }, [notes]);
  // Quando la lista cambia ordine ogni riga scivola dal posto di prima a quello nuovo
  useLayoutEffect(() => { const rows = [...(lista.current?.children || [])], old = places.current; places.current = rows.length ? new Map(rows.map((li) => [li.dataset.id, li.offsetTop])) : null; if (!old || reduce()) return; rows.forEach((li) => { const d = old.get(li.dataset.id) - li.offsetTop; if (d) li.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.16, 1, .3, 1)' }); }); }, [ranked, all, min, view.n, step]);

  const vote = (id, v) => { setVotes((o) => ({ ...o, [id]: o[id] === v ? 0 : v })); onTask('giudica'); };
  const open = (c) => { go({ n: 'company', id: c.id }); onTask('scheda'); };
  const report = () => { go({ n: 'report' }); if (sc && step >= 5) onTask('report'); };
  const reply = (q, a, link) => setNotes((n) => [...n, { q, a, link }]);
  const toList = () => bring(lista.current, body.current);

  function command(e) {
    e?.preventDefault(); const q = cmd.trim(); if (!q) return; setCmd(''); exec(q);
  }
  function exec(q) {
    const t = q.toLowerCase(); const hit = ranked.find((c) => t.includes(c.name.toLowerCase().split(' ')[0])); const n = t.match(/\b([1-9]\d)\b/);
    const agg = q.match(/^aggiungi:?\s+(.+)/i);
    if (agg) { const k = aggiungi(agg[1]); return reply(q, k == null ? 'Questo criterio c’è già, o è troppo corto per cercarlo.' : `Ho aggiunto il criterio “${agg[1]}”. Lo provano ${k} aziende su ${pool.length}: le altre restano da controllare.`, true); }
    if (/report/.test(t)) return report();
    if (/(scarta|togli)/.test(t) && hit) { setVotes((o) => ({ ...o, [hit.id]: -1 })); return reply(q, `Ho scartato ${hit.name}. Ora è in fondo alla lista.`, true); }
    if (/apri/.test(t)) return open(hit || live[0]);
    if (n) { const m = +n[1], k = dentro.filter((c) => c.s >= m).length; setMin(m); setFil('tutte'); setAll(true); return reply(q, `Mostro solo le aziende con affinità da ${m} in su: ${k === 1 ? 'ne resta una' : `ne restano ${k}`}.`, true); }
    if (/tutt/.test(t)) { setMin(0); setFil('tutte'); setAll(true); return reply(q, 'Ho tolto il filtro: vedi di nuovo tutta la lista.', true); }
    reply(q, 'In questa demo so filtrare per affinità, aprire o scartare un’azienda e preparare il report. Prova con “Solo da 80 in su” o “Aggiungi: vassoi”.');
  }

  const cur = view.n === 'company' && ranked.find((c) => c.id === view.id); const at = cur ? ranked.indexOf(cur) : -1;
  const copyCrm = async (c) => { const t = `${c.name}\nSede: ${c.city}, ${c.region}\nSettore: ${c.sector}\nAffinità: ${c.s}/100\nPerché: ${c.why}\nCome proporsi: ${c.angle}`; try { await navigator.clipboard.writeText(t); say('Scheda copiata negli appunti'); } catch { say('Il browser non permette di copiare'); } };
  const tenute = dentro.filter((c) => votes[c.id] !== -1), prima = [...tenute].sort((a, b) => b.s - a.s)[0], vedi = (id) => sez[id] !== false;
  const simili = cur ? sc.companies.filter((c) => c.id !== cur.id && pool.includes(c)).map((c) => ({ c, d: c.parts.reduce((a, v, i) => a + Math.abs(v - cur.parts[i]), 0) })).sort((a, b) => a.d - b.d).slice(0, 2).map((x) => x.c) : [];
  // Le prove di un'azienda: i criteri della ricerca più quelli aggiunti a mano
  const prov = (c) => [...prove(sc, c).filter((x) => !off[x.id]), ...extra.map((t) => { const f = frase(c, t); return f ? { id: t, k: 'Aggiunto da te', v: t, ok: true, t: `${f.replace(/\.$/, '')}.`, src: `Sito aziendale, ${c.site}`, when: 'lettura del 12 dic 2026' } : { id: t, k: 'Aggiunto da te', v: t, nc: true, t: 'non c’è una frase che lo prova. Resta da controllare.' }; })];
  const provati = (c) => { const p = prov(c); return [p.filter((x) => x.ok).length, p.length]; };
  async function pdf() {
    if (busy || !tenute.length) return; setBusy(true);
    const b = [], intro = `Sono state lette ${sc.read} aziende. In lista ne restano ${tenute.length}: ${tenute.filter((c) => c.st === 'si').length} con tutti i criteri provati, le altre con il punto da confermare.`;
    if (vedi('breve')) b.push({ h: 'In breve' }, { p: intro, big: true }, { p: `La più vicina alla richiesta è ${prima.name}, ${prima.city}. ${prima.why}` });
    if (vedi('cerca')) b.push({ h: 'Che cosa è stato cercato' }, { p: `“${asked}”` }, { kv: sc.params.filter((p) => !off[p[3]]).map((p) => [p[0], p[1]]).concat(raggio ? [['Raggio', `${raggio.km} km da ${raggio.citta}`]] : [], extra.map((t) => ['Aggiunto da te', t])) }, { h3: 'Quanto pesa ogni ambito' }, { kv: PARTS.map(([l], i) => [l, `${weights[i]} su 100`]) });
    if (vedi('conf')) b.push({ pag: true, h: 'Le aziende a confronto' }, { tab: { capo: ['Azienda', 'Sede', 'Fatturato', 'Stato', 'Affinità'], col: [0.27, 0.22, 0.22, 0.17, 0.12], dati: tenute.map((c) => [c.name, `${c.city}, ${c.land}`, c.rev, NOMI[c.st], String(c.s)]) } });
    if (vedi('una')) for (const c of tenute) b.push({ pag: true, h: c.name }, { p: c.profile, big: true }, { kv: [['Affinità con la ricerca', `${c.s} su 100`], ['Stato', NOMI[c.st]], ['Sede', `${c.city}, ${c.region}`], ['Fatturato', c.rev], ['Dipendenti', c.emp], ['Prodotti', c.prod]] }, { h3: 'Come proporsi' }, { p: c.angle }, { h3: 'Le prove, criterio per criterio' }, { li: prov(c).map((x) => (x.ok ? `${x.k}: ${x.v}. “${x.t}” (${x.src}, ${x.when})` : `${x.k}: ${x.v}. ${x.nc ? 'Non controllato' : 'Da confermare'}: ${x.t}`)) }, ...(c.signals.length ? [{ h3: 'Segnali' }, { li: c.signals.map((x) => `${x.d}: ${x.t} (${x.src})`) }] : []));
    try { await scarica({ file: 'SIFT-Argus-report-di-esempio.pdf', marca: 'Argus', tema: { punto: '#0a5d46', barra: '#a9c5bc' }, titolo, sotto: asked, asp: { ...asp, oggi: oggi(), perTesto: `Per ${asp.per}` }, meta: [`${tenute.length} aziende in lista`, 'Report di esempio, dalla demo'], blocchi: b, nota: 'Esempio dalla demo di SIFT: aziende, numeri e fonti sono inventati.', pagina: (i, n) => `Pagina ${i} di ${n}` }); say('PDF scaricato'); fatto({ t: titolo, d: 'Report in PDF pronto', rep: true, k: key, q: asked }); } catch { say('Il PDF non è partito. Riprova.'); }
    setBusy(false);
  }

  return (
    <div class="ax">
      <nav class="ax-side" aria-label="Argus">
        <img src={`${import.meta.env.BASE_URL}argus-logo.webp`} width="28" height="28" alt="" /><strong class="ax-marca">ARGUS <i>by sift</i></strong>
        <div>
          <button type="button" class="new" aria-label="Nuova ricerca" title="Nuova ricerca" aria-current={view.n === 'home' ? 'page' : undefined} onClick={() => { setText(''); go({ n: 'home' }); }}><Icon n="plus" s={18} /><span class="lb">Nuova<span class="gr"> ricerca</span></span></button>
          <button type="button" aria-label="Le tue ricerche" title="Le tue ricerche" aria-current={view.n === 'past' ? 'page' : undefined} onClick={() => go({ n: 'past' })}><Icon n="search" /><span class="lb">Ricerche</span></button>
          <button type="button" aria-label="Report" title="Report" aria-current={view.n === 'report' ? 'page' : undefined} onClick={report}><Icon n="doc" /><span class="lb">Report</span></button>
          <button type="button" class="bcoda" aria-label="Coda" title="Coda" aria-expanded={coda} onClick={() => setCoda(!coda)}><Icon n="coda" /><span class="lb">Coda</span>{sc && step < 5 ? <em class="gira" /> : fatte.length > 0 && <em>{fatte.length}</em>}</button>
        </div>
      </nav>
      <div class="ax-main" ref={body} tabIndex={-1} data-scorre>
        {view.n === 'home' && (
          <div class="ax-home">
            <h2>Che cosa <mark>cerchi?</mark></h2>
            <p>Descrivi con parole tue l’azienda ideale: la trasformo in una ricerca.</p>
            <form class="ax-box" onSubmit={submit}>
              <label class="sr" for="ax-q">Descrivi l’azienda che cerchi</label>
              <textarea id="ax-q" ref={field} rows={3} value={text} onInput={(e) => setText(e.currentTarget.value)} enterkeyhint="search" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.currentTarget.blur(); submit(e); } }} placeholder="Per esempio: produttori di imballaggi compostabili nel Nord Italia, con fatturato tra 2 e 10 milioni…" />
              {file.length > 0 && <ul class="ax-all">{file.map((f) => <li key={f.id}><Icon n="doc" s={17} /><span>{f.n} <small>{f.kb} KB</small></span><button type="button" class="ax-ic" aria-label={`Togli ${f.n}`} onClick={() => setFile((o) => o.filter((x) => x.id !== f.id))}><Icon n="x" s={16} /></button></li>)}</ul>}
              <div class="ax-row end"><label class="ax-graf" title="Allega un file"><input type="file" multiple accept=".txt,.csv,.md,.pdf,.docx,.xlsx" onChange={allega} /><Icon n="graf" /><span class="sr">Allega un file</span></label><span class="ax-demo">Questa demo usa quattro ricerche già pronte: ti mostriamo la più vicina alla tua.{file.length > 0 && ' I file restano nel tuo browser: qui leggo solo testo e CSV.'}</span><button class="ax-btn" disabled={!text.trim() && !file.length}>Invia <Icon n="send" s={18} /></button></div>
            </form>
            <div class="ax-starts" role="group" aria-label="Oppure parti da qui">
              {ORDER.map((k) => <button type="button" key={k} title={SCENARIOS[k].hint} onClick={() => { setText(SCENARIOS[k].query); if (flow()) run(k, SCENARIOS[k].query, true); else field.current?.focus({ preventScroll: true }); }}><Icon n={IC[k]} s={18} /><b>{SCENARIOS[k].label}</b></button>)}
            </div>
            {mod.length > 0 && <div class="ax-mod"><h3>I tuoi template</h3>{mod.map((m) => <button type="button" key={m.id} onClick={() => run(m.k, m.q, matchScenario(m.q).exact, false, m)}><Icon n="sliders" s={18} /><b>{m.t}</b></button>)}</div>}
          </div>
        )}

        {view.n === 'run' && sc && (
          <div class="ax-run">
            <header class="ax-top"><button type="button" class="ax-ic" aria-label="Torna all’inizio" onClick={() => go({ n: 'home' })}><Icon n="back" /></button>{cambia ? <form class="ax-nome" onSubmit={rinomina}><label class="sr" for="ax-n">Nome della ricerca</label><input id="ax-n" name="n" autofocus maxLength={70} defaultValue={titolo} onKeyDown={(e) => e.key === 'Escape' && setCambia(false)} /><button class="ax-ic" aria-label="Salva il nome"><Icon n="check" /></button></form> : <><h2>{titolo}</h2><button type="button" class="ax-ic pen" aria-label="Cambia nome alla ricerca" title="Cambia nome" onClick={() => setCambia(true)}><Icon n="pen" s={17} /></button></>}{step >= 5 && !cambia && <button type="button" class="ax-btn line" onClick={report}><Icon n="doc" s={18} /> Report</button>}</header>
            <div class="ax-chat">
              <div class="ax-me">{asked}{conFile.length > 0 && <ul class="ax-all">{conFile.map((f) => <li key={f.id}><Icon n="doc" s={17} /><span>{f.n} <small>{f.t ? 'letto' : 'non letto nella demo'}</small></span></li>)}</ul>}</div>
              <div class="ax-say ax-card"><p class="ax-capo"><i class="pt0" />Profilo pronto</p>
                {near && <p class="ax-note">Questa demo usa ricerche già pronte: ti mostro la più vicina alla tua.</p>}
                <blockquote>Ho capito così: {sc.got}</blockquote>
                <button type="button" class="ax-text" aria-expanded={params} onClick={() => setParams(!params)}><Icon n="sliders" s={18} /> {params ? 'Chiudi i criteri' : 'Correggi criteri e pesi'}</button>
                {params && <div class="ax-edit">
                  <dl class="ax-params">{sc.params.map(([k, v, o, id]) => <div key={k} class={off[id] ? 'off' : ''}><dt>{k}</dt><dd>{v}</dd><span>{off[id] ? 'tolto da te' : o === 'tu' ? 'detto da te' : 'dedotto da Argus'}</span>{id && id !== 'settore' ? <button type="button" class="ax-text" aria-label={`${off[id] ? 'Rimetti' : 'Togli'}: ${k}, ${v}`} onClick={() => togli(id)}>{off[id] ? 'Rimetti' : 'Togli'}</button> : <i />}</div>)}</dl>
                  {extra.length > 0 && <ul class="ax-ext">{extra.map((t) => <li key={t}><b>{t}</b><span>aggiunto da te</span><button type="button" class="ax-text" aria-label={`Togli: ${t}`} onClick={() => setExtra((o) => o.filter((x) => x !== t))}>Togli</button></li>)}</ul>}
                  <form class="ax-agg" onSubmit={(e) => { e.preventDefault(); if (aggiungi(nuovo) == null) say('Scrivi almeno una parola, diversa da quelle già inserite'); }}><label for="ax-x">Aggiungi un criterio</label><div><input id="ax-x" autocomplete="off" maxLength={60} value={nuovo} onInput={(e) => setNuovo(e.currentTarget.value)} placeholder="Per esempio: conto terzi" /><button class="ax-btn line" disabled={!nuovo.trim()}><Icon n="plus" s={18} /> Aggiungi</button></div></form>
                  <div class="ax-zona"><h3>Dove cercare</h3><div class="ax-seg" role="group" aria-label="Zona"><button type="button" aria-pressed={!raggio} onClick={() => setRaggio(null)}>Area</button><button type="button" aria-pressed={!!raggio} onClick={() => !raggio && setRaggio({ citta: pool[0].city, km: 150 })}>Raggio</button></div>
                    {raggio ? <Suspense fallback={<p class="ax-wait" role="status">Apro la mappa</p>}><Raggio tutte={sc.companies} items={pool} v={raggio} set={setRaggio} open={(id) => open(pool.find((c) => c.id === id))} /></Suspense> : <p>{sc.params.find((p) => p[3] === 'dove')?.[1]}</p>}</div>
                  <div class="ax-modi" role="group" aria-label="Tipo di ricerca">{MODI.map((m) => <button type="button" key={m[0]} title={m[2]} onClick={() => modo(m)}>{m[1]}</button>)}</div>
                  <label class="ax-sel"><span>Selettività <b>{min >= 75 ? 'Stretta' : min >= 50 ? 'Media' : 'Larga'}</b></span><input type="range" min="0" max="90" step="5" value={min} style={{ '--v': min / 90 }} aria-valuetext={`Affinità da ${min}`} onInput={(e) => setMin(+e.currentTarget.value)} /><small>{min ? `Tiene le aziende con affinità da ${min}: ${live.length} su ${ranked.length}` : 'Tiene tutte le aziende, anche le più lontane'}</small></label>
                  <h3>Quanto pesa ogni ambito</h3>
                  <div class="ax-pesi">{PARTS.map(([l], i) => <div class="pe" key={l} style={{ '--v': weights[i] / 100, '--t': TINTE[i][0], '--f': TINTE[i][1] }}><button type="button" class="luc" aria-pressed={blocco.includes(i)} aria-label={`Obbligatorio: ${l}`} title="Obbligatorio" onClick={() => blocca(i)}><Icon n={blocco.includes(i) ? 'chiuso' : 'aperto'} s={17} /></button><label><span class="cor"><input type="range" min="0" max="100" step="5" value={weights[i]} aria-label={l} onInput={(e) => pesa(i, +e.currentTarget.value)} /></span><span>{l}</span><b>{weights[i]}</b></label></div>)}</div>
                  <p class="ax-luc">Con il lucchetto l’ambito è obbligatorio: chi non lo prova esce dalla lista.{fuori > 0 && <b> {fuori === 1 ? 'Un’azienda esclusa.' : `${fuori} aziende escluse.`}</b>}</p>
                  <div class="ax-mix" aria-hidden="true">{weights.map((w, i) => <i key={i} style={{ flexGrow: w, background: TINTE[i][0] }} />)}</div>
                  {mosso && <button type="button" class="ax-text" onClick={() => setWeights(BASE)}>Rimetti i pesi di partenza</button>}
                  <div class="ax-row"><button type="button" class="ax-btn" disabled={step < 5} onClick={rifai}><Icon n="rifai" s={18} /> Rifai ricerca</button><button type="button" class="ax-btn line" onClick={salvaMod}>Salva come template</button></div>
                </div>}
              </div>
              {step < 5 ? (
                <ol class="ax-steps" aria-live="polite">{steps.slice(0, step + 1).map((t, i) => <li key={t} class={i < step ? 'done' : 'now'}>{i < step ? <Icon n="check" s={16} /> : <i />}{t}</li>)}</ol>
              ) : (
                <div class="ax-say res ax-card" ref={found}><p class="ax-capo"><i class="pt0" />Risultati<span class="sp" /><span>{dentro.length} aziende</span></p>
                  <dl class="ax-stati">{[['Adatte', adatte], ['Da confermare', dentro.filter((c) => c.st === 'conf').length], ['Non controllate', dentro.filter((c) => c.st === 'nc').length], ['Alternative', dentro.filter((c) => c.st === 'alt').length]].map(([k, n]) => <div key={k}><dt>{k}</dt><dd>{n}</dd></div>)}</dl>
                  <p>Ho trovato {dentro.length} aziende: {adatte === 1 ? 'una è adatta' : `${adatte} sono adatte`} alla richiesta. Per le altre ti scrivo che cosa resta da confermare.</p>
                  <div class="ax-seg" role="group" aria-label="Come vedere le aziende"><button type="button" aria-pressed={!mappa} onClick={() => setMappa(false)}>Elenco</button><button type="button" aria-pressed={mappa} onClick={() => setMappa(true)}>Mappa</button></div>
                  {!mappa && <div class="ax-fil" role="group" aria-label="Filtra la lista">{FILTRI.map(([k, t]) => { const n = dentro.filter((c) => c.s >= min && nel(c, k)).length; return <button type="button" key={k} aria-pressed={fil === k} disabled={!n && fil !== k} onClick={() => { setFil(k); setAll(true); }}>{t} <i>{n}</i></button>; })}</div>}
                  {sim && !mappa && <p class="ax-note">In ordine di somiglianza a {pool.find((c) => c.id === sim)?.name}. <button type="button" class="ax-text" onClick={() => setSim(null)}>Torna all’affinità</button></p>}
                  {mappa && <Suspense fallback={<p class="ax-wait" role="status">Apro la mappa</p>}><EuroMap key={dentro.length} items={dentro} open={(id) => open(pool.find((c) => c.id === id))} /></Suspense>}
                  <ul class="ax-list" ref={lista} hidden={mappa}>
                    {(all ? live : live.slice(0, 5)).map((c, i) => (
                      <li key={c.id} data-id={c.id} data-v={votes[c.id] || 0}>
                        <button type="button" class="ax-open" onClick={() => open(c)} aria-label={`Apri la scheda di ${c.name}`}>
                          <span class="pos">{String(i + 1).padStart(2, '0')}</span>
                          <span class="who"><span><b>{c.name}</b> <i>{c.city}, {c.land}</i></span><span class="why"><Status st={c.st} /><em>«{prove(sc, c)[0].ok ? prove(sc, c)[0].t.replace(/\.$/, '') : c.why}»</em></span></span>
                          <span class="pt" title={`Affinità ${c.s} su 100`}><b>{c.s}</b><s style={{ '--s': c.s / 100 }} /></span>
                        </button>
                        <Vote c={c} votes={votes} vote={vote} sim={sim === c.id} simile={() => { setSim(sim === c.id ? null : c.id); setAll(true); }} />
                      </li>
                    ))}
                    {!live.length && <li class="none">Nessuna azienda con questi filtri. <button type="button" class="ax-text" onClick={() => { setMin(0); setFil('tutte'); setRaggio(null); }}>Togli il filtro</button></li>}
                  </ul>
                  <div class="ax-bar">
                    <span>Le preferite vanno in testa, le scartate in fondo.</span>
                    <span class="sp" />
                    {!more && <button type="button" class="ax-btn line" onClick={() => { setMore(true); setAll(true); say(`${sc.companies[6].name} aggiunta alla lista`); }}>Trova altre aziende</button>}
                    {live.length > 5 && <button type="button" class="ax-text" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Mostra le prime 5' : `Mostra tutte (${live.length})`}</button>}
                  </div>
                  {(stringe.length > 0 || Object.values(off).some(Boolean)) && <div class="ax-str"><h3>Che cosa accorcia la lista</h3><ul>
                    {stringe.map((x) => <li key={x.id}><span><b>{x.k}: {x.v}</b> {x.n === 1 ? 'Senza, un’azienda in più sarebbe adatta.' : `Senza, ${x.n} aziende in più sarebbero adatte.`}</span><button type="button" class="ax-btn line" onClick={() => togli(x.id)}>Togli il requisito</button></li>)}
                    {sc.params.filter((p) => off[p[3]]).map((p) => <li key={p[3]} class="off"><span><b>{p[0]}: {p[1]}</b> Tolto da te.</span><button type="button" class="ax-btn line" onClick={() => togli(p[3])}>Rimetti</button></li>)}
                  </ul></div>}
                </div>
              )}
              {notes.map((m, i) => <div key={i}><p class="ax-me">{m.q}</p><div class="ax-say ax-card"><p>{m.a}</p>{m.link && <button type="button" class="ax-text link" onClick={toList}><Icon n="up" s={18} /> Vai alla lista</button>}</div></div>)}
              <div ref={end} />
            </div>
            {step >= 5 && (
              <form class="ax-dock" onSubmit={command}>
                <div class="ax-chips">{['Solo da 80 in su', 'Apri la prima', 'Prepara il report'].map((t) => <button type="button" key={t} onClick={() => exec(t)}>{t}</button>)}</div>
                <div class="ax-box row"><label class="sr" for="ax-c">Scrivi ad Argus</label><input id="ax-c" enterkeyhint="send" autocomplete="off" value={cmd} onInput={(e) => setCmd(e.currentTarget.value)} placeholder="Chiedi ad Argus: filtra, apri una scheda, prepara il report…" /><button class="ax-btn" disabled={!cmd.trim()} aria-label="Invia"><Icon n="send" s={18} /></button></div>
              </form>
            )}
          </div>
        )}

        {cur && (
          <article class="ax-co">
            <header class="ax-row tit"><button type="button" class="ax-ic" aria-label="Torna alla lista" onClick={toRun}><Icon n="back" /></button><h2>{cur.name}</h2><span class="ax-row act"><button type="button" class="ax-ic" disabled={at < 1} aria-label="Azienda precedente" onClick={() => open(ranked[at - 1])}><Icon n="up" /></button><button type="button" class="ax-ic" disabled={at === ranked.length - 1} aria-label="Azienda successiva" onClick={() => open(ranked[at + 1])}><Icon n="down" /></button></span><Vote c={cur} votes={votes} vote={vote} big /></header>
            <div class="ax-cols">
              <div class="ax-card"><p class="ax-capo"><i class="pt0" />Scheda<span class="sp" /><span class="ax-at">{at + 1} di {ranked.length}</span></p>
                <p class="ax-esito"><Status st={cur.st} /> <b>{provati(cur)[0]} criteri provati su {provati(cur)[1]}</b></p>
                <h3>Perché è in lista</h3><p>{cur.why}</p>
                <ul class="ax-prove">{prov(cur).map((x) => <li key={x.id} class={x.ok ? '' : 'no'}><b>{x.k}: {x.v}</b>{x.ok ? <><q>{x.t}</q><small>{x.src}, {x.when}</small></> : <p>{x.nc ? 'Non controllato' : 'Da confermare'}: {x.t}</p>}</li>)}</ul>
                <h3>Come proporsi</h3><p>{cur.angle}</p>
                <h3>Profilo dell’azienda</h3><p>{cur.profile} <span class="ax-url">{cur.site}</span></p>
                <dl class="ax-facts">{[['Settore', cur.sector], ['Sede', `${cur.city}, ${cur.region}`], ['Dipendenti', cur.emp], ['Fatturato', cur.rev], ['Fondata', cur.year], ['Modello di business', cur.model]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                <Suspense fallback={<p class="ax-wait" role="status">Apro la mappa</p>}><Vicine key={cur.id} c={cur} items={pool} open={(id) => open(pool.find((c) => c.id === id))} /></Suspense>
                <p><b>Prodotti e servizi:</b> {cur.prod}</p>
                <p><b>Esigenza probabile:</b> {cur.need}</p>
                <h3>Segnali</h3>
                {cur.signals.length ? <ul class="ax-sig">{cur.signals.map((x) => <li key={x.t}><time>{x.d}</time><span>{x.t}<small>Fonte: {x.src}</small></span></li>)}</ul> : <p>Nessun segnale negli ultimi dodici mesi.</p>}
              </div>
              <aside>
                <section><h3>Quanto è vicina</h3>
                  <div class="ax-score"><b>{cur.s}</b><span>/100</span><p>Affinità con la ricerca<strong>{grade(cur.s)}</strong></p></div>
                  {mosso && <p class="ax-learn">Calcolata con i tuoi pesi</p>}
                  <ul class="ax-parts">{PARTS.map(([l], i) => <li key={l}><span>{l}</span><s style={{ '--s': cur.parts[i] }} /><b>{Math.round(cur.parts[i] * 100)}</b></li>)}</ul>
                </section>
                <section class="ax-sim"><h3>Simili a {cur.name}</h3>{simili.map((c) => <button type="button" key={c.id} onClick={() => open(c)}><b>{c.name}</b><span>{c.sector}, {c.city}</span></button>)}</section>
                <section><h3>Contatti e decisori</h3>
                  <dl class="ax-cont"><dt>Direzione acquisti</dt><dd>acquisti@{cur.site}</dd><dt>Centralino</dt><dd>+39 000 000 0101</dd></dl>
                  <button type="button" class="ax-btn line" onClick={() => copyCrm(cur)}><Icon n="copy" s={18} /> Copia per CRM</button>
                </section>
              </aside>
            </div>
          </article>
        )}

        {view.n === 'past' && (
          <div class="ax-page"><h2>Le tue ricerche</h2>
            {past.length ? <ul class="ax-past">{past.map((p) => <li key={p.q}><button type="button" onClick={() => riapri(p)}><b>{p.nome || SCENARIOS[p.k].title}</b><span>{p.q}</span></button></li>)}</ul> : <p>Qui trovi le ricerche che fai. Per ora non ce ne sono.</p>}
            {!past.length && <button type="button" class="ax-btn" onClick={() => go({ n: 'home' })}>Inizia una ricerca</button>}
          </div>
        )}

        {view.n === 'report' && (
          <div class="ax-page rep">
            {sc && step >= 5 ? (<>
              <div class="ax-row ax-rt"><button type="button" class="ax-ic" aria-label="Torna alla lista" onClick={toRun}><Icon n="back" /></button><h2><span>{titolo} / </span>Report</h2><button type="button" class="ax-btn" disabled={busy || !tenute.length || !SEZ.some(([id]) => vedi(id))} onClick={pdf}><Icon n="giu" s={18} /> {busy ? 'Preparo il PDF' : 'Scarica PDF'}</button></div>
              <Pannello secs={SEZ} sez={sez} setSez={setSez} asp={asp} setAsp={setAsp} vers={vers} setVers={setVers} say={say} />
              <div class="rp-d"><Copertina asp={asp} marca="Argus" titolo={titolo} sotto={asked} />
              <article class={asp.serif ? 'ax-doc' : 'ax-doc lin'} style={{ '--b': asp.col }}><p class="ax-testa"><b>SIFT TECHNOLOGY</b><span>ARGUS | {titolo}</span></p>
                <h2>{titolo}</h2><p class="q">“{asked}”</p>
                {vedi('breve') && <><dl><div><dt>Aziende lette</dt><dd>{sc.read}</dd></div><div><dt>In lista</dt><dd>{tenute.length}</dd></div><div><dt>Adatte</dt><dd>{tenute.filter((c) => c.st === 'si').length}</dd></div><div><dt>Affinità media</dt><dd>{tenute.length ? Math.round(tenute.reduce((a, c) => a + c.s, 0) / tenute.length) : 0}</dd></div></dl>
                  <h3>In breve</h3>{prima && <p>La più vicina alla richiesta è {prima.name}, con affinità {prima.s}. {prima.why}</p>}</>}
                {vedi('cerca') && <><h3>Che cosa è stato cercato</h3><ul>{sc.params.filter((p) => !off[p[3]]).map((p) => <li key={p[0]}>{p[0]}: {p[1]}</li>)}{raggio && <li>Raggio: {raggio.km} km da {raggio.citta}</li>}{extra.map((t) => <li key={t}>Aggiunto da te: {t}</li>)}</ul></>}
                {vedi('conf') && <><h3>Le aziende a confronto</h3><div class="ax-tab"><table><thead><tr><th>Azienda</th><th>Sede</th><th>Fatturato</th><th>Stato</th><th>Affinità</th></tr></thead><tbody>{tenute.map((c) => <tr key={c.id}><th scope="row">{c.name}</th><td>{c.city}</td><td>{c.rev}</td><td>{NOMI[c.st]}</td><td>{c.s}</td></tr>)}</tbody></table></div></>}
                {vedi('una') && tenute.map((c) => <section key={c.id}><h3>{c.name}</h3><p>{c.angle}</p>{c.st !== 'si' && <p class="q">{NOMI[c.st]}: {prov(c).find((x) => !x.ok)?.t || c.check[0]}</p>}</section>)}
              </article></div></>) : (<><h2>Report</h2><p>Il report nasce da una ricerca. Fanne una e poi torna qui.</p><button type="button" class="ax-btn" onClick={() => go({ n: 'home' })}>Inizia una ricerca</button></>)}
          </div>
        )}
      </div>
      {coda && <Coda chiudi={() => setCoda(false)} svuota={() => setFatte([])} ora={sc && step < 5 ? { t: titolo, d: steps[step], p: (step + 1) / 6 } : null} fatte={fatte.map((f) => ({ ...f, apri: () => (f.rep && f.k === key && f.q === asked ? go({ n: 'report' }) : riapri(f)) }))} />}
      <div class={toast ? 'ax-toast on' : 'ax-toast'} role="status">{toast}</div>
    </div>
  );
}
