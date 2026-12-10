// Startpunktet: npm start -- "oppgaven din"
import { eksempelOppgave } from './verksted.js';
import { somTekst } from './anmeldelse.js';
import { gjennomga } from './gjennomgang.js';

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('Mangler ANTHROPIC_API_KEY. Kopier .env.example til .env i roten av repoet og lim inn nøkkelen.');
  process.exit(1);
}

const oppgave = process.argv.slice(2).join(' ') || eksempelOppgave;
console.log(`\n🎄 ${oppgave}\n`);

// Ender en PR på «sjekkes to ganger», kjører gjennomga en andre runde av seg selv.
const levert = await gjennomga(oppgave);

// Bare det mennesket trenger. Detaljene ligger i logg/anmeldelse-<pr>-detaljer.md,
// og målingen mot fasiten kjøres med npm run maling.
if (!levert.length) console.log('\n⚠ Verksmesteren leverte ingen anmeldelse med lever_anmeldelse.');
for (const a of levert) console.log(`\n${'─'.repeat(60)}\n${somTekst(a)}\n`);
