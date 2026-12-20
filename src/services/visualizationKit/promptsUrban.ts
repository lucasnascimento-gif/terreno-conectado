/* Kit de Visualização do Terreno — Passo 3: extras de prancha (guia), prompts de
   rua/volumetria (Urban Render) e biblioteca de mapas humanizados, agrupados.
   Adaptação autorizada: acento do terreno "vinho (bordô)" → "terracota #B4552D". */

import type { PromptTemplate } from './promptsBase'
import { BIBLIOTECA_GROUPS } from './promptsBiblioteca'

export interface PromptGroup {
  id: string
  title: string
  description: string
  prompts: PromptTemplate[]
}

/* ------------------------------------------------------------
   Bloco A — Extras do Guia de Mapas de Diagnóstico (3)
   ------------------------------------------------------------ */
export const EXTRAS_GUIA_GROUPS: PromptGroup[] = [
  {
    id: 'extras-guia',
    title: 'Extras de prancha (Guia de Mapas)',
    description:
      'As 3 versões especiais do mesmo recorte: a imagem de abertura da prancha, a maquete em volume e o diagrama de camadas que mais chama atenção na banca.',
    prompts: [
      {
        id: 'extra-mapa-circular-humanizado',
        title: 'Mapa Urbano Circular Humanizado',
        useFor: 'Capa da prancha ou mapa de situação.',
        inputLabel: 'Envie: o Mapa Base ou o print',
        text: `Use a imagem enviada (print do Google Maps, Google Earth, OpenStreetMap ou base cadastral) como única referência cartográfica.
Preserve 100% do traçado urbano original: ruas, quadras, lotes, praças, rios e edificações devem permanecer exatamente na mesma posição, forma e escala. Não inventar, apagar, desviar ou simplificar nenhuma rua ou quadra.
OBJETIVO
Transformar a base em um MAPA URBANO CIRCULAR HUMANIZADO, com aparência de colagem arquitetônica contemporânea, pronto para prancha de TCC, ateliê ou concurso.
ENQUADRAMENTO
- Recortar o mapa em um círculo perfeito, centralizado no terreno ou no centro da imagem
- Tudo fora do círculo fica em branco
- Contorno do círculo em linha fina tracejada cinza
REPRESENTAÇÃO GRÁFICA
- Quadras em cinza claro quente, edificações em cinza um tom mais escuro com sombra curta e suave
- Ruas em branco, avenidas um pouco mais largas, sem nomes
- Praças e áreas verdes com vegetação ilustrada em aquarela: copas de árvores vistas de cima, gramado com textura leve
- Água em azul acinzentado com textura aquarelada suave
- Terreno do projeto destacado com contorno espesso em cor de acento (terracota #B4552D)
ELEMENTOS DE PRANCHA
- Norte minimalista fora do círculo, no canto superior direito
- Escala gráfica simples
- Legenda pequena no canto inferior com: edificações, áreas verdes, água, terreno
ESTILO VISUAL
Colagem arquitetônica delicada, linhas finas, paleta neutra com verdes naturais, acabamento de revista de arquitetura. Fundo branco.
Alta resolução, pronto para prancha A1.`,
      },
      {
        id: 'extra-maquete-isometrica-circular',
        title: 'Maquete Isométrica Circular',
        useFor: 'Abertura da prancha e base pra diagramas em volume.',
        inputLabel: 'Envie: o Mapa Base ou o print',
        text: `Use a imagem enviada (print do Google Maps, satélite ou o Mapa Urbano Circular Humanizado) como única referência.
Preserve 100% do traçado urbano: ruas, quadras e a posição de cada edificação devem ficar exatamente onde estão na imagem. Não inventar quarteirões nem mover ruas.
OBJETIVO
Transformar o mapa em uma MAQUETE URBANA ISOMÉTRICA em base redonda, como uma fatia circular da cidade apoiada sobre a mesa.
REPRESENTAÇÃO
- Vista isométrica a 30 graus, base circular com espessura visível (como um disco de maquete), borda lateral em bege claro
- Edificações extrudadas como volumes brancos e cinza claro, alturas coerentes com o tipo de prédio visto na imagem (casas baixas, prédios mais altos onde houver)
- Ruas em cinza claro com calçadas marcadas
- Árvores em volume simples e verde suave nas praças e calçadas
- Terreno do projeto destacado em cor de acento (terracota #B4552D)
ESTILO VISUAL
Maquete digital limpa e minimalista, luz de fim de tarde suave, sombras curtas, fundo branco infinito.
Esta imagem será a base para os diagramas: manter cores neutras e leitura clara.
Alta resolução.`,
      },
      {
        id: 'extra-camadas-explodidas',
        title: 'Camadas Urbanas Explodidas',
        useFor: 'Síntese do diagnóstico, no centro ou no topo da prancha.',
        inputLabel: 'Envie: a Maquete Isométrica',
        text: `Use a imagem enviada (print do mapa ou a Maquete Isométrica Circular) como única referência.
Preserve 100% do traçado de ruas, quadras e edificações em todas as camadas.
OBJETIVO
Gerar um DIAGRAMA AXONOMÉTRICO EXPLODIDO do recorte urbano, com as camadas da cidade flutuando umas sobre as outras.
CAMADAS (de baixo para cima)
- Topografia e água
- Sistema viário (ruas em cinza, avenidas destacadas)
- Áreas verdes e arborização
- Edificações em volume
- Equipamentos e pontos de interesse (ícones simples)
REPRESENTAÇÃO
- Todas as camadas no mesmo recorte circular, empilhadas em vista axonométrica com espaço entre elas
- Linhas verticais finas e tracejadas ligando os cantos das camadas
- Cada camada com uma cor própria, suave e harmônica
- Nome de cada camada em tipografia sans serif pequena, ao lado
ESTILO VISUAL
Diagrama de concurso, limpo, fundo branco, sombras suaves, linhas finas.
Alta resolução.`,
      },
    ],
  },
]

/* ------------------------------------------------------------
   Bloco B — Urban Render Prompts (14): rua, quadra e volumetria
   ------------------------------------------------------------ */
export const URBAN_RENDER_GROUPS: PromptGroup[] = [
  {
    id: 'ur-maquetes',
    title: 'Maquetes isométricas',
    description:
      'Imagens principais de prancha de urbanismo e implantação a partir da vista 3D do modelo.',
    prompts: [
      {
        id: 'ur-01-maquete-isometrica',
        title: '01 · Maquete isométrica humanizada (dia)',
        useFor: 'Imagem principal da prancha de urbanismo ou de implantação.',
        inputLabel: 'Envie: print 3D em vista aérea (SketchUp, Revit, Archicad ou Google Earth 3D)',
        text: `Transforme este modelo de rua em uma maquete isométrica humanizada para apresentação arquitetônica.
Use a imagem enviada como única referência. Preserve 100% da configuração urbana: traçado e largura das vias e calçadas, esquinas, quadras e lotes, posição, altura, volumetria e alinhamento de todos os edifícios e o ângulo da câmera. Não acrescente nem remova edifícios, não mude a forma das quadras e não reposicione nada.
Aplique materiais realistas e suaves nas fachadas (reboco claro, concreto, vidro, madeira), asfalto com faixa de pedestres, calçadas em piso intertravado com meio-fio, árvores de copa média ao longo das calçadas, canteiros, bancos, postes, bicicletas, poucos carros e pessoas em escala caminhando.
Luz natural de fim de manhã com sombras suaves projetadas. Fundo branco limpo ao redor da quadra, com a base do terreno recortada como uma maquete.
Estética de prancha de concurso: cores naturais, levemente dessaturadas, nitidez alta.
Sem textos, letras ou logotipos na imagem.`,
      },
      {
        id: 'ur-02-maquete-fisica-branca',
        title: '02 · Maquete física branca (fotografia de estudo)',
        useFor: 'Diagrama de volumetria e estudo de massa com cara de ateliê.',
        inputLabel: 'Envie: print 3D em vista aérea',
        text: `Transforme este modelo em uma fotografia de maquete física de estudo arquitetônico.
Use a imagem enviada como única referência. Preserve 100% da configuração urbana: traçado e largura das vias e calçadas, esquinas, quadras e lotes, posição, altura, volumetria e alinhamento de todos os edifícios e o ângulo da câmera. Não acrescente nem remova edifícios, não mude a forma das quadras e não reposicione nada.
Edifícios em papel paraná branco com arestas bem cortadas, ruas e calçadas em cinza muito claro, árvores em esferas de feltro verde-oliva sobre hastes finas, pessoas em miniatura brancas em escala.
Fotografia de estúdio com luz lateral suave vinda da esquerda, sombras macias, leve profundidade de campo e fundo cinza claro liso.
Sem textos, letras ou logotipos na imagem.`,
      },
      {
        id: 'ur-03-cena-noturna',
        title: '03 · Cena noturna com iluminação urbana',
        useFor: 'Mostrar a vida noturna da rua e o projeto de iluminação pública.',
        inputLabel: 'Envie: print 3D em vista aérea',
        text: `Transforme esta cena em uma maquete isométrica noturna e realista.
Use a imagem enviada como única referência. Preserve 100% da configuração urbana: traçado e largura das vias e calçadas, esquinas, quadras e lotes, posição, altura, volumetria e alinhamento de todos os edifícios e o ângulo da câmera. Não acrescente nem remova edifícios, não mude a forma das quadras e não reposicione nada.
Hora azul com céu azul profundo ao fundo, iluminação pública quente nos postes formando círculos de luz nas calçadas, janelas acesas com tons de luz quente variados, vitrines iluminadas no térreo, faróis e lanternas dos carros, reflexos suaves no asfalto levemente molhado e pessoas caminhando.
Contraste equilibrado: sem estourar o brilho e sem perder a leitura dos volumes.
Sem textos, letras ou logotipos na imagem.`,
      },
      {
        id: 'ur-04-aquarela-nanquim',
        title: '04 · Isométrica em aquarela e nanquim',
        useFor: 'Imagem conceitual e capa de caderno de projeto.',
        inputLabel: 'Envie: print 3D em vista aérea',
        text: `Transforme esta cena em uma ilustração isométrica em aquarela com contorno a nanquim.
Use a imagem enviada como única referência. Preserve 100% da configuração urbana: traçado e largura das vias e calçadas, esquinas, quadras e lotes, posição, altura, volumetria e alinhamento de todos os edifícios e o ângulo da câmera. Não acrescente nem remova edifícios, não mude a forma das quadras e não reposicione nada.
Linhas finas de nanquim preto em todas as arestas, aguadas suaves e transparentes de aquarela (tons de areia, terracota, verde-sálvia e azul acinzentado), árvores com manchas soltas, pessoas e carros em traço simples, papel de aquarela com textura visível e bordas da pintura se dissolvendo no branco.
Aspecto de desenho feito à mão por arquiteto, delicado e editorial.
Sem textos, letras ou logotipos na imagem.`,
      },
    ],
  },
  {
    id: 'ur-diagramas-3d',
    title: 'Diagramas urbanos em 3D',
    description: 'Análises do diagnóstico (fluxos e usos do solo) em cima da própria maquete.',
    prompts: [
      {
        id: 'ur-05-mobilidade-isometrico',
        title: '05 · Diagrama de mobilidade isométrico',
        useFor: 'Análise de fluxos no diagnóstico ou na proposta.',
        inputLabel: 'Envie: print 3D em vista aérea',
        text: `Converta esta cena em um diagrama isométrico de mobilidade urbana em estilo gráfico.
Use a imagem enviada como única referência. Preserve 100% da configuração urbana: traçado e largura das vias e calçadas, esquinas, quadras e lotes, posição, altura, volumetria e alinhamento de todos os edifícios e o ângulo da câmera. Não acrescente nem remova edifícios, não mude a forma das quadras e não reposicione nada.
Edifícios em volumes brancos e cinza claro sem textura, chão em cinza claro, árvores em esferas verdes simples.
Sobre as vias desenhe fluxos com setas contínuas, grossas e coloridas: pedestres em laranja nas calçadas e travessias, ciclistas em verde, carros em cinza escuro na pista e ônibus em azul. Marque pontos de ônibus e faixas de pedestres com ícones simples.
Visual limpo de diagrama de concurso, cores chapadas e sombras leves.
Sem textos na imagem: a legenda você monta depois na prancha.`,
      },
      {
        id: 'ur-06-usos-do-solo-isometrico',
        title: '06 · Diagrama de usos do solo isométrico',
        useFor: 'Mapa de usos do diagnóstico urbano em 3D.',
        inputLabel: 'Envie: print 3D em vista aérea',
        text: `Converta esta cena em um diagrama isométrico de usos do solo.
Use a imagem enviada como única referência. Preserve 100% da configuração urbana: traçado e largura das vias e calçadas, esquinas, quadras e lotes, posição, altura, volumetria e alinhamento de todos os edifícios e o ângulo da câmera. Não acrescente nem remova edifícios, não mude a forma das quadras e não reposicione nada.
Pinte cada edifício conforme o uso, em cores chapadas e suaves: comercial em terracota, residencial em amarelo claro, uso misto em laranja, institucional em azul, áreas verdes em verde e vazios urbanos em cinza claro.
Distribuição dos usos: {{descrição}}.
Ruas em cinza muito claro, sombras leves, sem texturas realistas.
Sem textos na imagem: a legenda você monta depois na prancha.`,
        slots: [
          {
            label: 'descrição',
            placeholder:
              'Ex.: térreo comercial nos prédios voltados para a rua principal, prédios altos residenciais, prédio da esquina institucional',
          },
        ],
      },
    ],
  },
  {
    id: 'ur-planta-3d',
    title: 'Da planta ao 3D',
    description:
      'Quando você só tem a planta (CAD ou print do mapa) e precisa de uma vista 3D ou de uma implantação humanizada.',
    prompts: [
      {
        id: 'ur-07-planta-maquete',
        title: '07 · Planta de quadra → maquete isométrica',
        useFor: 'Quando você só tem a planta (CAD ou print do mapa) e precisa de uma vista 3D.',
        inputLabel: 'Envie: planta de quadra (CAD ou print de mapa)',
        text: `Use a planta de quadra enviada (vista de cima) como base geométrica obrigatória e gere uma maquete 3D humanizada em vista isométrica: câmera elevada a 45 graus olhando a quadra a partir de um dos cantos, mostrando as fachadas e os telhados em volume. Não entregue vista de cima.
Mantenha exatamente o traçado das ruas, a largura das calçadas, a forma das quadras e a divisão dos lotes. Cada edifício desenhado na planta vira um volume com altura plausível entre {{pavimentos}} pavimentos, no mesmo contorno e posição. Lotes vazios continuam vazios. Não crie ruas nem lotes novos.
Fachadas simples em tons claros com janelas, árvores nas calçadas, faixas de pedestres, alguns carros e pessoas em escala, luz de dia com sombras suaves e fundo branco ao redor da maquete.
Sem textos, letras ou logotipos na imagem.`,
        slots: [{ label: 'pavimentos', placeholder: '2 e 6' }],
      },
      {
        id: 'ur-08-planta-humanizada',
        title: '08 · Planta de rua humanizada (vista de cima)',
        useFor: 'Implantação humanizada para a prancha de situação.',
        inputLabel: 'Envie: planta de quadra (CAD ou print de mapa)',
        text: `Humanize esta planta de quadra vista de cima.
Mantenha exatamente o traçado das ruas, calçadas, quadras e lotes, na mesma escala e enquadramento. Não crie nem remova nada.
Aplique: asfalto em cinza grafite com faixas de pedestres brancas, calçadas em bege claro, copas de árvores vistas de cima com sombra projetada suave, gramados nos recuos, telhados em tons neutros (cinza, terracota apagado e branco), alguns carros e pessoas vistos de cima.
Estilo de planta humanizada editorial, cores suaves, sombras a 45 graus, fundo branco.
Sem textos, letras ou logotipos na imagem.`,
      },
    ],
  },
  {
    id: 'ur-fluxos',
    title: 'Fluxos e morfologia em planta',
    description: 'Mapas 2D de mobilidade e figura-fundo para o diagnóstico.',
    prompts: [
      {
        id: 'ur-09-fluxos-planta',
        title: '09 · Diagrama de fluxos em planta',
        useFor: 'Mapa de mobilidade 2D para o diagnóstico.',
        inputLabel: 'Envie: planta de quadra',
        text: `Transforme esta planta de quadra em um diagrama gráfico de fluxos urbanos, em vista de cima.
Mantenha exatamente o traçado das ruas, quadras e lotes.
Quadras e edifícios em cinza claro chapado, fundo branco. Sobre as vias, setas grossas e contínuas: veículos em cinza escuro com o sentido da via, ônibus em azul, ciclistas em verde e pedestres em laranja, com travessias destacadas e círculos marcando os cruzamentos de maior conflito.
Estilo minimalista de diagrama de concurso, linhas limpas.
Sem textos na imagem: a legenda você monta depois na prancha.`,
      },
      {
        id: 'ur-10-figura-fundo',
        title: '10 · Mapa de cheios e vazios (figura-fundo)',
        useFor: 'Leitura da morfologia urbana no diagnóstico.',
        inputLabel: 'Envie: planta de quadra',
        text: `Transforme esta planta em um mapa de cheios e vazios (figura-fundo).
Mantenha exatamente a forma e a posição de todos os edifícios, quadras, ruas e lotes.
Edifícios construídos em preto sólido, todo o espaço livre (ruas, calçadas, quintais, lotes vazios) em branco, áreas verdes em verde-oliva suave. Sem sombras, sem texturas, contornos nítidos.
Aspecto de mapa morfológico clássico, alto contraste.
Sem textos, letras ou logotipos na imagem.`,
      },
    ],
  },
  {
    id: 'ur-pedestre',
    title: 'Na altura do pedestre',
    description: 'Imagens de ambiência e proposta na escala de quem caminha pela rua.',
    prompts: [
      {
        id: 'ur-11-rua-realista',
        title: '11 · Rua realista ao entardecer',
        useFor: 'Imagem de ambiência da proposta na altura de quem caminha.',
        inputLabel: 'Envie: print do modelo 3D na altura dos olhos',
        text: `Transforme este print do modelo em uma fotografia arquitetônica realista da rua ao entardecer.
Use a imagem enviada como única referência. Preserve 100% da configuração urbana: traçado e largura das vias e calçadas, esquinas, quadras e lotes, posição, altura, volumetria e alinhamento de todos os edifícios e o ângulo da câmera. Não acrescente nem remova edifícios, não mude a forma das quadras e não reposicione nada.
Luz dourada baixa vinda do fim da rua, sombras longas, céu com nuvens leves em tons quentes.
Materiais realistas nas fachadas, asfalto com leve desgaste, calçadas com piso e meio-fio, árvores com folhagem iluminada por trás, pessoas caminhando e conversando em escala natural, algumas bicicletas e poucos carros.
Câmera na altura dos olhos, lente de 24 mm, verticais retas.
Sem textos, letras, placas legíveis ou logotipos na imagem.`,
      },
      {
        id: 'ur-12-colagem-editorial',
        title: '12 · Colagem urbana editorial',
        useFor: 'Imagem-conceito da prancha, com a linguagem de colagem dos concursos.',
        inputLabel: 'Envie: print do modelo 3D na altura dos olhos',
        text: `Transforme esta vista da rua em uma colagem arquitetônica editorial.
Use a imagem enviada como única referência. Preserve 100% da configuração urbana: traçado e largura das vias e calçadas, esquinas, quadras e lotes, posição, altura, volumetria e alinhamento de todos os edifícios e o ângulo da câmera. Não acrescente nem remova edifícios, não mude a forma das quadras e não reposicione nada.
Fachadas em cores pastel chapadas (rosa antigo, areia, verde-sálvia) com leve granulado de papel, céu em gradiente suave com textura de papel, árvores recortadas com bordas nítidas, pessoas fotográficas recortadas em escala realizando atividades (caminhar, andar de bicicleta, sentar no banco), sombras duras e simples no chão.
Aspecto de colagem feita à mão para concurso de arquitetura, composição equilibrada.
Sem textos, letras ou logotipos na imagem.`,
      },
      {
        id: 'ur-13-requalificacao',
        title: '13 · Proposta de requalificação (sem mexer nos prédios)',
        useFor: 'Mostrar a proposta para a rua mantendo o entorno existente.',
        inputLabel: 'Envie: print do modelo 3D na altura dos olhos',
        text: `Use esta vista da rua como base e mostre uma proposta de requalificação apenas do espaço da rua.
Os edifícios devem permanecer 100% iguais: mesma forma, altura, aberturas, cores e posição, e o mesmo ângulo de câmera.
Altere somente o chão e o mobiliário: calçadas alargadas com piso drenante claro, {{elemento cicloviário}}, faixa elevada de pedestres, mais árvores de grande porte com canteiros, bancos de madeira, iluminação para pedestres e pessoas usando o espaço.
Fotografia realista de dia nublado claro, câmera na altura dos olhos.
Sem textos, letras ou logotipos na imagem.`,
        slots: [{ label: 'elemento cicloviário', placeholder: 'ciclovia vermelha de um lado' }],
      },
    ],
  },
  {
    id: 'ur-corte',
    title: 'Corte viário',
    description: 'Seção transversal da rua para mostrar faixas, larguras e mobiliário.',
    prompts: [
      {
        id: 'ur-14-corte-viario',
        title: '14 · Corte viário humanizado',
        useFor: 'Seção da rua atual ou proposta, para mostrar faixas e larguras.',
        inputLabel: 'Envie: corte viário (seção do CAD)',
        text: `Humanize este corte viário (seção transversal da rua).
Mantenha exatamente as larguras, níveis e posição de calçadas, pista, canteiros e fachadas desenhados. Não altere a geometria.
Adicione em escala: pedestres caminhando e parados, um ciclista, um carro e um ônibus em perfil, árvores de copa média nas calçadas, poste de iluminação e banco.
Estilo gráfico de corte humanizado: fundo branco, cortes em cinza escuro, elementos com cores suaves e chapadas (verde-sálvia, areia, terracota), pessoas em silhueta clara, sombras leves.
Sem textos, cotas ou letras na imagem: as cotas você coloca depois no CAD ou na prancha.`,
      },
    ],
  },
]

/* ------------------------------------------------------------
   Passo 3 completo: extras + urban render + biblioteca (23)
   ------------------------------------------------------------ */
export const STEP3_GROUPS: PromptGroup[] = [
  ...URBAN_RENDER_GROUPS,
  ...EXTRAS_GUIA_GROUPS,
  ...BIBLIOTECA_GROUPS,
]
