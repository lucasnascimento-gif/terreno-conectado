/* Kit de Visualização do Terreno — Passo 1 (print + Mapa Base) e material do
   Passo 4 (problemas/soluções + checklist), extraídos do
   guia-de-mapas-de-diagnostico-b30b6.pdf e urban-render-prompts-75dd7.pdf.
   Adaptação autorizada: acento do terreno "vinho (bordô)" → "terracota #B4552D". */

export interface PromptSlot {
  label: string
  placeholder: string
  initial?: string
}

export interface PromptTemplate {
  id: string
  title: string
  useFor: string
  inputLabel: string
  /** Texto verbatim do PDF; slots editáveis marcados como {{label}}. */
  text: string
  slots?: PromptSlot[]
  /** Legenda sugerida para o usuário escrever fora da IA (Canva/prancha). */
  legend?: string
}

export interface TroubleshootingItem {
  problem: string
  solution: string
}

/* ------------------------------------------------------------------ */
/* PASSO 1 · Como tirar o print bom (Guia, p. 4 e Urban Render, p. 3)  */
/* ------------------------------------------------------------------ */
export const PRINT_INSTRUCTIONS: string[] = [
  'Print do terreno no Google Maps, Google Earth, OpenStreetMap ou F4map (f4map.com ajuda a conferir o gabarito).',
  'Terreno no centro do recorte, boa resolução (1.500 px ou mais no lado maior).',
  'Sem a interface do site e sem nome de rua por cima: desligue os rótulos em Camadas > Detalhes do mapa.',
  'Pegue uma área um pouco maior que o raio que você quer analisar (uns 500 m em volta): o recorte circular come as bordas.',
  'No SketchUp: Arquivo > Geolocalização > Adicionar localização, vista de topo, estilo simples, sem eixos; exporte a imagem 2D em 2.000 px (ou baixe a base em CAD no Cadmapper).',
]

/* ------------------------------------------------------------------ */
/* PASSO 1 · Prompt do Mapa Base de Diagnóstico (Guia, p. 5)           */
/* ------------------------------------------------------------------ */
export const BASE_PROMPT: PromptTemplate = {
  id: 'mapa-base',
  title: 'Mapa Base de Diagnóstico',
  useFor:
    'A imagem mais importante do kit: todos os 9 mapas de diagnóstico saem dela — gere até gostar.',
  inputLabel: 'Envie: o print (Google Maps, Google Earth, OpenStreetMap ou base cadastral)',
  text: `Use a imagem enviada (print do Google Maps, Google Earth, OpenStreetMap ou base cadastral) como única referência cartográfica.
Preserve 100% do traçado urbano original: ruas, quadras, lotes, praças, rios e edificações devem permanecer exatamente na mesma posição, forma e escala. Não inventar, apagar, desviar ou simplificar nenhuma rua ou quadra.
OBJETIVO
Criar um MAPA BASE CIRCULAR para diagnóstico urbano, limpo e elegante, que vai servir de fundo para todos os mapas de diagnóstico da prancha.
ENQUADRAMENTO
- Recortar o mapa em um círculo perfeito, centralizado no terreno do projeto
- Tudo fora do círculo fica em branco, com uma sombra muito suave embaixo do círculo
REPRESENTAÇÃO GRÁFICA
- Fundo das quadras em off-white quente
- Edificações como contornos finos em cinza claro, com preenchimento quase branco
- Ruas desenhadas como linhas contínuas em verde musgo escuro, avenidas mais grossas, ruas locais mais finas
- Árvores vistas de cima em verde escuro, pequenas e espalhadas pelas calçadas e praças
- Praças em verde acinzentado bem suave
- Terreno do projeto preenchido em terracota #B4552D, sólido, sem contorno
CONTEXTO DO TERRENO
- Endereço: {{endereço}}
- Cidade/UF: {{cidade}}
- Área do terreno: {{área do terreno}}
- Zoneamento: {{zoneamento}}
- Restrições: {{restrições}}
- Coordenadas (lat, lng): {{lat, lng}}
ESTILO VISUAL
Mapa gráfico de prancha de arquitetura, minimalista, traço fino e preciso, paleta neutra com verde musgo e terracota. Sem nenhum texto dentro do mapa.
Alta resolução, fundo branco.`,
  slots: [
    { label: 'endereço', placeholder: 'endereço completo do terreno' },
    { label: 'cidade', placeholder: 'cidade/UF' },
    { label: 'área do terreno', placeholder: 'ex.: 1.200 m² (total) / 800 m² (aproveitável)' },
    { label: 'zoneamento', placeholder: 'zoneamento / uso do solo' },
    { label: 'restrições', placeholder: 'restrições urbanísticas e ambientais' },
    { label: 'lat, lng', placeholder: '-23.550520, -46.633308' },
  ],
}

/* ------------------------------------------------------------------ */
/* PASSO 4 · Problemas comuns do Guia (p. 20)                          */
/* ------------------------------------------------------------------ */
export const TROUBLESHOOTING: TroubleshootingItem[] = [
  {
    problem: 'Ruas mudaram de lugar',
    solution:
      '"Mantenha exatamente o traçado da imagem enviada, só mude o estilo." e gere de novo.',
  },
  {
    problem: 'O terreno saiu do lugar',
    solution:
      '"O terreno em terracota #B4552D deve ficar exatamente na mesma posição e forma da imagem enviada."',
  },
  {
    problem: 'Apareceu texto embaralhado',
    solution: '"Remova todo o texto da imagem, sem mudar mais nada."',
  },
  {
    problem: 'Cores fortes demais',
    solution: '"Deixe a paleta mais suave e dessaturada, mantendo o resto."',
  },
  {
    problem: 'Saiu quadrado, não redondo',
    solution: '"Recorte o mapa em um círculo perfeito, com fundo branco fora dele."',
  },
  {
    problem: 'Mapas com cara diferente',
    solution:
      'Gere todos a partir do mesmo Mapa Base e, se precisar, "use exatamente o mesmo estilo de linhas do mapa anterior".',
  },
  {
    problem: 'Imagem pequena pra A1',
    solution: '"Aumente a resolução desta imagem sem alterar nada" ou use um upscaler.',
  },
]

/* ------------------------------------------------------------------ */
/* PASSO 4 · Checklist antes de imprimir (Guia, p. 20)                 */
/* ------------------------------------------------------------------ */
export const FINAL_CHECKLIST: string[] = [
  'Os 9 mapas com o mesmo recorte e o terreno no mesmo lugar.',
  'Informação conferida com a realidade do bairro.',
  'Nenhum texto gerado pela IA dentro dos mapas.',
  'Título, legenda, norte e escala em todos os mapas.',
  'Exportado em PDF na resolução de impressão.',
]

/* ------------------------------------------------------------------ */
/* PASSO 4 · Dicas de como usar os prompts (Guia, p. 3 e 6)            */
/* ------------------------------------------------------------------ */
export const GENERAL_TIPS: string[] = [
  'Abra uma conversa nova no ChatGPT ou Gemini e anexe a imagem que o prompt pede; cole o prompt inteiro na mesma mensagem.',
  'Confira o traçado: ruas, quadras e terreno no mesmo lugar. Se algo mudou, veja as frases de correção do Passo 4.',
  'Baixe a imagem e guarde numa pasta com o nome do mapa.',
  'Texto fica pro Canva: os prompts pedem o mapa sem nenhuma palavra de propósito — a IA erra letra. Título, legenda e nome de rua você escreve depois.',
  'Gere 2 ou 3 vezes: a IA varia a cada geração — fique com a melhor.',
  'A IA desenha a representação; a informação é sua. Confira no Google Maps, no Street View, no geoportal da prefeitura e no IBGE (densidade) se as cores batem com a realidade do bairro e peça ajustes ("deixe a quadra ao norte do terreno como comercial").',
  'Daqui pra frente (Passo 2), você sempre envia o Mapa Base — não o print — junto com o prompt do mapa.',
]
