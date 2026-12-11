// Garagem da 141 (GTA Online): os veículos do Lucas, com as fotos tiradas no jogo.
// Roda no build (scripts/preparar.ts grava public/dados/garagem.json) e nos testes.
// Fonte: docs/catalogo-imagens-gta.json (catálogo das prints) + public/garagem/fotos.json
// (gerado por ferramentas/garagem/fotos.py, só com prints sem dados da conta na tela).

export interface VeiculoCatalogo {
  nome: string;
  tipos: string[];
  identificacao: string;
  onde?: string[];
}

export interface Veiculo {
  nome: string;
  grupo: string;
  tipo: string;
  confirmado: boolean;
  onde: string[];
  fotos: string[];
  itens: string[];
  /** Desenho próprio (em garagem/ilustracoes/) para o que não dá para fotografar no jogo. */
  ilustracao?: string;
}

export const GRUPOS: { id: string; nome: string }[] = [
  { id: 'militares', nome: 'Militares e armados' },
  { id: 'aeronaves', nome: 'Aeronaves' },
  { id: 'supercarros', nome: 'Supercarros' },
  { id: 'esportivos', nome: 'Esportivos' },
  { id: 'muscle', nome: 'Muscle' },
  { id: 'motos', nome: 'Motos' },
  { id: 'utilitarios', nome: 'Off-road e utilitários' },
  { id: 'arena', nome: 'Arena War' },
  { id: 'outros', nome: 'Sedãs, clássicos e outros' },
];

/** Armamento e equipamento de cada veículo no GTA Online (o que ele leva, não o que custa). */
export const ITENS: Record<string, string[]> = {
  Akula: ['Torreta de metralhadora no nariz', 'Casulos de foguetes nas laterais', 'Modo furtivo (some do radar)'],
  'Annihilator Furtivo': ['Modo furtivo (some do radar)', 'Mísseis teleguiados ou barragem de foguetes', 'Metralhadoras dianteiras', 'Rapel para a equipe'],
  Avenger: ['Torretas de canhão (operadas pela equipe)', 'Modo VTOL e piloto automático', 'Oficina de armas e de veículos a bordo'],
  'B-11 Strikeforce': ['Canhão explosivo', 'Mísseis teleguiados', 'Barragem de foguetes', 'Contramedidas flare'],
  'Benefactor Terrorbyte': ['Centro de comando móvel', 'Oficina para a Oppressor Mk II', 'Drone de ataque'],
  'BF Dune FAV (Dune de Combate)': ['Metralhadora montada', 'Lança-granadas', 'Mísseis teleguiados'],
  'Bravado Buffalo STX Pursuit': ['Sirene e giroflex tático', 'Quebra-mato dianteiro', 'Jammer de mísseis (Imani Tech)'],
  'Brute RCV (Veículo antitumulto)': ['Canhão de água na torreta', 'Aríete dianteiro', 'Blindagem antitumulto'],
  'Buckingham Conada Armado': ['Mísseis teleguiados', 'Metralhadoras duplas dianteiras'],
  Cargobob: ['Gancho de carga (levanta carros)'],
  'Centro de Operações Móvel (MOC)': ['Torreta de canhão ou de mísseis', 'Oficina de armas', 'Oficina de veículos'],
  Chernobog: ['Lança-mísseis terra-ar de longo alcance'],
  'Declasse Scramjet': ['Impulso a foguete e salto hidráulico', 'Metralhadoras dianteiras', 'Mísseis teleguiados'],
  'Declasse Tampa Armado': ['Metralhadoras dianteiras', 'Minigun traseira', 'Morteiro'],
  'Dewbauchee Champion': ['Tecnologia Imani (jammer de mísseis, blindagem e minas escorregadias)'],
  'FH-1 Hunter': ['Canhão', 'Mísseis teleguiados', 'Barragem de foguetes', 'Torreta do copiloto', 'Contramedidas'],
  'HVY APC': ['Canhão principal ou bateria de mísseis terra-ar (SAM)', 'Blindagem pesada', 'Anfíbio (navega na água)', 'Minas de proximidade'],
  'HVY Barrage': ['Torreta traseira (minigun, .50 ou lança-granadas)', 'Metralhadoras dianteiras', 'Minas de proximidade'],
  'HVY Menacer': ['Torreta de minigun ou .50', 'Lança-granadas', 'Metralhadora dianteira'],
  'HVY Nightshark': ['Metralhadoras dianteiras', 'Minas de proximidade', 'Blindagem pesada'],
  'HVY Picape Insurgent Custom': ['Torreta .50 ou lança-granadas', 'Blindagem pesada'],
  'Vapid Caracara Pursuit': ['Sirene e giroflex tático', 'Quebra-mato dianteiro', 'Jammer de mísseis (Imani Tech)'],
  'Vapid Speedo Personalizado': ['Metralhadoras, .50 remota ou minigun remota no teto', 'Minas de proximidade', 'Blindagem pesada', 'Veículo de entrega da Boate'],
  'Imponte Deluxo': ['Mísseis teleguiados', 'Metralhadoras', 'Modo de voo (rodas viram turbinas)'],
  "Imponte Duke O'Death": ['Blindagem pesada', 'Vidros à prova de bala'],
  'Karin Kuruma (Blindado)': ['Carroceria e vidros blindados'],
  'Enus Paragon R (Blindado)': ['Carroceria e vidros blindados'],
  'Maibatsu Mule Personalizado': ['Metralhadoras ou mísseis (sem guiagem)', 'Lança-granadas remoto', 'Minas de proximidade', 'Blindagem pesada', 'Veículo de entrega da Boate'],
  'Mammoth Patriot Mil-Spec': ['Blindagem reforçada'],
  'MTL Pounder Personalizado': ['Miniguns, mísseis ou bateria de mísseis', 'Lança-granadas', 'Minas de proximidade', 'Blindagem pesada', 'Veículo de entrega da Boate (8 lugares)'],
  'Mammoth F-160 Raiju': ['Modo VTOL', 'Canhões', 'Mísseis teleguiados', 'Modo furtivo'],
  'Mammoth Thruster (jetpack)': ['Metralhadoras', 'Mísseis teleguiados'],
  'Mammoth Squaddie': ['Transporte de tropa'],
  'Mammoth Tula': ['Decolagem e pouso vertical (VTOL)', 'Anfíbio (pousa na água)', 'Torreta dorsal e metralhadoras', 'Compartimento de bombas e propulsão JATO'],
  'Ocelot Stromberg': ['Modo submarino', 'Metralhadoras dianteiras', 'Mísseis teleguiados', 'Torpedos'],
  'P-996 LAZER': ['Canhões explosivos', 'Mísseis teleguiados'],
  'Pegassi Ignus Armado': ['Metralhadoras dianteiras', 'Mísseis teleguiados'],
  'Pegassi Ignus Pursuit': ['Sirene e giroflex tático', 'Jammer de mísseis (Imani Tech)'],
  'Pegassi Oppressor': ['Asas retráteis', 'Foguete propulsor', 'Metralhadoras', 'Foguetes'],
  'Pegassi Oppressor Mk II': ['Voo', 'Mísseis teleguiados', 'Metralhadoras', 'Contramedidas'],
  'Pegassi Toreador': ['Modo submarino', 'Foguete propulsor', 'Mísseis teleguiados', 'Torpedos'],
  'TM-02 Khanjali': ['Canhão principal (railgun)', 'Metralhadora na torreta', 'Lança-granadas'],
  'Vapid Caracara (blindada)': ['Torreta de minigun ou .50', 'Blindagem'],
  'Titan 250 D': ['Canhão 40mm (mantém a altitude enquanto atira)', 'Câmera da arma', 'Contramedidas'],
  'DH-7 Iron Mule': ['Gancho de carga', 'Contramedidas flare'],
  Volatol: ['Compartimento de bombas', 'Contramedidas'],
  'RO-86 Alkonost': ['Compartimento de bombas', 'Furtivo em altitude elevada (some do radar)', 'Contramedidas'],
  'drone (habilidade Choque)': ['Choque elétrico (atordoa alvos)'],
  'iate Aquarius': ['Heliponto', 'Garagem de barcos e veículos aquáticos'],
  'Vapid Slamtruck': ['Plataforma para levar outro veículo'],
  'Benefactor Bruiser Futuraço': ['Armas da Arena: metralhadoras e mísseis', 'Seis rodas e blindagem'],
  'HVY Scarab Futuraço': ['Canhão de torreta', 'Metralhadoras', 'Minas da Arena'],
};

/** O drone é pilotado em primeira pessoa: não aparece em nenhuma print, então vai um desenho. */
export const ILUSTRACOES: Record<string, string> = {
  'drone (habilidade Choque)': 'ilustracoes/drone-choque.svg',
};

const ARENA = ['Armas da Arena (metralhadoras, mísseis, minas, lâminas e aríete, conforme a configuração)'];

export function grupoDe(nome: string, tipos: string[]): string {
  const t = `${tipos.join(' ')} ${nome}`.toLowerCase();
  if (/arena|futura[çc]o/.test(t)) return 'arena';
  if (/avi[aã]o|helic[oó]ptero|jetpack|drone/.test(t)) return 'aeronaves';
  if (/militar|blindad|armad|tanque|antitumulto|centro de comando|base m[oó]vel/.test(t)) return 'militares';
  if (/moto|triciclo/.test(t)) return 'motos';
  if (/supercarro/.test(t)) return 'supercarros';
  if (/muscle/.test(t)) return 'muscle';
  if (/esportivo|cup[eê]|tuner/.test(t)) return 'esportivos';
  if (/off-road|picape|suv|van|caminh[aã]o|buggy|motorhome/.test(t)) return 'utilitarios';
  return 'outros';
}

/** "Garagem (a identificar)", "navegador" e afins não dizem nada a quem lê: ficam fora. */
const ondeUtil = (o: string) => !/\(a identificar/i.test(o) && !/^navegador/i.test(o);

/** Veículos para o site: tira os que ainda não têm nome, e ordena por grupo, com foto primeiro. */
export function montarGaragem(catalogo: VeiculoCatalogo[], fotos: Record<string, string[]>): Veiculo[] {
  const ordem = GRUPOS.map((g) => g.id);
  return catalogo
    .filter((v) => !/a identificar/i.test(v.identificacao) && !/\(a identificar\)/i.test(v.nome))
    .map((v) => {
      const grupo = grupoDe(v.nome, v.tipos);
      return {
        nome: v.nome,
        grupo,
        tipo: v.tipos.find((t) => t !== 'vários') ?? '',
        confirmado: v.identificacao.startsWith('confirmado'),
        onde: (v.onde ?? []).filter(ondeUtil).map((o) => o.replace(/\s*\(texto do jogo[^)]*\)/i, '').replace(/,\s*prov[aá]vel:.*$/i, ' (provável)')).slice(0, 2),
        fotos: fotos[v.nome] ?? [],
        itens: ITENS[v.nome] ?? (grupo === 'arena' ? ARENA : []),
        ...(ILUSTRACOES[v.nome] ? { ilustracao: ILUSTRACOES[v.nome] } : {}),
      };
    })
    .sort(
      (a, b) =>
        ordem.indexOf(a.grupo) - ordem.indexOf(b.grupo) ||
        Number(!a.fotos.length && !a.ilustracao) - Number(!b.fotos.length && !b.ilustracao) ||
        a.nome.localeCompare(b.nome, 'pt'),
    );
}
