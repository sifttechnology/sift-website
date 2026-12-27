import { useEffect, useRef } from 'preact/hooks';
import { Icon } from './Icon.jsx';
// La Coda dell'app: che cosa sta lavorando adesso e che cosa ha finito
export function Coda({ ora, fatte, svuota, chiudi }) {
  const x = useRef(); useEffect(() => { x.current?.focus({ preventScroll: true }); }, []);
  return (
    <aside class="cd" role="dialog" aria-label="Coda" onKeyDown={(e) => e.key === 'Escape' && chiudi()}>
      <div class="cd-t"><h2>Coda</h2><button type="button" ref={x} class="ax-ic" aria-label="Chiudi la coda" onClick={chiudi}><Icon n="x" /></button></div>
      {ora ? <div class="cd-o" role="status"><b>{ora.t}</b><span>{ora.d}</span><i style={{ '--s': ora.p }} /></div> : <p>Nessun lavoro in corso.</p>}
      <div class="cd-r"><h3>Attività recenti</h3>{fatte.length > 0 && <button type="button" class="ax-text" onClick={svuota}>Svuota</button>}</div>
      {fatte.length ? <ul>{fatte.map((f) => <li key={f.id}><button type="button" onClick={() => { chiudi(); f.apri(); }}><Icon n="check" s={18} /><span><b>{f.t}</b><small>{f.d}</small></span></button></li>)}</ul> : <p>Qui trovi quello che è stato completato.</p>}
    </aside>
  );
}
