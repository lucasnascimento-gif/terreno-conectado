/* Kit de Visualização do Terreno — Passo 2: os 9 mapas de diagnóstico,
   derivados do Mapa Base (PDF "Guia de Mapas de Diagnóstico", verbatim).
   Adaptação autorizada: acento do terreno "vinho (bordô)" → "terracota #B4552D". */

import type { PromptTemplate } from './promptsBase'

export const DIAGNOSIS_PROMPTS: PromptTemplate[] = [
  {
    id: 'diag-01-localizacao',
    title: '01 · Mapa de Localização do Projeto',
    useFor:
      'Onde o terreno está e o que existe em volta: escolas, saúde, praças, comércio e transporte a uma caminhada de distância. É o primeiro mapa da prancha e situa a banca.',
    inputLabel: 'Envie: o Mapa Base',
    text: `Use a imagem enviada (seu Mapa Base de Diagnóstico) como única referência.
Mantenha exatamente o mesmo recorte circular, o mesmo traçado de ruas e quadras e o terreno em terracota #B4552D no mesmo lugar.
OBJETIVO
Transformar o mapa base em um MAPA DE LOCALIZAÇÃO, que mostra onde o terreno está e o que existe no entorno imediato.
REPRESENTAÇÃO
- Manter ruas em verde musgo, quadras em off-white e edificações em contorno fino
- Destacar o terreno em terracota #B4552D com um anel fino tracejado em volta, a uma pequena distância
- Marcar com pins redondos pequenos os principais equipamentos do entorno (escola, saúde, praça, ponto de ônibus, comércio), cada tipo em uma cor suave diferente, com ícone simples dentro, sem texto
- Árvores e praças em verde
ESTILO VISUAL
Gráfico de prancha limpo, delicado, com os pins como único ponto de cor além do terracota. Sem texto: nomes e legenda você coloca no Canva.
Alta resolução, fundo branco.`,
    legend: 'Terreno · Escola · Saúde · Praça · Ônibus · Comércio',
  },
  {
    id: 'diag-02-bioclimatico',
    title: '02 · Mapa Bioclimático',
    useFor:
      'A trajetória do sol e a direção dos ventos sobre o terreno. Justifica a orientação do edifício, as aberturas e as proteções solares do seu partido.',
    inputLabel: 'Envie: o Mapa Base',
    text: `Use a imagem enviada (seu Mapa Base de Diagnóstico) como única referência.
Mantenha exatamente o mesmo recorte circular, o mesmo traçado e o terreno em terracota #B4552D no mesmo lugar.
OBJETIVO
Transformar o mapa base em um MAPA BIOCLIMÁTICO, mostrando a trajetória do sol e os ventos predominantes sobre o terreno.
REPRESENTAÇÃO
- Uma faixa larga e translúcida em amarelo dourado atravessando o círculo em arco, de leste a oeste, passando sobre o terreno: é a carta solar simplificada
- Uma linha fina em laranja no meio da faixa, com pequenos pontos marcando posições do sol
- Setas onduladas finas em azul acinzentado entrando pelo lado {{ventos predominantes}}, indicando os ventos predominantes
- Ruas em verde musgo e edificações em contorno fino continuam visíveis por baixo das camadas
ESTILO VISUAL
Diagrama bioclimático de prancha, camadas transparentes, leitura clara, paleta suave. Sem texto.
Alta resolução, fundo branco.`,
    legend: 'Trajetória solar · Nascente / Poente · Ventos predominantes',
    slots: [{ label: 'ventos predominantes', placeholder: 'sudeste' }],
  },
  {
    id: 'diag-03-topografia',
    title: '03 · Mapa de Topografia',
    useFor:
      'O relevo: onde o terreno sobe, onde desce e por onde a água escoa. Explica platôs, acessos, rampas e muros de arrimo.',
    inputLabel: 'Envie: o Mapa Base',
    text: `Use a imagem enviada (seu Mapa Base de Diagnóstico) como única referência.
Mantenha exatamente o mesmo recorte circular, o mesmo traçado e o terreno em terracota #B4552D no mesmo lugar.
OBJETIVO
Transformar o mapa base em um MAPA TOPOGRÁFICO, mostrando o relevo da área.
REPRESENTAÇÃO
- Curvas de nível finas em marrom, contínuas e paralelas, cruzando todo o círculo por baixo das ruas
- Preenchimento hipsométrico em tons de terra: bege claro nas partes baixas até marrom médio nas partes altas
- Ruas em verde musgo continuam por cima, edificações em contorno fino
- Árvores em verde escuro mantidas
ESTILO VISUAL
Mapa topográfico de prancha, delicado, tons terrosos harmônicos. Sem texto nem cotas (as cotas você escreve no Canva).
Alta resolução, fundo branco.`,
    legend: 'Curvas de nível (a cada 1 m) · Ponto alto · Ponto baixo',
  },
  {
    id: 'diag-04-cheios-vazios',
    title: '04 · Mapa de Cheios e Vazios',
    useFor:
      'A relação entre o que é construído e o que é espaço livre. Mostra a densidade da malha e onde faltam respiros e praças.',
    inputLabel: 'Envie: o Mapa Base',
    text: `Use a imagem enviada (seu Mapa Base de Diagnóstico) como única referência.
Mantenha exatamente o mesmo recorte circular, o mesmo traçado e o terreno em terracota #B4552D no mesmo lugar.
OBJETIVO
Transformar o mapa base em um MAPA DE CHEIOS E VAZIOS (figura-fundo).
REPRESENTAÇÃO
- Todas as edificações preenchidas em preto sólido, com a mesma forma e posição da imagem
- Tudo o que não é edificação (ruas, quintais, recuos) em off-white
- Praças e áreas verdes em verde musgo com árvores vistas de cima
- Ruas marcadas com linha verde musgo fina
- Terreno em terracota #B4552D
ESTILO VISUAL
Figura-fundo clássica de urbanismo, alto contraste, recortes precisos. Sem texto.
Alta resolução, fundo branco.`,
    legend: 'Cheios (edificado) · Vazios · Áreas verdes',
  },
  {
    id: 'diag-05-gabarito',
    title: '05 · Mapa de Gabarito de Altura',
    useFor:
      'A altura das edificações do entorno. Ajuda a definir a altura do seu projeto e a conversar com a paisagem do bairro.',
    inputLabel: 'Envie: o Mapa Base',
    text: `Use a imagem enviada (seu Mapa Base de Diagnóstico) como única referência.
Mantenha exatamente o mesmo recorte circular, o mesmo traçado e o terreno em terracota #B4552D no mesmo lugar.
OBJETIVO
Transformar o mapa base em um MAPA DE GABARITO, classificando as edificações pela altura.
REPRESENTAÇÃO
- Cada edificação preenchida em um tom de azul conforme a altura: azul muito claro para térreo, azul claro para 2 pavimentos, azul médio para 3 a 4 pavimentos, azul escuro para 5 ou mais
- Distribuir as alturas de forma coerente: {{altura do entorno}}
- Ruas em verde musgo, árvores em verde escuro
- Terreno em terracota #B4552D
ESTILO VISUAL
Mapa temático de prancha, escala de azuis harmônica, contornos finos. Legenda só com quadradinhos de cor, sem texto.
Alta resolução, fundo branco.`,
    legend: 'Térreo · 2 pavimentos · 3 a 4 pavimentos · 5 ou mais',
    slots: [
      {
        label: 'altura do entorno',
        placeholder:
          'casas baixas na maior parte, prédios mais altos ao longo da avenida principal',
      },
    ],
  },
  {
    id: 'diag-06-populacao',
    title: '06 · Mapa de População (Densidade)',
    useFor:
      'Onde mora mais gente. Justifica o público do projeto e a demanda pelo equipamento que você está propondo.',
    inputLabel: 'Envie: o Mapa Base',
    text: `Use a imagem enviada (seu Mapa Base de Diagnóstico) como única referência.
Mantenha exatamente o mesmo recorte circular, o mesmo traçado e o terreno em terracota #B4552D no mesmo lugar.
OBJETIVO
Transformar o mapa base em um MAPA DE DENSIDADE POPULACIONAL.
REPRESENTAÇÃO
- Manchas translúcidas em degradê de rosa sobre as quadras: rosa intenso onde há mais moradores (quadras com muitas edificações e prédios), rosa claro onde há menos
- Bordas das manchas suaves, como um mapa de calor
- Ruas em verde musgo e edificações em contorno fino visíveis por baixo
- Terreno em terracota #B4552D
ESTILO VISUAL
Mapa de calor delicado de prancha, transparências suaves, paleta rosa harmônica. Sem texto.
Alta resolução, fundo branco.`,
    legend: 'Alta densidade · Média · Baixa',
  },
  {
    id: 'diag-07-uso-do-solo',
    title: '07 · Mapa de Uso do Solo',
    useFor:
      'Para que serve cada edificação: moradia, comércio, instituição, serviço. Mostra a vocação do bairro e o que está faltando.',
    inputLabel: 'Envie: o Mapa Base',
    text: `Use a imagem enviada (seu Mapa Base de Diagnóstico) como única referência.
Mantenha exatamente o mesmo recorte circular, o mesmo traçado e o terreno em terracota #B4552D no mesmo lugar.
OBJETIVO
Transformar o mapa base em um MAPA DE USO DO SOLO.
REPRESENTAÇÃO
- Edificações preenchidas por uso: rosa claro para residencial (maioria), magenta para comercial (concentrado ao longo da avenida), lilás para institucional (escolas, saúde), cinza médio para serviços e galpões
- Praças e áreas verdes em verde musgo suave com árvores
- Ruas em verde musgo
- Terreno em terracota #B4552D
ESTILO VISUAL
Mapa temático de prancha, cores chapadas e harmônicas, contornos finos. Legenda só com quadradinhos de cor, sem texto.
Alta resolução, fundo branco.`,
    legend: 'Residencial · Comercial · Institucional · Serviços · Áreas verdes',
  },
  {
    id: 'diag-08-vegetacao',
    title: '08 · Mapa de Vegetação e Áreas Verdes',
    useFor:
      'Árvores, praças, canteiros e áreas permeáveis. Base pra discutir conforto térmico, drenagem e conexões verdes.',
    inputLabel: 'Envie: o Mapa Base',
    text: `Use a imagem enviada (seu Mapa Base de Diagnóstico) como única referência.
Mantenha exatamente o mesmo recorte circular, o mesmo traçado e o terreno em terracota #B4552D no mesmo lugar.
OBJETIVO
Transformar o mapa base em um MAPA DE VEGETAÇÃO, destacando tudo o que é verde.
REPRESENTAÇÃO
- Edificações e quadras bem apagadas, em off-white e contorno quase invisível
- Árvores vistas de cima em verde escuro, com copas de tamanhos variados, mais visíveis que no mapa base
- Praças, canteiros e áreas permeáveis preenchidos em verde acinzentado
- Arborização das ruas em fileiras ao longo das avenidas
- Ruas em verde musgo, terreno em terracota #B4552D
ESTILO VISUAL
Mapa ambiental de prancha, o verde é o protagonista, todo o resto discreto. Sem texto.
Alta resolução, fundo branco.`,
    legend: 'Arborização · Praças · Áreas permeáveis',
  },
  {
    id: 'diag-09-fluxo-viario',
    title: '09 · Mapa de Fluxo e Congestionamento',
    useFor:
      'Por onde passa mais carro, onde trava e quais ruas são tranquilas. Define acesso de veículos, entrada de pedestres e ruído.',
    inputLabel: 'Envie: o Mapa Base',
    text: `Use a imagem enviada (seu Mapa Base de Diagnóstico) como única referência.
Mantenha exatamente o mesmo recorte circular, o mesmo traçado e o terreno em terracota #B4552D no mesmo lugar.
OBJETIVO
Transformar o mapa base em um MAPA DE FLUXO VIÁRIO E CONGESTIONAMENTO.
REPRESENTAÇÃO
- Cada rua recolorida pelo fluxo: vermelho para fluxo intenso (avenida principal e ruas que levam a ela), laranja para fluxo médio, amarelo para fluxo leve, verde musgo para ruas locais tranquilas
- Linhas com espessura proporcional ao fluxo
- Edificações em contorno fino cinza, árvores em verde
- Terreno em terracota #B4552D
ESTILO VISUAL
Mapa viário de prancha, leitura imediata pelo semáforo de cores, traço limpo. Sem texto.
Alta resolução, fundo branco.`,
    legend: 'Fluxo intenso · Médio · Leve · Local',
  },
]
