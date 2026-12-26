import { useMemo, useRef, useState } from 'preact/hooks';
import { SCENARIOS, PARTS, score } from './argus-data.js';
import { Icon } from './Icon.jsx';
import './scorelab.css';

const items = SCENARIOS.fornitori.companies;
const base = PARTS.map((p) => p[1]);
// Come nell'app: le preferite in testa, le scartate in fondo, le altre per affinità
const rank = (w, v = {}) => items.map((c) => ({ id: c.id, s: score(c.parts, w) })).sort((a, b) => (v[b.id] || 0) - (v[a.id] || 0) || b.s - a.s);
const tag = { vernalia: 'La linea più nuova', fibralta: 'Lavora su disegno', 'adda-bio': 'Molti segnali, taglia da confermare', 'cartesia-verde': 'Solida, pochi segnali', 'monviso-pack': 'Piccola, da confermare', lagunare: 'In parte rivende', 'brenta-fibre': 'Ha capacità libera' };

export default function ScoreLab() {
  const [votes, setVotes] = useState({}), [w, setW] = useState(base);
  const now = useMemo(() => rank(w, votes), [w, votes]), first = useRef(rank(base));
  const vote = (id, v) => setVotes((o) => ({ ...o, [id]: o[id] === v ? 0 : v }));
  const mosso = w.some((v, i) => v !== base[i]) || Object.values(votes).some(Boolean);
  return (
    <div class="sl">
      <ul class="sl-list" style={{ '--n': items.length }}>
        {items.map((c) => {
          const at = now.findIndex((r) => r.id === c.id), was = first.current.findIndex((r) => r.id === c.id), d = was - at, v = votes[c.id] || 0;
          return (
            <li key={c.id} style={{ '--y': at }} data-v={v}>
              <span class="sl-s">{now[at].s}</span>
              <span class="sl-t"><b>{c.name}</b><span>{tag[c.id]}</span></span>
              <span class="sl-d" aria-label={d ? `${d > 0 ? 'salita' : 'scesa'} di ${Math.abs(d)}` : undefined}>{d ? (d > 0 ? `+${d}` : `−${-d}`) : ''}</span>
              <span class="sl-b">
                <button type="button" aria-pressed={v === 1} aria-label={`Metti ${c.name} tra le preferite`} onClick={() => vote(c.id, 1)}><Icon n="star" /></button>
                <button type="button" aria-pressed={v === -1} aria-label={`Scarta ${c.name}`} onClick={() => vote(c.id, -1)}><Icon n="x" /></button>
              </span>
            </li>
          );
        })}
      </ul>
      <div class="sl-w">
        <h3>Che cosa conta per te</h3>
        <div class="sl-p">{PARTS.map(([l], i) => <label key={l}><span>{l}</span><input type="range" min="0" max="100" step="5" value={w[i]} style={{ '--v': w[i] / 100 }} onInput={(e) => { const n = +e.currentTarget.value; setW((o) => (o.some((x, k) => k !== i && x) || n ? o.map((x, k) => (k === i ? n : x)) : o)); }} /><b>{w[i]}</b></label>)}</div>
        <p>{mosso ? <button type="button" onClick={() => { setVotes({}); setW(base); }}>Ricomincia</button> : 'Alza un peso, o tocca la stella accanto a un’azienda.'}</p>
      </div>
    </div>
  );
}
