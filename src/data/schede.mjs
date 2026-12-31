// Schede per i motori di ricerca (schema.org). Descrivono solo cose che si vedono anche nelle pagine
const SITO = 'https://www.sifttechnology.com/';
const SIFT = { '@id': `${SITO}#sift` };
export const azienda = {
  '@type': 'Organization', ...SIFT, name: 'SIFT Technology', alternateName: 'SIFT', legalName: 'SIFT Technology S.r.l.', url: SITO,
  logo: `${SITO}assets/favicon.png`, email: 'general@sifttechnology.com', vatID: 'IT05822140280',
  address: { '@type': 'PostalAddress', streetAddress: 'Via Duca degli Abruzzi 5', postalCode: '35122', addressLocality: 'Padova', addressRegion: 'PD', addressCountry: 'IT' },
  contactPoint: { '@type': 'ContactPoint', contactType: 'sales', email: 'general@sifttechnology.com', url: `${SITO}contatti/`, availableLanguage: ['it', 'en'] },
  sameAs: ['https://www.linkedin.com/company/sift-aicompany/'],
};
export const sito = { '@type': 'WebSite', '@id': `${SITO}#sito`, name: 'SIFT', alternateName: 'SIFT Technology', url: SITO, publisher: SIFT, inLanguage: ['it', 'en'] };
export const prodotto = (nome, description) => ({
  '@type': 'SoftwareApplication', '@id': `${SITO}${nome.toLowerCase()}/#prodotto`, name: nome, alternateName: [`${nome} by SIFT`, `SIFT ${nome}`], url: `${SITO}${nome.toLowerCase()}/`,
  applicationCategory: 'BusinessApplication', operatingSystem: 'Web', description, image: `${SITO}${nome.toLowerCase()}-logo.webp`, brand: { '@type': 'Brand', name: 'SIFT Technology' }, publisher: SIFT,
});
export const demo = (description) => ({ '@type': 'WebApplication', '@id': `${SITO}dive-in/#demo`, name: 'Dive in', url: `${SITO}dive-in/`, applicationCategory: 'BusinessApplication', operatingSystem: 'Web', description, publisher: SIFT, about: [{ '@id': `${SITO}argus/#prodotto` }, { '@id': `${SITO}lynx/#prodotto` }] });
export const domande = (gruppi) => gruppi.flatMap(([, l]) => l).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } }));
/** Scheda della pagina e percorso, uguali per tutte */
export const pagina = ({ tipo = 'WebPage', title, description, url, home, inglese, principale, extra }) => {
  const nome = title.split(' | ')[0].split(':')[0], inizio = url === home;
  return { '@context': 'https://schema.org', '@graph': [
    { '@type': tipo, '@id': `${url}#pagina`, url, name: title, description, inLanguage: inglese ? 'en' : 'it', isPartOf: { '@id': `${SITO}#sito` }, about: principale ? undefined : SIFT, mainEntity: principale },
    ...(inizio ? [] : [{ '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'SIFT', item: home }, { '@type': 'ListItem', position: 2, name: nome, item: url }] }]),
    azienda, sito, ...(extra || []),
  ] };
};
