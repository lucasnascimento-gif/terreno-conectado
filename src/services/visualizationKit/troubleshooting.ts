/* Kit de Visualização do Terreno — Passo 4: frases prontas de correção
   (problemas comuns) e checklist antes da prancha/impressão. */

import type { TroubleshootingItem } from './promptsBase'

/* Problemas comuns do Arq Street (p. 14, verbatim). */
export const ARQ_STREET_TROUBLESHOOTING: TroubleshootingItem[] = [
  {
    problem: 'A IA criou ou apagou prédios',
    solution:
      'Responda: "Mantenha exatamente os mesmos edifícios da imagem original, sem acrescentar nem remover nenhum."',
  },
  {
    problem: 'Mudou o ângulo da câmera',
    solution: 'Responda: "Use exatamente o mesmo ângulo e enquadramento da imagem enviada."',
  },
  {
    problem: 'Apareceu placa ou texto com letras',
    solution: 'Responda: "Remova todos os textos e placas legíveis, sem mudar mais nada."',
  },
  {
    problem: 'Diagramas com cores diferentes',
    solution:
      'Gere todos na mesma conversa e peça "use exatamente as mesmas cores do diagrama anterior".',
  },
  {
    problem: 'Imagem pequena pra prancha',
    solution: 'Peça "aumente a resolução desta imagem sem alterar nada".',
  },
]

/* Checklist do Arq Street antes de levar pra prancha (p. 14, verbatim). */
export const ARQ_STREET_CHECKLIST: string[] = [
  'Mesmos prédios, na mesma posição e altura.',
  'Largura da pista e das calçadas igual à original.',
  'Nenhum texto gerado dentro da imagem.',
  'Mesma IA e mesmo estilo em todas as imagens da prancha.',
]

export const CHAT_TROUBLESHOOTING: TroubleshootingItem[] = [
  {
    problem: 'A IA criou ou apagou prédios',
    solution:
      'Responda: "Mantenha exatamente os mesmos edifícios da imagem original, sem acrescentar nem remover nenhum." e gere de novo.',
  },
  {
    problem: 'Mudou o ângulo da vista',
    solution:
      'Responda: "Use exatamente o mesmo ângulo de câmera e enquadramento da imagem enviada."',
  },
  {
    problem: 'Apareceu texto ou placa com letras',
    solution: 'Responda: "Remova todos os textos, letras e placas legíveis, sem mudar mais nada."',
  },
  {
    problem: 'Cores dos diagramas diferentes entre si',
    solution:
      'Gere todos os diagramas na mesma conversa e peça "use exatamente as mesmas cores do diagrama anterior".',
  },
  {
    problem: 'Da planta ao 3D saiu torto',
    solution:
      'Mande a planta mais limpa (só quadras, lotes e prédios), sem árvores nem símbolos, e gere de novo.',
  },
  {
    problem: 'Imagem pequena pra prancha',
    solution:
      'Peça "aumente a resolução desta imagem sem alterar nada" ou use um upscaler antes de diagramar.',
  },
  {
    problem: 'Ruas mudaram de lugar',
    solution:
      'Responda: "Mantenha exatamente o traçado da imagem enviada, só mude o estilo." e gere de novo.',
  },
  {
    problem: 'O terreno saiu do lugar',
    solution:
      'Responda: "O terreno em terracota #B4552D deve ficar exatamente na mesma posição e forma da imagem enviada."',
  },
  {
    problem: 'Apareceu texto embaralhado',
    solution: 'Responda: "Remova todo o texto da imagem, sem mudar mais nada."',
  },
  {
    problem: 'Cores fortes demais',
    solution: 'Responda: "Deixe a paleta mais suave e dessaturada, mantendo o resto."',
  },
  {
    problem: 'Saiu quadrado, não redondo',
    solution: 'Responda: "Recorte o mapa em um círculo perfeito, com fundo branco fora dele."',
  },
  {
    problem: 'Mapas com cara diferente',
    solution:
      'Gere todos a partir do mesmo Mapa Base e, se precisar, "use exatamente o mesmo estilo de linhas do mapa anterior".',
  },
  {
    problem: 'Imagem pequena pra A1',
    solution: 'Responda: "Aumente a resolução desta imagem sem alterar nada" ou use um upscaler.',
  },
]

export const BOARD_CHECKLIST: string[] = [
  'Traçado das ruas, quadras e lotes igual ao original.',
  'Mesmos prédios, na mesma posição e altura.',
  'Nenhum texto gerado dentro da imagem.',
  'Diagramas com as mesmas cores entre si e com a legenda montada fora da IA.',
  'Mesma IA e mesmo estilo em todas as imagens da prancha.',
  'Os 9 mapas com o mesmo recorte e o terreno no mesmo lugar.',
  'Informação conferida com a realidade do bairro (Google Maps, Street View, geoportal da prefeitura, IBGE).',
  'Título, legenda, norte e escala em todos os mapas.',
  'Exportado em PDF na resolução de impressão.',
]

/* Como montar a prancha de diagnóstico (Guia, passo 4) — dica de montagem. */
export const BOARD_ASSEMBLY_TIPS: string[] = [
  'Tamanho: crie um design A1 (594 × 841 mm) ou A3 em pé.',
  'Grade 3 × 3: arraste os 9 mapas, todos do mesmo tamanho e alinhados.',
  'Título em arco igual aos da capa: escreva o nome do mapa, Efeitos > Curva, e posicione em cima do círculo.',
  'Legenda: quadradinhos com as cores do mapa + o texto de cada mapa.',
  'Norte, escala e pins dos elementos do Canva.',
  'Exporte em PDF para impressão.',
]
