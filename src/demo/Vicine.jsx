import EuroMap from './EuroMap.jsx';
import geo from '../data/geo.json';
// Distanza in linea d'aria fra due città
export const km = (a, b) => { const [x, y] = geo.ll[a], [u, v] = geo.ll[b], r = Math.PI / 180, h = Math.sin(((v - y) * r) / 2) ** 2 + Math.cos(y * r) * Math.cos(v * r) * Math.sin(((u - x) * r) / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(h))); };
export default function Vicine({ c, items, open }) {
  const l = items.filter((x) => x.id !== c.id && geo.ll[x.city] && geo.ll[c.city]).map((x) => ({ x, d: km(c.city, x.city) })).sort((a, b) => a.d - b.d).slice(0, 4);
  return <><EuroMap items={items} open={open} evid={c.id} /><p class="ax-vic"><b>Le più vicine</b>{l.map(({ x, d }) => <button type="button" key={x.id} onClick={() => open(x.id)}>{x.name} <small>{d} km</small></button>)}</p></>;
}
