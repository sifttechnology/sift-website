import { useEffect } from 'preact/hooks';
import EuroMap from './EuroMap.jsx';
import { km } from './Vicine.jsx';
import geo from '../data/geo.json';
// Zona per raggio: una città, i chilometri, e sulla mappa il cerchio con chi c'è dentro
const citta = Object.keys(geo.ll).sort((a, b) => a.localeCompare(b));
export default function Raggio({ tutte, items, v, set, open }) {
  const agg = (n) => set({ ...n, ids: tutte.filter((c) => geo.ll[c.city] && km(n.citta, c.city) <= n.km).map((c) => c.id) });
  useEffect(() => { if (!v.ids) agg(v); }, []);
  const n = items.filter((c) => v.ids?.includes(c.id)).length;
  return (
    <div class="ax-rag">
      <label><span>Città</span><select value={v.citta} onChange={(e) => agg({ ...v, citta: e.currentTarget.value })}>{citta.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label class="ax-sel"><span>Raggio <b>{v.km} km</b></span><input type="range" min="25" max="800" step="25" value={v.km} style={{ '--v': (v.km - 25) / 775 }} aria-valuetext={`${v.km} km`} onInput={(e) => agg({ ...v, km: +e.currentTarget.value })} /></label>
      <EuroMap items={items} open={open} cerchio={v} />
      <p role="status">{n === 1 ? 'Un’azienda' : `${n} aziende`} su {items.length} a meno di {v.km} km da {v.citta}, in linea d’aria.</p>
    </div>
  );
}
