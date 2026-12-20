/* Kit de Visualização do Terreno — Passo 5 "Prancha e Apresentação":
   prompts de apoio (Guia de Pranchas, p. 12, verbatim), checklist de
   qualidade (adaptação da p. 16, sem itens de regra de faculdade) e
   dicas de exportação (resumo da p. 15).
   Conteúdo de TCC/faculdade, páginas de venda e menções ao
   Instagram/@arqdescomplica foram ignorados.
   Adaptação autorizada: "[cor de destaque]" do mapa de localização →
   terracota #B4552D e "[cor clara]" → cor clara (paleta Papel do app). */

import type { PromptTemplate } from './promptsBase'
import type { PromptGroup } from './promptsUrban'

export const BOARD_PROMPT_GROUPS: PromptGroup[] = [
  {
    id: 'prancha-apoio',
    title: 'Prompts de apoio da prancha',
    description:
      'Peças que faltam na hora de diagramar: harmonizar imagens, ícones, fundo, mapa de localização e pessoas em escala. Troque o que está entre colchetes.',
    prompts: [
      {
        id: 'prancha-harmonizar-imagens',
        title: 'Harmonizar as imagens da prancha',
        useFor: 'Uma imagem destoando de luz/estilo: deixá-la igual às outras.',
        inputLabel: 'Envie: as imagens da prancha (conjunto de renders do mesmo projeto)',
        text: `Use as imagens enviadas como um conjunto de renders do mesmo projeto. Edite somente a imagem {{número}} para que ela combine com as outras: mesma temperatura de cor, mesma intensidade de luz e sombra, mesmo contraste e mesma saturação. Não altere arquitetura, layout, mobiliário, materiais ou enquadramento. Sem textos na imagem.`,
        slots: [{ label: 'número', placeholder: 'ex.: 3' }],
      },
      {
        id: 'prancha-icones-diagrama',
        title: 'Ícones de diagrama na paleta da prancha',
        useFor: 'Conjunto de 12 ícones de diagramação na paleta do projeto.',
        inputLabel: 'Envie: nada (prompt de criação)',
        text: `Crie um conjunto de 12 ícones simples para diagramas de arquitetura, em fundo branco, organizados em grade 4 × 3: sol, vento, chuva, pedestre, ciclista, carro, ônibus, árvore, acesso principal, vista, ruído e norte. Estilo de linha contínua com espessura uniforme, cantos arredondados, cores {{cor 1}} e {{cor 2}}. Sem textos.`,
        slots: [
          { label: 'cor 1', placeholder: 'ex.: terracota #B4552D' },
          { label: 'cor 2', placeholder: 'ex.: grafite #1C1C1C' },
        ],
      },
      {
        id: 'prancha-fundo-discreto',
        title: 'Fundo de prancha discreto',
        useFor: 'Textura de fundo sutil que não disputa atenção com o conteúdo.',
        inputLabel: 'Envie: nada (prompt de criação)',
        text: `Crie uma textura de fundo para prancha de arquitetura no formato vertical 594 × 841: papel levemente texturizado na cor {{cor do papel}}, com uma malha milimetrada muito sutil quase imperceptível. Sem desenhos, sem textos e sem elementos que disputem atenção com o conteúdo.`,
        slots: [{ label: 'cor do papel', placeholder: 'ex.: branco quente' }],
      },
      {
        id: 'prancha-mapa-localizacao',
        title: 'Mapa de localização estilizado',
        useFor: 'Transformar o print do mapa em mapa gráfico de localização da prancha.',
        inputLabel: 'Envie: o print do mapa',
        text: `Transforme o print do mapa enviado em um mapa de localização gráfico para prancha.
Mantenha exatamente o traçado das ruas e a forma das quadras. Quadras em {{cor clara}}, ruas em branco, áreas verdes em {{verde suave}}, água em azul acinzentado e o lote do projeto destacado em {{cor de destaque}}. Sem textos, sem nomes de ruas e sem ícones.`,
        slots: [
          { label: 'cor clara', placeholder: 'bege claro', initial: 'bege claro (paleta do app)' },
          { label: 'verde suave', placeholder: 'ex.: verde musgo suave' },
          {
            label: 'cor de destaque',
            placeholder: 'cor de destaque da prancha',
            initial: 'terracota #B4552D',
          },
        ],
      },
      {
        id: 'prancha-pessoas-escala',
        title: 'Pessoas em escala para humanizar',
        useFor: 'Folha de 8 pessoas inteiras para recortar em cortes e elevações.',
        inputLabel: 'Envie: nada (prompt de criação)',
        text: `Crie uma folha com 8 pessoas inteiras em vista lateral, em fundo branco puro, para recortar e usar em cortes e elevações: caminhando, sentadas, com criança, com bicicleta. Estilo {{estilo}}, proporções humanas corretas, sem sobreposição entre elas e sem textos.`,
        slots: [
          {
            label: 'estilo',
            placeholder: 'silhueta chapada | fotografia realista | traço a nanquim',
          },
        ],
      },
    ],
  },
]

/* Checklist de qualidade da prancha (adaptação da p. 16, sem itens de
   regra de faculdade/edital e da apresentação oral). */
export const BOARD_QUALITY_CHECKLIST: string[] = [
  'Imagens com resolução suficiente pro tamanho em que vão sair.',
  'Mesma luz e mesmo estilo em todas as imagens.',
  'Nenhum texto gerado pela IA dentro das imagens.',
  'Grid e spacing consistentes: mesmo espaço entre os elementos.',
  'Texto revisado, sem erro de português.',
]

/* Dicas de exportação e impressão (resumo da p. 15 do Guia de Pranchas). */
export const BOARD_EXPORT_TIPS: string[] = [
  '150 dpi para plotagem vista a 1 metro: prancha A1 inteira com ≈ 3.508 × 4.967 px.',
  '300 dpi para gráfica (alta qualidade ou impressão fotográfica): ≈ 7.016 × 9.933 px.',
  'Uma imagem de 1.536 px (tamanho comum que a IA entrega) ocupa ~26 cm de largura a 150 dpi.',
  'Imagem-âncora na largura toda da A1 (~55 cm)? Amplie com um upscaler (ChatGPT, Gemini, Canva ou Photoshop) antes de usar.',
  'Prova reduzida antes de imprimir grande: legível na A3 a um palmo = legível na A1 a um metro.',
]
