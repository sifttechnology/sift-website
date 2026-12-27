import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { flow } from './flow.js';
import geo from '../data/geo.json';

// Mappa: una unità di scala per pixel, così etichette e punti restano della stessa misura a ogni ingrandimento.
// Un dito sposta di lato (in verticale scorre la pagina), due dita ingrandiscono, il mouse trascina.
// Stessa proiezione di scripts/geo.mjs, scritta qui per disegnare il cerchio del raggio senza scaricare d3
const R = Math.PI / 180, tg = (a) => Math.tan(Math.PI / 4 + a / 2), cn = Math.log(Math.cos(40 * R) / Math.cos(52 * R)) / Math.log(tg(52 * R) / tg(40 * R)), cf = (Math.cos(40 * R) * tg(40 * R) ** cn) / cn;
const piano = (lo, la) => { const r = cf / tg(la * R) ** cn, a = cn * (lo - 11) * R; return [2350 * r * Math.sin(a), 2350 * r * Math.cos(a)]; };
const [rif] = Object.keys(geo.ll), [ox, oy] = piano(...geo.ll[rif]);
const cerchia = ({ citta, km }) => { const [lo, la] = geo.ll[citta], d = km / 6371, f = la * R; return Array.from({ length: 72 }, (_, i) => { const b = i * 5 * R, y = Math.asin(Math.sin(f) * Math.cos(d) + Math.cos(f) * Math.sin(d) * Math.cos(b)), x = lo * R + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(f), Math.cos(d) - Math.sin(f) * Math.sin(y)), [px, py] = piano(x / R, y / R); return [+(geo.cities[rif][0] + px - ox).toFixed(1), +(geo.cities[rif][1] + py - oy).toFixed(1)]; }); };
export default function EuroMap({ items, open, evid, cerchio }) {
  const box = useRef(), pts = useRef(new Map()), drag = useRef(0);
  const [size, setSize] = useState(null), [v, setV] = useState(null);
  const pins = items.map((c) => ({ c, p: geo.cities[c.city] })).filter((x) => x.p);
  const lim = (n, s = size) => { const max = Math.min(geo.w / s.w, geo.h / s.h), k = Math.min(max, Math.max(max / 5, n.k)), hw = (s.w * k) / 2, hh = (s.h * k) / 2; return { k, x: Math.min(geo.w - hw, Math.max(hw, n.x)), y: Math.min(geo.h - hh, Math.max(hh, n.y)) }; };
  const giro = cerchio && cerchia(cerchio), vista = giro || pins.map((o) => o.p);
  const fit = (s) => { const xs = vista.map((o) => o[0]), ys = vista.map((o) => o[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return lim({ k: Math.max((x1 - x0) / Math.max(80, s.w - 130), (y1 - y0) / Math.max(80, s.h - 110), 0.32), x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, s); };
  useEffect(() => { const o = new ResizeObserver(([e]) => { const s = { w: e.contentRect.width, h: e.contentRect.height }; if (s.w) { setSize(s); setV((c) => (c ? lim(c, s) : fit(s))); } }); o.observe(box.current); return () => o.disconnect(); }, []);
  useEffect(() => { if (cerchio && size) setV(fit(size)); }, [cerchio?.citta, cerchio?.km]);
  const zoom = (f) => setV((c) => lim({ ...c, k: c.k * f }));
  const down = (e) => { pts.current.set(e.pointerId, [e.clientX, e.clientY]); if (pts.current.size === 1) drag.current = 0; };
  const move = (e) => {
    const m = pts.current, was = m.get(e.pointerId); if (!was || !v) return; const now = [e.clientX, e.clientY], other = [...m].find(([id]) => id !== e.pointerId)?.[1];
    const dx = now[0] - was[0], dy = now[1] - was[1]; m.set(e.pointerId, now); drag.current += Math.abs(dx) + Math.abs(dy);
    if (drag.current > 6 && !box.current.hasPointerCapture?.(e.pointerId)) try { box.current.setPointerCapture(e.pointerId); } catch {}
    if (other) { const d = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1, f = d(was) / d(now); setV((c) => lim({ k: c.k * f, x: c.x - (dx / 2) * c.k, y: c.y - (dy / 2) * c.k })); } else setV((c) => lim({ ...c, x: c.x - dx * c.k, y: c.y - dy * c.k }));
  };
  const up = (e) => { pts.current.delete(e.pointerId); };
  const tap = (id) => { if (drag.current <= 6) open(id); };
  // Etichette: si prova a destra, sinistra, sotto e sopra; se non c'è posto resta il punto
  const labels = {};
  if (v && size) {
    const at = pins.map(({ c, p }) => ({ id: c.id, n: c.name, x: (p[0] - v.x) / v.k + size.w / 2, y: (p[1] - v.y) / v.k + size.h / 2 })), used = at.map((o) => [o.x - 9, o.y - 9, o.x + 9, o.y + 9]);
    used.push(flow() ? [size.w - 154, size.h - 62, size.w, size.h] : [size.w - 62, 0, size.w, 156]);
    for (const o of at) { const w = o.n.length * 7.7 + 4; const own = at.indexOf(o);
      for (const [dx, dy, an] of [[14, 5, 'start'], [-14, 5, 'end'], [0, 27, 'middle'], [0, -16, 'middle'], [-9, 27, 'start'], [9, 27, 'end'], [-9, -16, 'start'], [9, -16, 'end']]) { const l = o.x + dx - (an === 'end' ? w : an === 'middle' ? w / 2 : 0), r = [l, o.y + dy - 13, l + w, o.y + dy + 4]; if (l < 4 || r[2] > size.w - 4 || r[1] < 4 || r[3] > size.h - 4) continue; if (used.some((u, i) => i !== own && r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1])) continue; used.push(r); labels[o.id] = [dx, dy, an]; break; } }
  }
  return (
    <div class="lx-map" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up}>
      {v && size && <svg viewBox={`${v.x - (size.w * v.k) / 2} ${v.y - (size.h * v.k) / 2} ${size.w * v.k} ${size.h * v.k}`} role="group" aria-label="Mappa delle aziende">
        <path d={geo.land} class="land" /><path d={geo.italy} class="italy" /><path d={geo.borders} class="bord" />{giro && <path d={`M${giro.join('L')}Z`} class="cer" />}
        {pins.map(({ c, p }) => { const l = labels[c.id]; return <g key={c.id} class={c.id === evid ? 'pin ev' : cerchio && !cerchio.ids?.includes(c.id) ? 'pin fuo' : 'pin'} role="button" tabIndex={0} aria-label={`Apri ${c.name}, ${c.city}`} transform={`translate(${p[0]} ${p[1]}) scale(${v.k})`} onClick={() => tap(c.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(c.id); } }}><circle r="22" class="hit" /><circle r="8" class="dot" />{l && <text x={l[0]} y={l[1]} text-anchor={l[2]}>{c.name}</text>}</g>; })}
      </svg>}
      <div class="lx-zoom" onPointerDown={(e) => e.stopPropagation()}><button type="button" aria-label="Ingrandisci" onClick={() => zoom(1 / 1.5)}><Icon n="plus" /></button><button type="button" aria-label="Riduci" onClick={() => zoom(1.5)}><Icon n="minus" /></button><button type="button" aria-label="Mostra tutte le aziende" onClick={() => setV(fit(size))}><Icon n="focus" /></button></div>
    </div>
  );
}
