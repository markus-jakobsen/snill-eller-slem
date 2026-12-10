// Én hel gjennomgang: verksmesteren går gjennom PR-en, og ender den med
// «sjekkes to ganger», går verkstedet gjennom den én gang til, rettet mot det som
// var uavklart. Står dommen fortsatt på «sjekkes to ganger» etter andre runde,
// er det et menneske som må se på det. Det skjer i koden, ikke i prompten, så
// andre runde kjører hver gang og bare da.
import { kjørAgent } from './agent.js';
import { verksmester } from './verksted.js';
import { hentLevert, nullstillLevert, lagre } from './anmeldelse.js';

export const UAVKLART = 'sjekkes to ganger';

const sted = (f) => `${f.fil}${Number.isInteger(f.linje) ? `:${f.linje}` : ''}`;

// Oppdraget til verksmesteren i andre runde. Den har ikke sett første runde, så
// alt den trenger står her.
export function andreOppgave(a) {
  const funn = a.funn ?? [];
  const uavklarte = funn.filter((f) => f.gruppe === 'må avklares');
  const andre = funn.filter((f) => f.gruppe !== 'må avklares');
  const linje = (f) =>
    `- ${sted(f)} [${f.gruppe}, ${f.kategori}${f.retningslinje ? `, ${f.retningslinje}` : ''}] ${f.pastand} (${f.nisse})` +
    (f.hva_mangler ? `\n  Mangler for å avgjøre: ${f.hva_mangler}` : '');
  return [
    `Andre gjennomgang av PR #${a.pr}. Første gjennomgang endte med «${UAVKLART}».`,
    '',
    `Begrunnelsen var: ${a.begrunnelse}`,
    a.usikkerhet ? `Usikkert: ${a.usikkerhet}` : '',
    '',
    'Uavklarte funn (det dommen hvilte på):',
    uavklarte.length ? uavklarte.map(linje).join('\n') : '- (ingen funn under «må avklares»; se begrunnelsen og usikkerheten over)',
    a.sporsmal?.length ? `Spørsmålene til et menneske:\n${a.sporsmal.map((s) => `- ${s}`).join('\n')}` : '',
    '',
    'Funn fra første runde som kontrollnissen støttet:',
    andre.length ? andre.map(linje).join('\n') : '- (ingen)',
    '',
    'Jobben din nå: prøv å avgjøre det som var uavklart. Les pull requesten, og gi bare de nissene som trenger det et oppdrag rettet mot de uavklarte punktene: PR-nummeret, fil og linje, hva som må avgjøres, og be dem lese hele filene (les_fil), bruke finn_bruk og slå opp retningslinjene. Send det de finner til kontrollnissen.',
    `Lever så en ny, fullstendig anmeldelse med lever_anmeldelse, med funnene fra første runde som fortsatt står. Velg «${UAVKLART}» bare hvis kode og retningslinjer fortsatt ikke kan avgjøre det, og skriv da i usikkerhet nøyaktig hva et menneske må sjekke.`,
  ].join('\n');
}

// kjør kan byttes ut i tester, så logikken kan sjekkes uten modellen.
export async function gjennomga(oppgave, { kjør = kjørAgent } = {}) {
  nullstillLevert();
  await kjør({ ...verksmester, oppgave });
  const resultat = new Map(hentLevert().map((a) => [a.pr, a]));

  for (const forste of [...resultat.values()].filter((a) => a.dom === UAVKLART)) {
    console.log(`\n🔁 PR #${forste.pr} ble «${UAVKLART}». Andre gjennomgang, rettet mot det som var uavklart.\n`);
    nullstillLevert();
    try {
      await kjør({ ...verksmester, oppgave: andreOppgave(forste), fortsettLogg: true });
    } catch (e) {
      console.error(`Andre gjennomgang av PR #${forste.pr} feilet: ${e.message}`);
    }
    const andre = hentLevert().find((a) => a.pr === forste.pr);
    const forsteRunde = { dom: forste.dom, begrunnelse: forste.begrunnelse, usikkerhet: forste.usikkerhet ?? null };
    // Leverte ikke andre runde, står første runde, med beskjed om det.
    const endelig = andre
      ? { ...andre, runde: 2, forste_runde: forsteRunde }
      : { ...forste, runde: 2, forste_runde: forsteRunde, usikkerhet: `${forste.usikkerhet ?? ''} Andre gjennomgang leverte ingen anmeldelse.`.trim() };
    lagre(endelig);
    resultat.set(forste.pr, endelig);
  }
  return [...resultat.values()];
}
