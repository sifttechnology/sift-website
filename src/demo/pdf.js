// Scrive il PDF nel browser, dai dati che si vedono nella demo: niente parte verso internet.
// jsPDF si scarica dal nostro sito solo al primo clic.
const W = 210, H = 297, M = 22, L = W - M * 2;
const pulito = (t) => String(t).replace(/−/g, '-').replace(/\u00a0/g, ' ');
export async function scarica({ file, tema, marca, titolo, sotto, meta = [], blocchi, nota, pagina, asp }) {
  const BLU = asp.col, TIT = asp.serif ? 'times' : 'helvetica', ce = asp.al === 'ce', X = ce ? W / 2 : M, A = ce ? { align: 'center' } : {};
  const { jsPDF } = await import('jspdf');
  const d = new jsPDF({ unit: 'mm', format: 'a4', compress: true }); let y = 0;
  const col = (c) => d.setTextColor(c), font = (s, b) => { d.setFont('helvetica', b ? 'bold' : 'normal'); d.setFontSize(s); };
  const righe = (t, w) => d.splitTextToSize(pulito(t), w);
  const posto = (h) => { if (y + h > H - 24) { d.addPage(); y = 26; } };
  const testo = (t, { s = 10.5, b, c = '#24332e', x = M, w = L, dopo = 3 } = {}) => { font(s, b); const r = righe(t, w), h = s * 0.5; for (const k of r) { posto(h); font(s, b); col(c); d.text(k, x, y); y += h; } y += dopo; };
  const serif = (s) => { d.setFont(TIT, 'bold'); d.setFontSize(s); };
  if (asp.cop) {
    // Copertina: stile, colore, carattere e allineamento sono quelli scelti in Aspetto
    const fa = asp.stile === 'fascia', mi = asp.stile === 'minima', cl = asp.stile === 'classica', su = fa ? '#ffffff' : BLU, giu = fa ? '#ffffff' : '#5a6a80';
    if (fa) { d.setFillColor(BLU); d.rect(0, 0, W, 158, 'F'); }
    if (cl) { d.setDrawColor(BLU); d.setLineWidth(0.4); d.rect(12, 12, W - 24, H - 24); d.setLineWidth(0.15); d.rect(14, 14, W - 28, H - 28); }
    if (asp.logo) { const k = Math.min(46 / asp.logo.w, 20 / asp.logo.h), w = asp.logo.w * k, h = asp.logo.h * k; d.addImage(asp.logo.src, asp.logo.tipo, ce ? (W - w) / 2 : M, 26, w, h); }
    else { col(su); font(20, true); d.text('SIFT', X, 34, A); font(6.5, true); d.text('TECHNOLOGY', X, 38, A); }
    if (!mi) { d.setDrawColor(fa ? '#ffffff' : '#4a8fcf'); d.setLineWidth(0.6); d.line(ce ? X - 8 : M, 78, ce ? X + 8 : M + 16, 78); font(9); col(giu); d.text(marca.toUpperCase(), X, 90, A); }
    serif(34); col(su); const tt = d.splitTextToSize(pulito(titolo), L); d.text(tt, X, 105, { lineHeightFactor: 1.1, ...A }); y = 105 + (tt.length - 1) * 13.2 + 13;
    d.setFont(TIT, asp.serif ? 'italic' : 'normal'); d.setFontSize(14); col(giu); d.text(righe(sotto, L - 25), X, y, { lineHeightFactor: 1.35, ...A });
    if (asp.onda) { d.setLineWidth(0.12); d.setDrawColor(BLU === '#14213a' ? '#9dbbdc' : BLU); for (let k = 0; k < 26; k++) d.lines([[38, -10 - k * 0.5, 62, -52 - k * 0.4, 105, -62]], 105 + k * 2.6, H + 6 + k * 0.7); }
    font(10); col(BLU); [...meta, ...(asp.per ? [asp.perTesto] : []), ...(asp.data ? [asp.oggi] : [])].forEach((m, i) => d.text(pulito(m), ce && !asp.onda ? X : M, H - 64 + i * 6, ce && !asp.onda ? A : {})); font(8.5); col('#5a6a80'); d.text(righe(nota, 78), M, H - 26);
    d.addPage();
  }
  y = 28;
  for (const b of blocchi) {
    if (b.pag && y > 30) { d.addPage(); y = 28; }
    if (b.h) { posto(26); if (y > 30) y += 5; serif(20); col(BLU); const r = righe(b.h, L); d.text(r, M, y); y += r.length * 7 + 2.5; }
    if (b.h3) { posto(16); y += 1.5; serif(12.5); col(BLU); d.text(pulito(b.h3), M, y); y += 6; }
    if (b.p) testo(b.p, { s: b.big ? 12.5 : 10.5 });
    if (b.li) for (const t of b.li) { posto(6); d.setFillColor(tema.punto); d.circle(M + 1.2, y - 1.3, 0.8, 'F'); testo(t, { x: M + 5, w: L - 5, dopo: 1.6 }); }
    if (b.kv) { y += 2; for (const [k, v] of b.kv) { font(10.5, true); const r = righe(v, L - 54); font(10.5); const q = righe(k, 48), n = Math.max(r.length, q.length); posto(n * 5 + 4); d.setDrawColor('#dfe5e1'); d.setLineWidth(0.2); d.line(M, y - 5, W - M, y - 5); font(10.5); col('#5a6a64'); d.text(q, M, y); font(10.5, true); col('#24332e'); d.text(r, M + 54, y); y += n * 5 + 3.4; } y += 2; }
    if (b.barre) { const m = Math.max(...b.barre.map((x) => x[1])), n = b.barre.length, w = L / n, alto = 34; posto(alto + 14); b.barre.forEach(([k, v, t], i) => { const h = (v / m) * alto, x = M + i * w; d.setFillColor(i === n - 1 || b.tutte ? tema.punto : tema.barra); d.rect(x + w * 0.14, y + alto - h + 3, w * 0.72, h, 'F'); font(8.5, true); col('#24332e'); d.text(pulito(t ?? v), x + w / 2, y + alto - h + 1.4, { align: 'center' }); font(8.5); col('#5a6a64'); d.text(pulito(k), x + w / 2, y + alto + 7.4, { align: 'center' }); }); y += alto + 15; }
    if (b.tab) {
      const { capo, col: cw, dati } = b.tab, xs = cw.map((_, i) => M + L * cw.slice(0, i).reduce((a, c) => a + c, 0));
      const riga = (r, bold, sf) => { font(9.5, bold); const c = r.map((t, i) => righe(t, L * cw[i] - 3)), n = Math.max(...c.map((k) => k.length)), h = n * 4.5 + 4; posto(h); if (sf) { d.setDrawColor(BLU); d.setLineWidth(0.4); d.line(M, y + h - 5, W - M, y + h - 5); } font(9.5, bold); col(sf ? BLU : '#24332e'); c.forEach((k, i) => d.text(k, xs[i], y)); y += h; if (!sf) { d.setDrawColor('#dfe5e1'); d.setLineWidth(0.2); d.line(M, y - 5, W - M, y - 5); } };
      riga(capo, true, true); dati.forEach((r) => riga(r)); y += 3;
    }
  }
  const n = d.getNumberOfPages();
  for (let i = asp.cop ? 2 : 1; i <= n; i++) { d.setPage(i); font(7.5, true); col(BLU); d.text('SIFT TECHNOLOGY', M, 15, { charSpace: 0.4 }); font(7.5); col('#5a6a80'); d.text(pulito(`${marca.toUpperCase()} | ${titolo}`).slice(0, 80), W - M, 15, { align: 'right' }); font(8.5); d.text(righe(nota, L - 30)[0], M, H - 12); d.text(pagina(i, n), W - M, H - 12, { align: 'right' }); }
  d.save(file);
}
