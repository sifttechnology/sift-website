import { Suspense, lazy } from 'preact/compat';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { bring, flow, frameTop, getY, setY, toTop } from './flow.js';
import { SCENARIOS, ORDER, PARTS, score, matchScenario, prove } from './argus-data.js';
import { scarica } from './pdf.js';

const EuroMap = lazy(() => import('./EuroMap.jsx'));
const grade = (s) => (s >= 85 ? 'Eccellente' : s >= 75 ? 'Buona' : s >= 65 ? 'Discreta' : 'Parziale');
const BASE = PARTS.map((p) => p[1]);
// Adatta: tutti i criteri provati. Da confermare: ne manca uno. Alternativa: vicina, ma diversa da quello che hai chiesto.
const stato = (c, off) => (!c.ko || off[c.ko] ? 'si' : c.alt ? 'alt' : 'conf');
const SEZ = [['breve', 'In breve'], ['cerca', 'Che cosa è stato cercato'], ['conf', 'Le aziende a confronto'], ['una', 'Una pagina per azienda']];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const IC = { clienti: 'gente', fornitori: 'scatola', concorrenti: 'mira', distributori: 'camion' };
const TINTE = [['#4a8fcf', '#d9effd'], ['#ad7f24', '#f9ecd3'], ['#7a9a45', '#edf2e2'], ['#8d7bc9', '#eeeaf8'], ['#1d9a97', '#dff2f1']];
const NOMI = { si: 'Adatta', conf: 'Da confermare', alt: 'Alternativa' };
function Status({ st }) { return <span class={`ax-tag ${{ si: 'ok', conf: 'warn', alt: 'alt' }[st]}`}>{NOMI[st]}</span>; }
function Vote({ c, votes, vote, big }) {
  const v = votes[c.id];
  return (
    <span class={big ? 'ax-votes big' : 'ax-votes'}>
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
  const places = useRef(null), spots = useRef({}), found = useRef(), lista = useRef();
  const body = useRef(), end = useRef(), timers = useRef([]), field = useRef();
  const sc = key && SCENARIOS[key];
  const steps = sc ? ['Leggo la richiesta e fisso i criteri', `Cerco in registri, siti e notizie`, `Leggo ${sc.read} aziende`, 'Controllo identità e fonti', 'Calcolo l’affinità'] : [];

  const pool = useMemo(() => (sc ? sc.companies.slice(0, more ? 7 : 6) : []), [sc, more]);
  const ranked = useMemo(() => pool.map((c) => ({ ...c, s: score(c.parts, weights), st: stato(c, off) })).sort((a, b) => (votes[b.id] || 0) - (votes[a.id] || 0) || b.s - a.s), [pool, weights, votes, off]);
  const live = ranked.filter((c) => c.s >= min);
  const adatte = ranked.filter((c) => c.st === 'si').length, mosso = weights.some((w, i) => w !== BASE[i]);
  // Quali criteri, tolti, farebbero diventare adatte altre aziende
  const stringe = sc ? sc.params.filter((p) => p[3] && !off[p[3]]).map((p) => ({ id: p[3], k: p[0], v: p[1], n: pool.filter((c) => c.ko === p[3]).length })).filter((x) => x.n) : [];
  const pesa = (i, n) => setWeights((o) => (n || o.some((x, k) => k !== i && x) ? o.map((x, k) => (k === i ? n : x)) : o));
  const togli = (id) => setOff((o) => ({ ...o, [id]: !o[id] }));

  // keep: torna al punto in cui si era; quiet: arrivo da un link, il tasto indietro deve uscire dalla pagina
  const go = (v, { keep, quiet } = {}) => { spots.current[view.n] = getY(body.current); setView(v); if (v.n !== 'home' && !quiet) onDeep(); requestAnimationFrame(() => { const y = spots.current[v.n]; keep && y != null ? setY(body.current, y) : toTop(body.current); body.current?.focus({ preventScroll: true }); }); };
  const toRun = () => go({ n: 'run' }, { keep: true });
  if (back) back.current = () => { if (view.n === 'home') return 'fuori'; if (view.n === 'company' || (view.n === 'report' && sc && step >= 5)) { toRun(); return 'dentro'; } go({ n: 'home' }); return 'inizio'; };
  const say = (t) => { setToast(t); clearTimeout(timers.toast); timers.toast = setTimeout(() => setToast(''), 2600); };

  function run(k, q, exact, quiet) {
    timers.current.forEach(clearTimeout); timers.current = [];
    setKey(k); setAsked(q); setNear(!exact); setStep(0); setMore(false); setAll(false); setVotes({}); setWeights(BASE); setOff({}); setMappa(false); setMin(0); setParams(false); setNotes([]);
    setPast((p) => [{ k, q }, ...p.filter((x) => x.q !== q)].slice(0, 6));
    go({ n: 'run' }, { quiet }); onTask('cerca');
    const pace = reduce() ? 60 : 720;
    for (let i = 1; i <= 5; i++) timers.current.push(setTimeout(() => setStep(i), pace * i));
  }
  const submit = (e) => { e?.preventDefault(); const q = text.trim(); if (!q) return; const m = matchScenario(q); run(m.key, q, m.exact); };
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
    if (/report/.test(t)) return report();
    if (/(scarta|togli)/.test(t) && hit) { setVotes((o) => ({ ...o, [hit.id]: -1 })); return reply(q, `Ho scartato ${hit.name}. Ora è in fondo alla lista.`, true); }
    if (/apri/.test(t)) return open(hit || live[0]);
    if (n) { const m = +n[1], k = ranked.filter((c) => c.s >= m).length; setMin(m); setAll(true); return reply(q, `Mostro solo le aziende con affinità da ${m} in su: ${k === 1 ? 'ne resta una' : `ne restano ${k}`}.`, true); }
    if (/tutt/.test(t)) { setMin(0); setAll(true); return reply(q, 'Ho tolto il filtro: vedi di nuovo tutta la lista.', true); }
    reply(q, 'In questa demo so filtrare per affinità, aprire o scartare un’azienda e preparare il report. Prova con “Solo da 80 in su”.');
  }

  const cur = view.n === 'company' && ranked.find((c) => c.id === view.id); const at = cur ? ranked.indexOf(cur) : -1;
  const copyCrm = async (c) => { const t = `${c.name}\nSede: ${c.city}, ${c.region}\nSettore: ${c.sector}\nAffinità: ${c.s}/100\nPerché: ${c.why}\nCome proporsi: ${c.angle}`; try { await navigator.clipboard.writeText(t); say('Scheda copiata negli appunti'); } catch { say('Il browser non permette di copiare'); } };
  const tenute = ranked.filter((c) => votes[c.id] !== -1), prima = [...tenute].sort((a, b) => b.s - a.s)[0], vedi = (id) => sez[id] !== false;
  const simili = cur ? sc.companies.filter((c) => c.id !== cur.id && pool.includes(c)).map((c) => ({ c, d: c.parts.reduce((a, v, i) => a + Math.abs(v - cur.parts[i]), 0) })).sort((a, b) => a.d - b.d).slice(0, 2).map((x) => x.c) : [];
  const provati = (c) => { const p = prove(sc, c).filter((x) => !off[x.id]); return [p.filter((x) => x.ok).length, p.length]; };
  async function pdf() {
    if (busy || !tenute.length) return; setBusy(true);
    const b = [], intro = `Sono state lette ${sc.read} aziende. In lista ne restano ${tenute.length}: ${tenute.filter((c) => c.st === 'si').length} adatte alla richiesta, le altre con il punto da confermare.`;
    if (vedi('breve')) b.push({ h: 'In breve' }, { p: intro, big: true }, { p: `La più vicina alla richiesta è ${prima.name}, ${prima.city}. ${prima.why}` });
    if (vedi('cerca')) b.push({ h: 'Che cosa è stato cercato' }, { p: `“${asked}”` }, { kv: sc.params.filter((p) => !off[p[3]]).map((p) => [p[0], p[1]]) }, { h3: 'Quanto pesa ogni ambito' }, { kv: PARTS.map(([l], i) => [l, `${weights[i]} su 100`]) });
    if (vedi('conf')) b.push({ h: 'Le aziende a confronto' }, { tab: { capo: ['Azienda', 'Sede', 'Fatturato', 'Stato', 'Affinità'], col: [0.27, 0.22, 0.22, 0.17, 0.12], dati: tenute.map((c) => [c.name, `${c.city}, ${c.land}`, c.rev, NOMI[c.st], String(c.s)]) } });
    if (vedi('una')) for (const c of tenute) b.push({ pag: true, h: c.name }, { p: c.profile, big: true }, { kv: [['Affinità con la ricerca', `${c.s} su 100`], ['Stato', NOMI[c.st]], ['Sede', `${c.city}, ${c.region}`], ['Fatturato', c.rev], ['Dipendenti', c.emp], ['Prodotti', c.prod]] }, { h3: 'Come proporsi' }, { p: c.angle }, { h3: 'Le prove, criterio per criterio' }, { li: prove(sc, c).filter((x) => !off[x.id]).map((x) => (x.ok ? `${x.k}: ${x.v}. “${x.t}” (${x.src}, ${x.when})` : `${x.k}: ${x.v}. Da confermare: ${x.t}`)) }, ...(c.signals.length ? [{ h3: 'Segnali' }, { li: c.signals.map((x) => `${x.d}: ${x.t} (${x.src})`) }] : []));
    try { await scarica({ file: 'SIFT-Argus-report-di-esempio.pdf', marca: 'Argus', tema: { punto: '#0a5d46', barra: '#a9c5bc' }, titolo: sc.title, sotto: asked, meta: [`${tenute.length} aziende in lista`, 'Report di esempio, dalla demo'], blocchi: b, nota: 'Esempio dalla demo di SIFT: aziende, numeri e fonti sono inventati.', pagina: (i, n) => `Pagina ${i} di ${n}` }); say('PDF scaricato'); } catch { say('Il PDF non è partito. Riprova.'); }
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
              <div class="ax-row end"><span class="ax-demo">Questa demo usa quattro ricerche già pronte: ti mostriamo la più vicina alla tua.</span><button class="ax-btn" disabled={!text.trim()}>Invia <Icon n="send" s={18} /></button></div>
            </form>
            <div class="ax-starts" role="group" aria-label="Oppure parti da qui">
              {ORDER.map((k) => <button type="button" key={k} title={SCENARIOS[k].hint} onClick={() => { setText(SCENARIOS[k].query); if (flow()) run(k, SCENARIOS[k].query, true); else field.current?.focus({ preventScroll: true }); }}><Icon n={IC[k]} s={18} /><b>{SCENARIOS[k].label}</b></button>)}
            </div>
          </div>
        )}

        {view.n === 'run' && sc && (
          <div class="ax-run">
            <header class="ax-top"><button type="button" class="ax-ic" aria-label="Torna all’inizio" onClick={() => go({ n: 'home' })}><Icon n="back" /></button><h2>{sc.title}</h2>{step >= 5 && <button type="button" class="ax-btn line" onClick={report}><Icon n="doc" s={18} /> Report</button>}</header>
            <div class="ax-chat">
              <p class="ax-me">{asked}</p>
              <div class="ax-say ax-card"><p class="ax-capo"><i class="pt0" />Profilo pronto</p>
                {near && <p class="ax-note">Questa demo usa ricerche già pronte: ti mostro la più vicina alla tua.</p>}
                <blockquote>Ho capito così: {sc.got}</blockquote>
                <button type="button" class="ax-text" aria-expanded={params} onClick={() => setParams(!params)}><Icon n="sliders" s={18} /> {params ? 'Chiudi i criteri' : 'Correggi criteri e pesi'}</button>
                {params && <div class="ax-edit">
                  <dl class="ax-params">{sc.params.map(([k, v, o, id]) => <div key={k} class={off[id] ? 'off' : ''}><dt>{k}</dt><dd>{v}</dd><span>{off[id] ? 'tolto da te' : o === 'tu' ? 'detto da te' : 'dedotto da Argus'}</span>{id && id !== 'settore' ? <button type="button" class="ax-text" aria-label={`${off[id] ? 'Rimetti' : 'Togli'}: ${k}, ${v}`} onClick={() => togli(id)}>{off[id] ? 'Rimetti' : 'Togli'}</button> : <i />}</div>)}</dl>
                  <h3>Quanto pesa ogni ambito</h3>
                  <div class="ax-pesi">{PARTS.map(([l], i) => <label key={l} style={{ '--v': weights[i] / 100, '--t': TINTE[i][0], '--f': TINTE[i][1] }}><span class="cor"><input type="range" min="0" max="100" step="5" value={weights[i]} aria-label={l} onInput={(e) => pesa(i, +e.currentTarget.value)} /></span><span>{l}</span><b>{weights[i]}</b></label>)}</div>
                  <div class="ax-mix" aria-hidden="true">{weights.map((w, i) => <i key={i} style={{ flexGrow: w, background: TINTE[i][0] }} />)}</div>
                  {mosso && <button type="button" class="ax-text" onClick={() => setWeights(BASE)}>Rimetti i pesi di partenza</button>}
                </div>}
              </div>
              {step < 5 ? (
                <ol class="ax-steps" aria-live="polite">{steps.slice(0, step + 1).map((t, i) => <li key={t} class={i < step ? 'done' : 'now'}>{i < step ? <Icon n="check" s={16} /> : <i />}{t}</li>)}</ol>
              ) : (
                <div class="ax-say res ax-card" ref={found}><p class="ax-capo"><i class="pt0" />Risultati<span class="sp" /><span>{pool.length} aziende</span></p>
                  <dl class="ax-stati">{[['Adatte', adatte], ['Da confermare', ranked.filter((c) => c.st === 'conf').length], ['Alternative', ranked.filter((c) => c.st === 'alt').length]].map(([k, n]) => <div key={k}><dt>{k}</dt><dd>{n}</dd></div>)}</dl>
                  <p>Ho trovato {pool.length} aziende: {adatte} adatte alla richiesta. Per le altre ti scrivo che cosa resta da confermare.</p>
                  <div class="ax-seg" role="group" aria-label="Come vedere le aziende"><button type="button" aria-pressed={!mappa} onClick={() => setMappa(false)}>Elenco</button><button type="button" aria-pressed={mappa} onClick={() => setMappa(true)}>Mappa</button></div>
                  {mappa && <Suspense fallback={<p class="ax-wait" role="status">Apro la mappa</p>}><EuroMap key={pool.length} items={pool} open={(id) => open(pool.find((c) => c.id === id))} /></Suspense>}
                  <ul class="ax-list" ref={lista} hidden={mappa}>
                    {(all ? live : live.slice(0, 5)).map((c, i) => (
                      <li key={c.id} data-id={c.id} data-v={votes[c.id] || 0}>
                        <button type="button" class="ax-open" onClick={() => open(c)} aria-label={`Apri la scheda di ${c.name}`}>
                          <span class="pos">{String(i + 1).padStart(2, '0')}</span>
                          <span class="who"><span><b>{c.name}</b> <i>{c.city}, {c.land}</i></span><span class="why"><Status st={c.st} /><em>«{prove(sc, c)[0].ok ? prove(sc, c)[0].t.replace(/\.$/, '') : c.why}»</em></span></span>
                          <span class="pt" title={`Affinità ${c.s} su 100`}><b>{c.s}</b><s style={{ '--s': c.s / 100 }} /></span>
                        </button>
                        <Vote c={c} votes={votes} vote={vote} />
                      </li>
                    ))}
                    {!live.length && <li class="none">Nessuna azienda con affinità da {min} in su. <button type="button" class="ax-text" onClick={() => setMin(0)}>Togli il filtro</button></li>}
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
            <header class="ax-row tit"><button type="button" class="ax-ic" aria-label="Torna alla lista" onClick={toRun}><Icon n="back" /></button><h2>{cur.name}</h2><span class="ax-row act"><button type="button" class="ax-ic" disabled={at === 0} aria-label="Azienda precedente" onClick={() => open(ranked[at - 1])}><Icon n="up" /></button><button type="button" class="ax-ic" disabled={at === ranked.length - 1} aria-label="Azienda successiva" onClick={() => open(ranked[at + 1])}><Icon n="down" /></button></span><Vote c={cur} votes={votes} vote={vote} big /></header>
            <div class="ax-cols">
              <div class="ax-card"><p class="ax-capo"><i class="pt0" />Scheda<span class="sp" /><span class="ax-at">{at + 1} di {ranked.length}</span></p>
                <p class="ax-esito"><Status st={cur.st} /> <b>{provati(cur)[0]} criteri provati su {provati(cur)[1]}</b></p>
                <h3>Perché è in lista</h3><p>{cur.why}</p>
                <ul class="ax-prove">{prove(sc, cur).filter((x) => !off[x.id]).map((x) => <li key={x.id} class={x.ok ? '' : 'no'}><b>{x.k}: {x.v}</b>{x.ok ? <><q>{x.t}</q><small>{x.src}, {x.when}</small></> : <p>Da confermare: {x.t}</p>}</li>)}</ul>
                <h3>Come proporsi</h3><p>{cur.angle}</p>
                <h3>Profilo dell’azienda</h3><p>{cur.profile} <span class="ax-url">{cur.site}</span></p>
                <dl class="ax-facts">{[['Settore', cur.sector], ['Sede', `${cur.city}, ${cur.region}`], ['Dipendenti', cur.emp], ['Fatturato', cur.rev], ['Fondata', cur.year], ['Modello di business', cur.model]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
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
            {past.length ? <ul class="ax-past">{past.map((p) => <li key={p.q}><button type="button" onClick={() => { if (p.k === key && p.q === asked) toRun(); else run(p.k, p.q, matchScenario(p.q).exact); }}><b>{SCENARIOS[p.k].title}</b><span>{p.q}</span></button></li>)}</ul> : <p>Qui trovi le ricerche che fai. Per ora non ce ne sono.</p>}
            {!past.length && <button type="button" class="ax-btn" onClick={() => go({ n: 'home' })}>Inizia una ricerca</button>}
          </div>
        )}

        {view.n === 'report' && (
          <div class="ax-page rep">
            {sc && step >= 5 ? (<>
              <div class="ax-row ax-rt"><button type="button" class="ax-ic" aria-label="Torna alla lista" onClick={toRun}><Icon n="back" /></button><h2><span>{sc.title} / </span>Report</h2><button type="button" class="ax-btn" disabled={busy || !tenute.length || !SEZ.some(([id]) => vedi(id))} onClick={pdf}><Icon n="giu" s={18} /> {busy ? 'Preparo il PDF' : 'Scarica PDF'}</button></div>
              <div class="ax-sez" role="group" aria-label="Contenuto del report"><span>Contenuto</span>{SEZ.map(([id, t]) => <button type="button" key={id} aria-pressed={vedi(id)} onClick={() => setSez((o) => ({ ...o, [id]: !vedi(id) }))}><i class="sw" />{t}</button>)}</div>
              <article class="ax-doc"><p class="ax-testa"><b>SIFT TECHNOLOGY</b><span>ARGUS | {sc.title}</span></p>
                <h2>{sc.title}</h2><p class="q">“{asked}”</p>
                {vedi('breve') && <><dl><div><dt>Aziende lette</dt><dd>{sc.read}</dd></div><div><dt>In lista</dt><dd>{tenute.length}</dd></div><div><dt>Adatte</dt><dd>{tenute.filter((c) => c.st === 'si').length}</dd></div><div><dt>Affinità media</dt><dd>{tenute.length ? Math.round(tenute.reduce((a, c) => a + c.s, 0) / tenute.length) : 0}</dd></div></dl>
                  <h3>In breve</h3>{prima && <p>La più vicina alla richiesta è {prima.name}, con affinità {prima.s}. {prima.why}</p>}</>}
                {vedi('cerca') && <><h3>Che cosa è stato cercato</h3><ul>{sc.params.filter((p) => !off[p[3]]).map((p) => <li key={p[0]}>{p[0]}: {p[1]}</li>)}</ul></>}
                {vedi('conf') && <><h3>Le aziende a confronto</h3><div class="ax-tab"><table><thead><tr><th>Azienda</th><th>Sede</th><th>Fatturato</th><th>Stato</th><th>Affinità</th></tr></thead><tbody>{tenute.map((c) => <tr key={c.id}><th scope="row">{c.name}</th><td>{c.city}</td><td>{c.rev}</td><td>{NOMI[c.st]}</td><td>{c.s}</td></tr>)}</tbody></table></div></>}
                {vedi('una') && tenute.map((c) => <section key={c.id}><h3>{c.name}</h3><p>{c.angle}</p>{c.st !== 'si' && <p class="q">Da confermare: {c.check[0]}</p>}</section>)}
              </article></>) : (<><h2>Report</h2><p>Il report nasce da una ricerca. Fanne una e poi torna qui.</p><button type="button" class="ax-btn" onClick={() => go({ n: 'home' })}>Inizia una ricerca</button></>)}
          </div>
        )}
      </div>
      <div class={toast ? 'ax-toast on' : 'ax-toast'} role="status">{toast}</div>
    </div>
  );
}
