// En nisse er en agent med egen jobb, egen system-prompt og egne verktøy.
// For verksmesteren ser den ut som et helt vanlig verktøy: den sender et
// oppdrag og får tekst tilbake. At nissen kjører sin egen løkke imens, merker
// verksmesteren ikke noe til.
import { kjørAgent } from './agent.js';

// verktøynavn: det verksmesteren kaller, ASCII (spor_kalendernissen).
// beskrivelse: det verksmesteren leser når den velger nisse. Skriv hva nissen
//   kan og hva den trenger å få vite.
// oppsett: { navn, ikon, system, verktøy }, der ikon er valgfritt. Uten system
//   er nissen en stub, og da sendes den ikke til modellen, akkurat som verktøy
//   med kjør: null.
// Låser et verktøy med pr-parameter til én pull request. Nissen ser ikke pr i
// skjemaet, og et pr den likevel sender, overstyres. Da kan ikke en nisse lese
// en annen PR, verken fordi nummeret mangler (og les_diff faller tilbake til
// #212) eller fordi den gjetter feil.
export function bindPr(verktøy, pr) {
  const skjema = verktøy.definisjon.input_schema ?? {};
  if (!verktøy.kjør || !skjema.properties || !('pr' in skjema.properties)) return verktøy;
  const { pr: _, ...properties } = skjema.properties;
  const required = (skjema.required ?? []).filter((k) => k !== 'pr');
  return {
    ...verktøy,
    definisjon: {
      ...verktøy.definisjon,
      description: `${verktøy.definisjon.description.replace(/\s*Uten pr: #\d+\./g, '')} Gjelder alltid PR #${pr}.`,
      input_schema: { ...skjema, properties, ...(required.length ? { required } : {}) },
    },
    kjør: async (input = {}) => verktøy.kjør({ ...input, pr }),
  };
}

export function nisse(verktøynavn, beskrivelse, oppsett) {
  return {
    definisjon: {
      name: verktøynavn,
      description: beskrivelse,
      input_schema: {
        type: 'object',
        properties: {
          pr: {
            type: 'number',
            description: 'Nummeret på pull requesten nissen skal se på, f.eks. 213. Nissens verktøy leser bare denne PR-en.',
          },
          oppdrag: {
            type: 'string',
            description:
              'Hele oppdraget, med alt nissen trenger å vite. Nissen har ikke sett noe av det du har sett, ' +
              'så ta med navn, perioder, hva du vil ha tilbake og i hvilken form.',
          },
        },
        required: ['pr', 'oppdrag'],
      },
    },
    kjør: oppsett.system
      ? async ({ pr, oppdrag }) => {
          const svar = await kjørAgent({
            ikon: '🧝',
            ...oppsett,
            verktøy: (oppsett.verktøy ?? []).map((v) => bindPr(v, pr)),
            oppgave: `Pull request #${pr}.\n\n${oppdrag}`,
          });
          // Verksmesteren må få vite at nissen ikke ble ferdig, ellers tror den
          // at et halvt svar er hele svaret.
          if (svar.stoppet) {
            return `${svar.tekst || '(ingen tekst)'}\n\n[${oppsett.navn} ble ikke ferdig: ${svar.stoppet}. Svaret over kan være ufullstendig.]`;
          }
          return svar.tekst || `[${oppsett.navn} svarte ikke med tekst]`;
        }
      : null,
    // Navnet på nissen. Da viser verkstedvisningen et oppdrag, ikke et verktøykall.
    nisse: oppsett.navn,
  };
}
