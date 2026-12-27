import { useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';

// Il report dell'app: a sinistra Contenuto, Aspetto e Versioni, a destra il foglio. Le stesse scelte vanno nel PDF.
export const ASP = { cop: true, stile: 'sift', al: 'sx', col: '#14213a', serif: true, data: true, onda: true, logo: null, per: '' };
export const oggi = () => new Date().toLocaleDateString(document.documentElement.lang, { day: 'numeric', month: 'long', year: 'numeric' });
const STILI = [['sift', 'SIFT'], ['classica', 'Classica'], ['fascia', 'A fascia'], ['minima', 'Minima']];
const COLORI = [['#14213a', 'Blu notte'], ['#0a5d46', 'Verde'], ['#1b1a16', 'Nero'], ['#7a2e2a', 'Mattone']];
const Scelta = ({ t, voci, v, set }) => <div class="rp-s" role="group" aria-label={t}><span>{t}</span><div>{voci.map(([id, n]) => <button type="button" key={id} aria-pressed={v === id} onClick={() => set(id)}>{n}</button>)}</div></div>;
const Interr = ({ t, v, set }) => <button type="button" class="rp-i" aria-pressed={v} onClick={() => set(!v)}><i class="sw" />{t}</button>;

export function Pannello({ secs, sez, setSez, asp, setAsp, vers, setVers, say }) {
  const [tab, setTab] = useState('cont'), a = (k) => (v) => setAsp((o) => ({ ...o, [k]: v })), vedi = (id) => sez[id] !== false;
  const logo = (e) => { const f = e.currentTarget.files[0]; e.currentTarget.value = ''; if (!f) return; if (!/^image\/(png|jpeg)$/.test(f.type)) return say('Il logo va in PNG o JPG'); const r = new FileReader(); r.onload = () => { const m = new Image(); m.onload = () => a('logo')({ src: r.result, w: m.width, h: m.height, tipo: f.type === 'image/png' ? 'PNG' : 'JPEG' }); m.onerror = () => say('Non riesco a leggere questa immagine'); m.src = r.result; }; r.readAsDataURL(f); };
  const salva = () => { setVers((o) => [{ id: Date.now(), ora: new Date().toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' }), sez, asp }, ...o].slice(0, 6)); say('Versione salvata'); };
  return (
    <div class="rp">
      <div class="rp-t" role="group" aria-label="Pannello del report">{[['cont', 'Contenuto'], ['asp', 'Aspetto'], ['ver', 'Versioni']].map(([id, t]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{t}{id === 'ver' && vers.length > 0 && <em>{vers.length}</em>}</button>)}</div>
      {tab === 'cont' && <div class="ax-sez" role="group" aria-label="Contenuto del report"><Interr t="Copertina" v={asp.cop} set={a('cop')} />{secs.map(([id, t]) => <Interr key={id} t={t} v={vedi(id)} set={(v) => setSez((o) => ({ ...o, [id]: v }))} />)}</div>}
      {tab === 'asp' && <div class="rp-a">
        <Scelta t="Stile copertina" voci={STILI} v={asp.stile} set={a('stile')} />
        <Scelta t="Allineamento" voci={[['sx', 'A sinistra'], ['ce', 'Centrato']]} v={asp.al} set={a('al')} />
        <Scelta t="Titoli" voci={[[true, 'Con grazie'], [false, 'Lineari']]} v={asp.serif} set={a('serif')} />
        <div class="rp-s" role="group" aria-label="Colore"><span>Colore</span><div class="cc">{COLORI.map(([c, n]) => <button type="button" key={c} aria-label={n} title={n} aria-pressed={asp.col === c} style={{ '--c': c }} onClick={() => a('col')(c)} />)}</div></div>
        <Interr t="Data" v={asp.data} set={a('data')} /><Interr t="Motivo grafico" v={asp.onda} set={a('onda')} />
        <label class="rp-f"><span>Per chi è il report</span><input value={asp.per} maxLength={60} autocomplete="off" onInput={(e) => a('per')(e.currentTarget.value)} placeholder="Nome o reparto" /></label>
        <label class="rp-l"><input type="file" accept="image/png,image/jpeg" onChange={logo} /><span><Icon n="su" s={18} /> {asp.logo ? 'Cambia logo' : 'Carica logo'}</span></label>
        {asp.logo && <button type="button" class="ax-text" onClick={() => a('logo')(null)}>Togli il logo</button>}
        <p>Il logo resta nel tuo browser: non viene inviato.</p>
      </div>}
      {tab === 'ver' && <div class="rp-a"><button type="button" class="ax-btn line" onClick={salva}>Salva questa versione</button>
        {vers.length ? <ul class="rp-v">{vers.map((v, i) => <li key={v.id}><span><b>Versione {vers.length - i}</b> ore {v.ora}</span><button type="button" class="ax-text" onClick={() => { setSez(v.sez); setAsp(v.asp); say('Versione ripresa'); }}>Riprendi</button></li>)}</ul> : <p>Salva il report com’è adesso: poi puoi cambiarlo e tornare indietro quando vuoi.</p>}</div>}
    </div>
  );
}
export function Copertina({ asp, marca, titolo, sotto }) {
  if (!asp.cop) return null;
  return (
    <div class={`rp-c ${asp.stile} ${asp.al}${asp.serif ? '' : ' lin'}`} style={{ '--b': asp.col }}>
      <div class="cima">{asp.logo ? <img src={asp.logo.src} alt="Il tuo logo" /> : <strong>SIFT<small>TECHNOLOGY</small></strong>}</div>
      <div class="corpo"><i /><span>{marca}</span><h2>{titolo}</h2><p>{sotto}</p></div>
      <div class="piede">{asp.data && <p>{oggi()}</p>}{asp.per && <p>Per {asp.per}</p>}</div>
      {asp.onda && <svg viewBox="0 0 200 130" aria-hidden="true">{Array.from({ length: 20 }, (_, k) => <path key={k} d={`M${k * 6} ${134 + k}C${60 + k * 6} ${118 - k} ${90 + k * 5} ${30 - k} ${205 + k * 3} ${8 + k * 2}`} />)}</svg>}
    </div>
  );
}
