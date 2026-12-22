// Elenco das Equipes da Baluarte, montado a partir do texto de historias/equipes-da-baluarte.
// O site usa esta lista para mostrar os cartões com foto (ou iniciais) de cada personagem.
//
// Foto: coloque um arquivo em site/public/personagens/<slug>.webp|jpg|png (o slug é o nome
// sem acentos, em minúsculas, com "-": "Doom Slayer" -> doom-slayer) ou um link em
// site/public/personagens/fotos.json ({ "doom-slayer": "https://..." }).

import { normalizar } from './texto.ts';

export interface Personagem {
  nome: string;
  origem: string;
  papel?: string;
  /** Outras formas como o nome aparece no texto. */
  chaves?: string[];
}

export interface EquipeElenco {
  arquivo: string; // parte da história (02-alfa.md...)
  personagens: Personagem[];
}

const p = (nome: string, origem: string, papel?: string, ...chaves: string[]): Personagem => ({ nome, origem, papel, chaves });

export const ELENCO: EquipeElenco[] = [
  {
    arquivo: '02-alfa.md',
    personagens: [
      p('Doom Slayer', 'DOOM', 'Comandante de campo e líder da Baluarte'),
      p('Master Chief', 'Halo', 'Estrategista da UNSC e segundo no comando', 'john-117'),
      p('Titus', 'Warhammer 40k', 'Capitão dos Ultramarines'),
      p('Sung Jin-Woo', 'Solo Leveling', 'Monarca das Sombras', 'sung jin woo'),
      p('Shirou Emiya', 'Fate', 'Projeção de armas'),
      p('Saber', 'Fate', 'Artoria Pendragon, portadora da Excalibur', 'artoria pendragon'),
      p('Rin Tohsaka', 'Fate', 'Joias mágicas e suporte arcano'),
      p('Archer', 'Fate', 'EMIYA, precisão de longo alcance', 'emiya'),
      p('Dante', 'Devil May Cry', 'Combate acrobático'),
      p('Vergil', 'Devil May Cry', 'Precisão absoluta com a Yamato'),
      p('Optimus Prime', 'Transformers', 'Líder dos Autobots'),
      p('Bumblebee', 'Transformers', 'Batedor e suporte rápido'),
      p('BT-7274', 'Titanfall 2', 'Titã Vanguard, com Jack Cooper'),
      p('Kratos', 'God of War', 'Força divina'),
      p('Gilgamesh', 'Fate', 'O Rei dos Heróis'),
      p('Ratchet', 'Transformers Prime', 'Diretor médico'),
      p('V', 'Cyberpunk 2077', 'Netrunning e infiltração', 'v (cyberpunk'),
      p('Gordon Freeman', 'Half-Life', 'Físico e especialista em anomalias'),
      p('G-Man', 'Half-Life', 'Observador da realidade'),
      p('John Price', 'Call of Duty', 'Liderança tática da Força Tarefa 141', 'capitao john price'),
      p('John "Soap" MacTavish', 'Call of Duty', 'Demolições e assalto'),
      p('Simon "Ghost" Riley', 'Call of Duty', 'Táticas psicológicas e furtividade'),
      p('Jin Mori', 'The God of High School', 'O Rei dos Macacos'),
      p('Chris Redfield', 'Resident Evil', 'Capitão do Esquadrão Hound Wolf'),
      p('Leon S. Kennedy', 'Resident Evil', 'Agente DSO'),
      p('Albert Wesker', 'Resident Evil', 'Ex-capitão do STARS'),
    ],
  },
  {
    arquivo: '03-bravo.md',
    personagens: [
      p('Ford Brody', 'Godzilla (2014)', 'EOD, desativação de bombas'),
      p('Russell Hampton', 'Godzilla (2014)', 'Comando tático no solo'),
      p('Tre Morales', 'Godzilla (2014)', 'Infantaria pesada'),
      p('Agente 47', 'Hitman', 'Eliminação de alvos estratégicos'),
      p('Sam Fisher', 'Splinter Cell', 'Mestre da furtividade'),
      p('Victor Troska', 'Operation Flashpoint', 'Resistência e sobrevivência'),
      p('Ben Kerry', 'ARMA 3', 'Táticas de infantaria'),
      p('David Armstrong', 'Operation Flashpoint', 'Veterano e comando de campo'),
      p('Matthew Cooper', 'ARMA', 'Atirador e batedor'),
      p('Nathan MacDade', 'ARMA', 'Reconhecimento'),
    ],
  },
  {
    arquivo: '05-delta.md',
    personagens: [
      p('Yōji Itami', 'GATE', 'Líder da equipe'),
      p('Sōichirō Kuwahara', 'GATE', 'Segundo em comando'),
      p('Tetsuya Nishina', 'GATE', 'Fuzileiro'),
      p('Akira Tomita', 'GATE', 'Fuzileiro'),
      p('Mari Kurokawa', 'GATE', 'Médica de combate'),
      p('Shino Kuribayashi', 'GATE', 'Combate corpo a corpo'),
      p('Takeo Kurata', 'GATE', 'Motorista'),
      p('Higashi Azuma', 'GATE', 'Motorista', 'azuma'),
      p('Daisuke Tozu', 'GATE', 'Fuzileiro'),
      p('Wataru Katsumoto', 'GATE', 'Armas pesadas'),
      p('Hayato Sasagawa', 'GATE', 'Artilheiro M2HB'),
      p('Hitoshi Furuta', 'GATE', 'Fuzileiro'),
      p('Tuka Luna Marceau', 'GATE', 'Sobrevivente e guia'),
      p('Lelei la Lelena', 'GATE', 'Maga e tradutora'),
      p('Rory Mercury', 'GATE', 'Semideusa, assalto pesado'),
    ],
  },
  {
    arquivo: '10-india.md',
    personagens: [
      p('Vorn II (Leon)', 'Madan no Ou to Vanadis', 'Líder de campo', 'vorn ii'),
      p('Ruric', 'Madan no Ou to Vanadis', 'Tanque e controle'),
      p('Sasha II', 'Madan no Ou to Vanadis', 'Suporte e inteligência'),
      p('Valentin', 'Madan no Ou to Vanadis', 'Infiltração'),
      p('Titta III', 'Madan no Ou to Vanadis', 'Médica de combate'),
    ],
  },
  {
    arquivo: '11-juliett.md',
    personagens: [
      p('Tatsuya Shiba', 'Mahouka', 'Mago de Classe Estratégica'),
      p('Miyuki Shiba', 'Mahouka', 'Magia de gelo'),
      p('Erika Chiba', 'Mahouka', 'Kenjutsu e velocidade'),
      p('Leonhard "Leo" Saijou', 'Mahouka', 'O tanque da equipe', 'leo saijou'),
      p('Mikihiko Yoshida', 'Mahouka', 'Magia antiga'),
      p('Mizuki Shibata', 'Mahouka', 'Visão de partículas espirituais'),
      p('Honoka Mitsui', 'Mahouka', 'Magia de luz'),
      p('Shizuku Kitayama', 'Mahouka', 'Bombardeio de área'),
      p('Mayumi Saegusa', 'Mahouka', 'Sniper mágica'),
      p('Masaki Ichijou', 'Mahouka', 'O Terceiro Príncipe'),
      p('Angelina Kudou Shields', 'Mahouka', 'Ex-Angie Sirius'),
    ],
  },
  {
    arquivo: '12-kilo.md',
    personagens: [
      p('Kojou Akatsuki', 'Strike the Blood', 'O Quarto Progenitor'),
      p('Yukina Himeragi', 'Strike the Blood', 'General das Lâminas'),
      p('Asagi Aiba', 'Strike the Blood', 'A imperatriz digital'),
      p('Sayaka Kirasaka', 'Strike the Blood', 'Interceptação e defesa aérea'),
      p('La Folia Rihavein', 'Strike the Blood', 'Diplomata de Aldegia'),
      p('Kanon Kanase', 'Strike the Blood', 'Poder angelical'),
      p('Kiriha Kisaki', 'Strike the Blood', 'Inteligência interna'),
      p('Yuuma Tokoyogi', 'Strike the Blood', 'Artes espaciais'),
      p('Yuiri Haba', 'Strike the Blood', 'Sword Shaman'),
      p('Shio Hikawa', 'Strike the Blood', 'Sword Shaman'),
      p('Lydianne Didier', 'Strike the Blood', 'Tank Rider'),
    ],
  },
  {
    arquivo: '13-lima.md',
    personagens: [
      p('Anos Voldigoad', 'Maou Gakuin', 'O Rei Demônio da Tirania'),
      p('Misha Necron', 'Maou Gakuin', 'Primeira amiga de Anos'),
      p('Sasha Necron', 'Maou Gakuin', 'A Bruxa da Destruição'),
      p('Lay Glanzudlii', 'Maou Gakuin', 'Espadachim, reencarnação de Kanon'),
      p('Misa Ilioroagu', 'Maou Gakuin', 'Meio-espírito'),
      p('Eleonore Bianca', 'Maou Gakuin', 'Magia humana'),
      p('Shin Reglia', 'Maou Gakuin', 'Braço direito de Anos'),
      p('Reno', 'Maou Gakuin', 'Grande Espírito, mãe dos espíritos', 'grande espirito reno'),
    ],
  },
  {
    arquivo: '14-mike.md',
    personagens: [
      p('Raleigh Becket', 'Pacific Rim', 'Mike-Alpha'),
      p('Mako Mori', 'Pacific Rim', 'Mike-Alpha'),
      p('Irmãos Kaidonovsky', 'Pacific Rim', 'Mike-Bravo'),
      p('Herc Hansen', 'Pacific Rim', 'Mike-Charlie'),
      p('Chuck Hansen', 'Pacific Rim', 'Mike-Charlie'),
      p('Irmãos Wei Tang', 'Pacific Rim', 'Mike-Delta'),
      p('Stacker Pentecost', 'Pacific Rim', 'Mike-Echo, comando e controle'),
    ],
  },
  {
    arquivo: '15-november.md',
    personagens: [
      p('Hajime Nagumo', 'Arifureta', 'Líder técnico da frota ROMEO'),
      p('Yue', 'Arifureta'),
      p('Shea Haulia', 'Arifureta'),
      p('Tio Klarus', 'Arifureta'),
    ],
  },
  {
    arquivo: '16-oscar.md',
    personagens: [
      p("Lion El'Jonson", 'Warhammer 40k', 'Primarca dos Dark Angels'),
      p('Jaghatai Khan', 'Warhammer 40k', 'Primarca dos White Scars'),
      p('Leman Russ', 'Warhammer 40k', 'Primarca dos Space Wolves'),
      p('Rogal Dorn', 'Warhammer 40k', 'Primarca dos Imperial Fists'),
      p('Sanguinius', 'Warhammer 40k', 'Primarca dos Blood Angels'),
      p('Ferrus Manus', 'Warhammer 40k', 'Primarca dos Iron Hands'),
      p('Roboute Guilliman', 'Warhammer 40k', 'Primarca dos Ultramarines'),
      p('Vulkan', 'Warhammer 40k', 'Primarca dos Salamanders'),
      p('Corvus Corax', 'Warhammer 40k', 'Primarca da Raven Guard'),
    ],
  },
  {
    arquivo: '17-papa.md',
    personagens: [
      p('Rokuro Enmado', 'Sousei no Onmyouji', 'Rei do Cataclismo, estrela gêmea'),
      p('Benio Adashino', 'Sousei no Onmyouji', 'Exorcista, estrela gêmea'),
      p('Shimon Ikaruga', 'Sousei no Onmyouji', 'Twelve Guardians'),
      p('Mayura', 'Sousei no Onmyouji', 'Exorcista'),
      p('Kamui', 'Sousei no Onmyouji', 'Basara'),
    ],
  },
  {
    arquivo: '18-quebec.md',
    personagens: [
      p('Lindow Amamiya', 'God Eater', 'Líder de campo'),
      p('Lenka Utsugi', 'God Eater', 'Assalto tático'),
      p('Soma Schicksal', 'God Eater', 'Buster Blade'),
      p('Alisa Ilinichina Amiella', 'God Eater', 'Sniper e Long Blade'),
      p('Kota Fujiki', 'God Eater', 'Artilharia móvel'),
      p('Sakuya Tachibana', 'God Eater', 'Médica de combate'),
      p('Iroha', 'God Eater', 'Infiltração, traje Argent'),
    ],
  },
  {
    arquivo: '20-sierra.md',
    personagens: [
      p('Thomas Andre', 'Solo Leveling', 'Com sua guilda'),
      p('Liu Zhigang', 'Solo Leveling', 'Com 1000 caçadores rank S'),
      p('Christopher Reed', 'Solo Leveling'),
      p('Lennart Niermann', 'Solo Leveling', 'Com sua guilda'),
      p('Baek Yoonho', 'Solo Leveling', 'Com sua guilda'),
      p('Choi Jong-In', 'Solo Leveling', 'Com sua guilda'),
    ],
  },
  {
    arquivo: '22-uniform.md',
    personagens: [
      p('Ken Kaneki', 'Tokyo Ghoul', 'O Rei de Um Olho', 'kaneki'),
      p('Touka Kirishima', 'Tokyo Ghoul', 'Dona do café :re'),
      p('Kishou Arima', 'Tokyo Ghoul', 'O Ceifador da CCG, aposentado'),
      p('Eto Yoshimura', 'Tokyo Ghoul', 'A Coruja de Um Olho'),
      p('Ayato Kirishima', 'Tokyo Ghoul', 'Ex-comandante da Aogiri'),
    ],
  },
];

const semAcento = (s: string) => normalizar(s.normalize('NFD').replace(/[̀-ͯ]/g, ''));

/** "Leonhard \"Leo\" Saijou" -> "leonhard-leo-saijou" (nome do arquivo da foto). */
export const slugDe = (nome: string) =>
  semAcento(nome.replace(/\(.*?\)/g, ''))
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const chaveTexto = (s: string) => semAcento(s).replace(/[^a-z0-9()]+/g, ' ').trim();

const POSTO = /^(primeiro tenente|tenente|capitao|sargento (major|mestre|primeira classe)|sargento|cabo|privada|lider|vice lider)\s+/;

/**
 * Personagem cujo nome abre o texto (título, item de lista, célula): "Doom Slayer: ...",
 * "Sargento Takeo Kurata, Sexo: ...", "Saber (Artoria Pendragon): ...".
 */
export function personagemNoInicio(texto: string, elenco: Personagem[]): Personagem | null {
  const t = chaveTexto(texto).replace(POSTO, '');
  for (const pe of elenco) {
    for (const k of [pe.nome, ...(pe.chaves ?? [])].map(chaveTexto)) {
      if (t === k || (t.startsWith(k) && !/[a-z0-9]/.test(t[k.length] ?? ''))) return pe;
    }
  }
  return null;
}

export function iniciais(nome: string) {
  const partes = nome
    .replace(/["“”].*?["“”]|\(.*?\)/g, ' ')
    .split(/[\s-]+/)
    .filter((x) => /^[\p{L}\d]/u.test(x) && !/^(irm[aã]os|ii|iii)$/i.test(x));
  if (!partes.length) return nome.slice(0, 2).toUpperCase();
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

/** Cor estável por nome (fundo do avatar de iniciais). */
export function corDe(nome: string) {
  let h = 0;
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 42% 38%)`;
}
