/* Kit de Visualização do Terreno — Passo 3 (bloco C): Biblioteca de Mapas
   Humanizados — 23 prompts extras, verbatim do PDF. Onde o original marca
   [colchetes] existem slots editáveis; "vinho (bordô)" do terreno vira
   "terracota #B4552D" (adaptação de marca aprovada). */

import type { PromptGroup } from './promptsUrban'
import type { PromptTemplate } from './promptsBase'

const p = (t: PromptTemplate): PromptTemplate => t

export const BIBLIOTECA_GROUPS: PromptGroup[] = [
  {
    id: 'bib-base',
    title: 'Biblioteca · Mapas base',
    description:
      'Maquetes e mapas de base em paletas humanizadas. Envie o print do Google Maps (ou o Mapa Urbano Circular Humanizado nos diagramas).',
    prompts: [
      p({
        id: 'bib-01-maquete-quadrada',
        title: '01 · Maquete Isométrica Quadrada',
        useFor: 'Bloco recortado da cidade em 3D, base para os diagramas.',
        inputLabel: 'Envie: print do Google Maps, satélite ou base cadastral',
        text: `Use a imagem enviada (print do Google Maps, satélite ou base cadastral) como única referência.
Preserve 100% do traçado urbano: ruas, quadras e edificações na mesma posição, forma e escala. Não inventar nem remover nada.
OBJETIVO
Transformar o recorte em uma MAQUETE URBANA ISOMÉTRICA em base quadrada, como um bloco recortado da cidade.
REPRESENTAÇÃO
- Vista isométrica a 30 graus, base quadrada com espessura visível e face lateral mostrando o solo em camada única bege
- Edificações em volumes brancos com arestas finas, alturas coerentes com a imagem
- Ruas em cinza claro, calçadas em cinza mais claro, árvores em volume simples verde suave
- Terreno do projeto em cor de acento (terracota #B4552D)
ESTILO VISUAL
Maquete digital clean, sombra projetada suave na mesa, fundo branco, sem texto dentro da maquete.
Alta resolução, pronto para servir de base aos diagramas.`,
      }),
      p({
        id: 'bib-02-diagramatico-degrade',
        title: '02 · Mapa Diagramático com Degradê',
        useFor: 'Intensidade de um tema a partir do terreno (proximidade, densidade, ruído…).',
        inputLabel: 'Envie: print do mapa ou o Mapa Urbano Circular Humanizado',
        text: `Use a imagem enviada (print do mapa ou o Mapa Urbano Circular Humanizado) como única referência.
Preserve 100% do traçado de ruas, quadras e edificações.
OBJETIVO
Gerar um MAPA DIAGRAMÁTICO com degradê de cor que mostre a intensidade de um tema a partir do terreno. Tema padrão: proximidade do terreno. Se eu escrever outro tema (densidade, ruído, fluxo de pessoas, valor do solo), usar o tema que eu escrever.
REPRESENTAÇÃO GRÁFICA
- Recorte circular, fundo branco fora do círculo
- Edificações preenchidas por um degradê suave de uma única família de cor: mais intensa perto do terreno (ou onde o tema for mais forte) e clareando até quase branco nas bordas
- Ruas em branco, contorno fino nas quadras
- Anéis concêntricos finos e tracejados a cada 100 m a partir do terreno
- Terreno com contorno espesso em preto
ELEMENTOS DE PRANCHA
- Barra de legenda em degradê (do mais fraco ao mais forte)
- Norte e escala gráfica
ESTILO VISUAL
Diagrama editorial, plano, sem sombras, paleta em degradê de laranja queimado para creme.
Alta resolução.`,
      }),
      p({
        id: 'bib-03-mobilidade-circular',
        title: '03 · Mapa de Mobilidade Circular Humanizado',
        useFor: 'Transporte e mobilidade no recorte circular humanizado.',
        inputLabel: 'Envie: print do Google Maps ou o Mapa Urbano Circular Humanizado',
        text: `Use a imagem enviada (print do Google Maps ou o Mapa Urbano Circular Humanizado) como única referência.
Preserve 100% do traçado viário e das quadras. Não criar vias novas nem mudar o desenho das existentes.
OBJETIVO
Gerar um MAPA DE MOBILIDADE E TRANSPORTE em recorte circular humanizado.
ANÁLISE
Se eu informar as linhas de ônibus, ciclovias e pontos no texto, seguir exatamente o que eu informar. Se não informar, marcar como hipótese visual: avenidas principais com transporte coletivo, ruas largas com ciclofaixa e pontos de ônibus a cada 300 m nas avenidas.
REPRESENTAÇÃO GRÁFICA
- Base do mapa em cinza bem claro, edificações quase brancas, vegetação em verde suave aquarelado
- Linhas de ônibus em faixas coloridas grossas e arredondadas, uma cor por linha
- Ciclovias em verde vivo tracejado
- Pontos de ônibus em ícone circular pequeno
- Rotas a pé principais em pontilhado fino
- Terreno do projeto em cor de acento (terracota #B4552D)
ELEMENTOS DE PRANCHA
- Legenda com cada modo de transporte, norte e escala gráfica
ESTILO VISUAL
Mapa humanizado, limpo, mistura de diagrama de metrô com colagem arquitetônica. Fundo branco.
Alta resolução.`,
      }),
    ],
  },
  {
    id: 'bib-paletas',
    title: 'Biblioteca · Paletas humanizadas',
    description:
      'O mesmo mapa circular humanizado em 4 paletas — escolha a que combina com a prancha.',
    prompts: [
      p({
        id: 'bib-04-rosa-pastel',
        title: '04 · Mapa Circular Humanizado Rosa Pastel',
        useFor: 'Versão delicada e editorial do mapa humanizado.',
        inputLabel: 'Envie: print do Google Maps, satélite ou base cadastral',
        text: `Use a imagem enviada (print do Google Maps, satélite ou base cadastral) como única referência cartográfica.
Preserve 100% do traçado urbano original: ruas, quadras, lotes, edificações, praças e água na mesma posição, forma e escala. Não inventar nem remover nada.
OBJETIVO
Transformar a base em um MAPA URBANO CIRCULAR HUMANIZADO na paleta ROSA PASTEL.
PALETA
- Edificações em rosa pastel chapado, com contorno fino rosa mais escuro
- Ruas em branco, quadras em off-white
- Vegetação em verde sálvia aquarelado
- Água em azul bebê suave
- Terreno do projeto em terracota #B4552D
REPRESENTAÇÃO
- Recorte em círculo perfeito, contorno tracejado fino, fundo branco
- Árvores ilustradas vistas de cima nas praças e calçadas
- Norte minimalista e legenda pequena fora do círculo
ESTILO VISUAL
Delicado, editorial, colagem arquitetônica feminina e moderna. Alta resolução.`,
      }),
      p({
        id: 'bib-05-verde-oliva',
        title: '05 · Mapa Circular Humanizado Verde Oliva',
        useFor: 'Versão natural e sóbria do mapa humanizado.',
        inputLabel: 'Envie: print do Google Maps, satélite ou base cadastral',
        text: `Use a imagem enviada (print do Google Maps, satélite ou base cadastral) como única referência cartográfica.
Preserve 100% do traçado urbano original: ruas, quadras, lotes, edificações, praças e água na mesma posição, forma e escala. Não inventar nem remover nada.
OBJETIVO
Transformar a base em um MAPA URBANO CIRCULAR HUMANIZADO na paleta VERDE OLIVA.
PALETA
- Edificações em verde oliva claro chapado, com contorno fino oliva escuro
- Ruas em creme claro, quadras em bege muito suave
- Vegetação em verde musgo aquarelado com copas ilustradas
- Água em azul petróleo suave
- Terreno do projeto em terracota #B4552D
REPRESENTAÇÃO
- Recorte em círculo perfeito, contorno tracejado fino, fundo branco
- Norte minimalista e legenda pequena fora do círculo
ESTILO VISUAL
Natural, sóbrio, colagem arquitetônica com textura leve de papel. Alta resolução.`,
      }),
      p({
        id: 'bib-06-amarelo-pastel',
        title: '06 · Mapa Circular Humanizado Amarelo Pastel',
        useFor: 'Versão luminosa e alegre do mapa humanizado.',
        inputLabel: 'Envie: print do Google Maps, satélite ou base cadastral',
        text: `Use a imagem enviada (print do Google Maps, satélite ou base cadastral) como única referência cartográfica.
Preserve 100% do traçado urbano original: ruas, quadras, lotes, edificações, praças e água na mesma posição, forma e escala. Não inventar nem remover nada.
OBJETIVO
Transformar a base em um MAPA URBANO CIRCULAR HUMANIZADO na paleta AMARELO PASTEL.
PALETA
- Edificações em amarelo pastel chapado, com contorno fino mostarda
- Ruas em branco, quadras em cinza muito claro
- Vegetação em verde folha aquarelado
- Água em azul claro
- Terreno do projeto em laranja queimado
REPRESENTAÇÃO
- Recorte em círculo perfeito, contorno tracejado fino, fundo branco
- Norte minimalista e legenda pequena fora do círculo
ESTILO VISUAL
Luminoso, alegre e limpo, colagem arquitetônica com cara de verão. Alta resolução.`,
      }),
      p({
        id: 'bib-07-vinho-bordo',
        title: '07 · Mapa Circular Humanizado Vinho Bordô',
        useFor: 'Versão elegante e contrastada do mapa humanizado.',
        inputLabel: 'Envie: print do Google Maps, satélite ou base cadastral',
        text: `Use a imagem enviada (print do Google Maps, satélite ou base cadastral) como única referência cartográfica.
Preserve 100% do traçado urbano original: ruas, quadras, lotes, edificações, praças e água na mesma posição, forma e escala. Não inventar nem remover nada.
OBJETIVO
Transformar a base em um MAPA URBANO CIRCULAR HUMANIZADO na paleta VINHO BORDÔ.
PALETA
- Edificações em vinho bordô chapado, sem contorno
- Ruas em off-white, quadras em rosa muito claro
- Vegetação em verde oliva claro aquarelado
- Água em azul acinzentado
- Terreno do projeto em terracota #B4552D
REPRESENTAÇÃO
- Recorte em círculo perfeito, contorno tracejado fino, fundo branco
- Norte minimalista e legenda pequena fora do círculo
ESTILO VISUAL
Elegante, contrastado, editorial, colagem arquitetônica de concurso. Alta resolução.`,
      }),
    ],
  },
  {
    id: 'bib-maquete',
    title: 'Biblioteca · Diagramas sobre a maquete',
    description:
      'Diagramas em 3D em cima da Maquete Isométrica Circular (ou Quadrada) que você gerou.',
    prompts: [
      p({
        id: 'bib-08-hierarquia-viaria-maquete',
        title: '08 · Hierarquia Viária na Maquete',
        useFor: 'Classificar as vias pela largura e continuidade, pintando sobre a maquete.',
        inputLabel: 'Envie: a Maquete Isométrica Circular ou Quadrada que você gerou',
        text: `Use a imagem enviada (a Maquete Isométrica Circular ou Quadrada que você gerou) como única referência.
Preserve 100% da maquete: ângulo, base, volumes, ruas e árvores devem ficar idênticos. Só pintar por cima.
OBJETIVO
Transformar a maquete em um DIAGRAMA DE HIERARQUIA VIÁRIA em 3D.
ANÁLISE
Classificar as vias pela largura e continuidade vistas na maquete. Se eu informar a classificação oficial, seguir exatamente o que eu informar.
REPRESENTAÇÃO
- Vias arteriais pintadas em vermelho, coletoras em laranja, locais em amarelo claro
- Edificações mantidas em branco e cinza claro, para as vias se destacarem
- Setas finas indicando os principais fluxos nas arteriais
- Legenda pequena ao lado da maquete com as 3 categorias
ESTILO VISUAL
Diagrama de análise urbana limpo, cores chapadas e vivas sobre maquete neutra, fundo branco. Alta resolução.`,
      }),
      p({
        id: 'bib-09-cheios-vazios-maquete',
        title: '09 · Cheios e Vazios na Maquete',
        useFor: 'Densidade e leitura imediata de cheios e vazios em 3D.',
        inputLabel: 'Envie: a Maquete Isométrica que você gerou',
        text: `Use a imagem enviada (a Maquete Isométrica que você gerou) como única referência.
Preserve 100% da maquete: ângulo, base, volumes e ruas idênticos.
OBJETIVO
Transformar a maquete em um DIAGRAMA DE CHEIOS E VAZIOS em 3D.
REPRESENTAÇÃO
- Todas as edificações (cheios) em preto fosco ou grafite
- Espaços livres (ruas, praças, lotes vazios, quintais) em branco puro
- Árvores removidas ou em branco translúcido, para não poluir a leitura
- Terreno do projeto em cor de acento (terracota #B4552D)
- Legenda pequena: cheios, vazios, terreno
ESTILO VISUAL
Alto contraste, minimalista, leitura imediata de densidade, fundo branco. Alta resolução.`,
      }),
      p({
        id: 'bib-10-gabarito-maquete',
        title: '10 · Gabarito de Altura na Maquete',
        useFor: 'Faixas de altura em tons quentes sobre a maquete.',
        inputLabel: 'Envie: a Maquete Isométrica que você gerou',
        text: `Use a imagem enviada (a Maquete Isométrica que você gerou) como única referência.
Preserve 100% da maquete: ângulo, base, ruas, árvores e a altura de cada volume.
OBJETIVO
Transformar a maquete em um DIAGRAMA DE GABARITO DE ALTURA em 3D.
ANÁLISE
Classificar cada edificação pela altura do volume na maquete. Se eu informar os gabaritos, usar exatamente o que eu informar.
REPRESENTAÇÃO
- Térreo e 2 pavimentos em amarelo claro
- 3 a 4 pavimentos em laranja claro
- 5 a 8 pavimentos em laranja escuro
- Acima de 8 pavimentos em vermelho tijolo
- Ruas e base mantidas neutras, árvores em verde suave
- Legenda com as 4 faixas ao lado da maquete
ESTILO VISUAL
Maquete colorida por faixas, tons quentes e harmônicos, fundo branco. Alta resolução.`,
      }),
      p({
        id: 'bib-11-areas-verdes-maquete',
        title: '11 · Áreas Verdes e Permeabilidade na Maquete',
        useFor: 'Permeabilidade do solo e áreas verdes em 3D.',
        inputLabel: 'Envie: a Maquete Isométrica que você gerou',
        text: `Use a imagem enviada (a Maquete Isométrica que você gerou) como única referência.
Preserve 100% da maquete: ângulo, base, volumes e ruas idênticos.
OBJETIVO
Transformar a maquete em um DIAGRAMA DE ÁREAS VERDES E PERMEABILIDADE em 3D.
REPRESENTAÇÃO
- Edificações em branco translúcido
- Praças, parques e canteiros em verde intenso com árvores em volume destacadas
- Solo permeável (quintais, lotes vazios) em verde claro
- Superfícies impermeáveis (ruas e calçadas) em cinza médio
- Água em azul
- Legenda: arborização, área permeável, área impermeável, água
ESTILO VISUAL
Diagrama ambiental limpo, verdes vivos sobre base neutra, fundo branco. Alta resolução.`,
      }),
      p({
        id: 'bib-12-insolacao-maquete',
        title: '12 · Insolação e Ventos na Maquete',
        useFor: 'Condicionantes climáticas (sol e vento) sobre a maquete.',
        inputLabel: 'Envie: a Maquete Isométrica que você gerou',
        text: `Use a imagem enviada (a Maquete Isométrica que você gerou) como única referência.
Preserve 100% da maquete: ângulo, base, volumes, ruas e árvores idênticos.
OBJETIVO
Transformar a maquete em um DIAGRAMA DE CONDICIONANTES CLIMÁTICAS em 3D.
REPRESENTAÇÃO
- Arco da trajetória solar passando por cima da maquete, do leste ao oeste, em faixa amarela e laranja com brilho suave, com o sol desenhado no ponto mais alto
- Ventos predominantes em setas azuis curvas e translúcidas entrando pela direção que eu informar (padrão: sudeste)
- Sombras das edificações levemente reforçadas
- Pequena rosa dos ventos ao lado da maquete
- Edificações em branco, ruas neutras, árvores em verde suave
ESTILO VISUAL
Diagrama bioclimático de concurso, elegante, com efeitos de luz suaves, fundo branco. Alta resolução.`,
      }),
      p({
        id: 'bib-13-manchas',
        title: '13 · Manchas de Concentração no Mapa',
        useFor: 'Transformar círculos marcados por você (Canva/Paint) em manchas de mapa de calor.',
        inputLabel: 'Envie: o mapa com círculos marcados no Canva, no Paint ou à mão',
        text: `Use a imagem enviada como única referência. Ela é um mapa onde eu marquei círculos coloridos por cima (no Canva, no Paint ou à mão) indicando onde acontece algo: comércio, fluxo de pessoas, ruído, violência, eventos.
Preserve 100% do mapa embaixo das marcações: ruas, quadras, edificações e recorte.
OBJETIVO
Transformar as marcações em MANCHAS ORGÂNICAS DE CONCENTRAÇÃO, como um mapa de calor desenhado.
INTERPRETAÇÃO DAS MARCAÇÕES
- Cada círculo marca um ponto de concentração
- Círculos que se encostam ou se sobrepõem viram uma mancha só, contínua
- Cor das marcações define o tema e a intensidade: vermelho = alta, laranja = média, amarelo = baixa
- Não criar manchas onde eu não marquei
REPRESENTAÇÃO
- Manchas com bordas orgânicas e esfumadas, em degradê do centro (mais intenso) para fora (transparente)
- Cores translúcidas, deixando ver as ruas e quadras por baixo
- Mapa de fundo em cinza claro, vegetação em verde suave
- Legenda com as 3 intensidades fora do recorte
ESTILO VISUAL
Diagrama de análise urbana humanizado, aquarelado e suave, fundo branco. Alta resolução.`,
      }),
    ],
  },
  {
    id: 'bib-analise',
    title: 'Biblioteca · Mapas de análise',
    description:
      'Os mapas clássicos de análise urbana, no padrão de prancha de TCC e concurso. Envie o print ou o seu Mapa Base, com as informações que o prompt pedir escritas na mensagem.',
    prompts: [
      p({
        id: 'bib-14-situacao-localizacao',
        title: '14 · Mapa de Situação e Localização',
        useFor: 'Mapa profissional de situação, com raios de 300 m e 500 m.',
        inputLabel: 'Envie: print do Google Maps, Google Earth ou base cadastral',
        text: `Use a imagem enviada (print do Google Maps, Google Earth ou base cadastral) como única referência geográfica.
Preserve 100% do traçado urbano original: ruas, quadras, lotes, praças e corpos d'água devem permanecer exatamente na mesma posição, forma e escala. Não inventar, remover ou redesenhar ruas ou quadras.
OBJETIVO
Transformar a base em um MAPA DE SITUAÇÃO E LOCALIZAÇÃO profissional, no padrão de prancha de TCC e concurso de arquitetura.
REPRESENTAÇÃO GRÁFICA
- Fundo claro, quadras em cinza muito suave, ruas em branco
- Terreno do projeto destacado em cor de acento (terracota #B4552D), com contorno mais espesso
- Raio de 300 m e 500 m a partir do terreno em linha tracejada fina
- Nome das vias principais em tipografia sans serif pequena e discreta
- Pontos de referência próximos (praça, escola, avenida principal) marcados com ícone minimalista
- Áreas verdes em verde-oliva claro e água em azul acinzentado
ELEMENTOS DE PRANCHA
- Norte minimalista
- Escala gráfica
- Legenda organizada no canto, com: terreno, raio de abrangência, vias principais, áreas verdes
ESTILO VISUAL
Minimalista, editorial, técnico, linhas finas, leitura limpa. Inspirado em mapas de concursos internacionais e publicações do ArchDaily.
Alta resolução, pronto para prancha A1.`,
      }),
      p({
        id: 'bib-15-uso-ocupacao',
        title: '15 · Mapa de Uso e Ocupação do Solo',
        useFor: 'Uso de cada lote/edificação, no padrão de plano diretor.',
        inputLabel: 'Envie: print de satélite, Google Maps ou base cadastral',
        text: `Use a imagem enviada (print de satélite, Google Maps ou base cadastral) como única referência.
Preserve 100% do traçado urbano original: ruas, quadras, lotes e edificações devem permanecer na mesma posição, forma e escala. Não redesenhar nem simplificar o tecido urbano.
OBJETIVO
Transformar a base em um MAPA DE USO DO SOLO profissional para análise urbana de TCC ou projeto urbano.
ANÁLISE
Classificar cada lote ou edificação pelo uso aparente na imagem. Se eu informar os usos no texto, seguir exatamente o que eu informar e não deduzir.
Categorias:
- Residencial unifamiliar
- Residencial multifamiliar
- Comercial e serviços
- Uso misto
- Institucional (escolas, saúde, órgãos públicos)
- Industrial
- Áreas verdes e praças
- Lotes vazios
REPRESENTAÇÃO GRÁFICA
- Cada uso preenchido com uma cor chapada de uma paleta suave e harmônica (tons pastel dessaturados)
- Ruas em branco, contorno fino cinza nos lotes
- Terreno do projeto com contorno espesso em preto
ELEMENTOS DE PRANCHA
- Legenda com a cor de cada uso
- Norte e escala gráfica
ESTILO VISUAL
Plano, limpo, técnico, sem sombras nem texturas, aparência de mapa de plano diretor bem diagramado.
Alta resolução, pronto para prancha.`,
      }),
      p({
        id: 'bib-16-gabarito',
        title: '16 · Mapa de Gabarito (Altura das Edificações)',
        useFor: 'Altura por pavimentos, estimada pela sombra e tipologia.',
        inputLabel: 'Envie: satélite, Google Earth ou base cadastral',
        text: `Use a imagem enviada (satélite, Google Earth ou base cadastral) como única referência.
Preserve 100% do traçado de ruas, quadras e edificações. Não alterar posição, forma ou escala de nenhum elemento.
OBJETIVO
Gerar um MAPA DE GABARITO, classificando as edificações pelo número de pavimentos.
ANÁLISE
Estimar a altura pelo tamanho da sombra e pela tipologia visível na imagem. Se eu informar os gabaritos no texto, usar exatamente os valores informados.
Faixas:
- Térreo (1 pavimento)
- 2 pavimentos
- 3 a 4 pavimentos
- 5 a 8 pavimentos
- Acima de 8 pavimentos
- Lotes vazios
REPRESENTAÇÃO GRÁFICA
- Gradiente de uma única cor, do mais claro (térreo) ao mais escuro (acima de 8 pavimentos)
- Lotes vazios em branco com hachura fina
- Ruas em branco, terreno do projeto com contorno espesso em cor de acento
ELEMENTOS DE PRANCHA
- Legenda em escala de cor
- Norte e escala gráfica
ESTILO VISUAL
Minimalista, monocromático, técnico e elegante, padrão de análise urbana acadêmica.
Alta resolução.`,
      }),
      p({
        id: 'bib-17-hierarquia-viaria',
        title: '17 · Mapa de Hierarquia Viária',
        useFor: 'Arterial, coletora, local, calçadão e ciclovia.',
        inputLabel: 'Envie: Google Maps, satélite ou base cadastral',
        text: `Use a imagem enviada (Google Maps, satélite ou base cadastral) como única referência.
Preserve 100% do traçado viário e das quadras. Não criar, apagar ou desviar nenhuma via.
OBJETIVO
Gerar um MAPA DE HIERARQUIA VIÁRIA para diagnóstico urbano.
ANÁLISE
Classificar as vias pela largura, número de faixas e continuidade no tecido urbano. Se eu informar a classificação oficial, seguir exatamente o que eu informar.
Categorias:
- Via arterial
- Via coletora
- Via local
- Via de pedestres / calçadão
- Ciclovia ou ciclofaixa (se houver)
REPRESENTAÇÃO GRÁFICA
- Quadras em cinza bem claro, sem detalhe de edificação
- Cada categoria com espessura e cor própria: arterial mais espessa e em cor forte, coletora intermediária, local fina
- Ciclovia em linha tracejada verde
- Terreno do projeto destacado com contorno espesso
ELEMENTOS DE PRANCHA
- Legenda com espessura e cor de cada via
- Norte e escala gráfica
ESTILO VISUAL
Diagramático, limpo, técnico, padrão de plano de mobilidade.
Alta resolução.`,
      }),
      p({
        id: 'bib-18-mobilidade',
        title: '18 · Mapa de Mobilidade e Transporte Público',
        useFor: 'Como se chega ao terreno: ônibus, estações, ciclovias e raios de caminhada.',
        inputLabel: 'Envie: Google Maps, satélite ou base cadastral',
        text: `Use a imagem enviada (Google Maps, satélite ou base cadastral) como única referência.
Preserve 100% do traçado de ruas e quadras. Não alterar nenhum elemento da base.
OBJETIVO
Gerar um MAPA DE MOBILIDADE mostrando como se chega ao terreno do projeto.
CONTEÚDO
Se eu informar linhas e pontos de ônibus, estações ou ciclovias, usar exatamente o que eu informar. Se não informar, representar só o que estiver visível na imagem e não inventar.
- Pontos de ônibus com ícone circular minimalista
- Itinerários das linhas de ônibus em linhas coloridas finas acompanhando as ruas
- Estações de metrô, trem ou BRT com ícone próprio
- Ciclovias em tracejado verde
- Raio de caminhada de 5 e 10 minutos (400 m e 800 m) a partir do terreno, em círculos tracejados
REPRESENTAÇÃO GRÁFICA
- Base em cinza claro, ruas em branco
- Terreno do projeto destacado em cor de acento (terracota #B4552D)
ELEMENTOS DE PRANCHA
- Legenda, norte e escala gráfica
ESTILO VISUAL
Estilo mapa de transporte moderno, limpo e legível, cores vivas só nas linhas e pontos.
Alta resolução.`,
      }),
      p({
        id: 'bib-19-equipamentos',
        title: '19 · Mapa de Equipamentos Urbanos',
        useFor: 'Educação, saúde, lazer, cultura, segurança e comércio no entorno.',
        inputLabel: 'Envie: Google Maps, satélite ou base cadastral',
        text: `Use a imagem enviada (Google Maps, satélite ou base cadastral) como única referência.
Preserve 100% do traçado de ruas, quadras e edificações. Não alterar a base.
OBJETIVO
Gerar um MAPA DE EQUIPAMENTOS URBANOS no entorno do terreno do projeto.
CONTEÚDO
Usar os equipamentos que eu informar no texto ou que estiverem identificados na imagem. Não inventar equipamentos.
Categorias:
- Educação (escolas, creches, universidades)
- Saúde (UBS, hospitais)
- Lazer e esporte (praças, quadras, parques)
- Cultura (bibliotecas, centros culturais)
- Segurança (polícia, bombeiros)
- Comércio de bairro (mercados, feiras)
REPRESENTAÇÃO GRÁFICA
- Base em cinza claro com ruas em branco
- Cada categoria com um ícone minimalista circular de cor própria
- Raio de abrangência de 500 m e 1 km a partir do terreno em círculos tracejados
- Terreno destacado em cor de acento (terracota #B4552D)
ELEMENTOS DE PRANCHA
- Legenda com ícone e cor de cada categoria
- Norte e escala gráfica
ESTILO VISUAL
Infográfico urbano limpo, editorial, ícones consistentes, leitura imediata.
Alta resolução.`,
      }),
      p({
        id: 'bib-20-areas-verdes',
        title: '20 · Mapa de Áreas Verdes e Espaços Livres',
        useFor: 'Diagnóstico ambiental: praças, mata, arborização e permeáveis.',
        inputLabel: 'Envie: satélite ou Google Earth',
        text: `Use a imagem enviada (satélite ou Google Earth) como única referência.
Preserve 100% do traçado de ruas, quadras e edificações e a posição de toda a vegetação existente. Não adicionar árvores ou parques que não existem.
OBJETIVO
Gerar um MAPA DE ÁREAS VERDES E ESPAÇOS LIVRES para diagnóstico ambiental do entorno.
ANÁLISE
Identificar na imagem:
- Praças e parques
- Massas de vegetação e áreas de preservação
- Arborização viária (árvores ao longo das ruas)
- Corpos d'água e margens
- Áreas permeáveis livres
- Lotes vazios com potencial de espaço livre
REPRESENTAÇÃO GRÁFICA
- Edificações em cinza médio, ruas em branco
- Vegetação em tons de verde por categoria (escuro para mata, médio para praças, claro para área permeável)
- Copas de árvores viárias como pequenos círculos verdes
- Água em azul acinzentado
- Terreno com contorno espesso em cor de acento (terracota #B4552D)
ELEMENTOS DE PRANCHA
- Legenda, norte e escala gráfica
ESTILO VISUAL
Paisagístico, suave, elegante, no padrão das pranchas de paisagismo do Landezine.
Alta resolução.`,
      }),
      p({
        id: 'bib-21-topografico',
        title: '21 · Mapa Topográfico e de Declividade',
        useFor: 'Curvas de nível e faixas de declividade para o estudo de implantação.',
        inputLabel:
          'Envie: planta com curvas de nível, levantamento topográfico ou print do relevo no Google Earth',
        text: `Use a imagem enviada (planta com curvas de nível, levantamento topográfico ou print do relevo no Google Earth) como única referência.
Preserve 100% do desenho das curvas de nível, do limite do terreno e das ruas. Não redesenhar, suavizar ou inventar curvas.
OBJETIVO
Transformar a base em um MAPA TOPOGRÁFICO E DE DECLIVIDADE para análise do terreno.
REPRESENTAÇÃO GRÁFICA
- Curvas de nível em linhas finas, com as curvas mestras um pouco mais espessas
- Faixas de declividade preenchidas com gradiente de cor entre as curvas:
- 0 a 5%: plano (tom mais claro)
- 5 a 15%: suave
- 15 a 30%: acentuado
- Acima de 30%: muito íngreme (tom mais escuro)
- Setas pequenas indicando o sentido de escoamento da água (do ponto mais alto para o mais baixo)
- Ponto mais alto e ponto mais baixo do terreno marcados
- Limite do terreno em linha espessa
ELEMENTOS DE PRANCHA
- Legenda das faixas de declividade
- Norte e escala gráfica
ESTILO VISUAL
Técnico, elegante, gradiente em tons terrosos ou de uma única cor, padrão de estudo de implantação acadêmico.
Alta resolução.`,
      }),
      p({
        id: 'bib-22-condicionantes',
        title: '22 · Mapa de Condicionantes Ambientais (Sol, Vento e Ruído)',
        useFor: 'Sol, vento, ruído, visuais e sombras sobre o terreno.',
        inputLabel: 'Envie: implantação, satélite ou base do terreno com o entorno',
        text: `Use a imagem enviada (implantação, satélite ou base do terreno com o entorno) como única referência.
Preserve 100% do limite do terreno, das ruas e das edificações vizinhas. Não alterar a base.
OBJETIVO
Gerar um MAPA DE CONDICIONANTES AMBIENTAIS do terreno, como os usados no diagnóstico de TCC.
CONTEÚDO
Usar a orientação do norte que estiver na imagem. Se eu informar a cidade ou a direção dos ventos predominantes, usar exatamente o que eu informar.
- Trajetória solar: arco laranja com nascente e poente marcados
- Ventos predominantes: setas azuis curvas entrando no terreno
- Fontes de ruído (avenidas movimentadas): ondas concêntricas em vermelho suave a partir da via
- Visuais de interesse: cones de visão tracejados
- Sombreamento das edificações vizinhas sobre o terreno: manchas cinza translúcidas
REPRESENTAÇÃO GRÁFICA
- Base em cinza claro, terreno destacado
- Elementos gráficos translúcidos, sem cobrir a leitura da base
ELEMENTOS DE PRANCHA
- Legenda: sol, vento, ruído, visuais, sombra
- Norte e escala gráfica
ESTILO VISUAL
Diagrama ambiental minimalista, editorial, padrão de concursos internacionais.
Alta resolução.`,
      }),
      p({
        id: 'bib-23-sintese',
        title: '23 · Mapa Síntese (Potencialidades e Conflitos)',
        useFor: 'Fechar a análise juntando os principais pontos em um mapa só.',
        inputLabel: 'Envie: base do entorno',
        text: `Use a imagem enviada (base do entorno) como única referência.
Preserve 100% do traçado de ruas, quadras e do terreno. Não alterar a base.
OBJETIVO
Gerar o MAPA SÍNTESE do diagnóstico urbano, que fecha a análise do TCC juntando os principais pontos em um mapa só.
CONTEÚDO
Usar as potencialidades e os conflitos que eu informar no texto. Se eu não informar, marcar só o que for visível na imagem e deixar os rótulos genéricos.
Potencialidades (em verde):
- Áreas verdes e praças próximas
- Eixos de transporte e acessos
- Equipamentos que atendem o terreno
- Visuais e conexões interessantes
Conflitos (em vermelho):
- Vias de tráfego intenso e ruído
- Áreas degradadas ou vazios urbanos
- Barreiras (muros, rios sem travessia, vias expressas)
- Falta de calçada ou de arborização
REPRESENTAÇÃO GRÁFICA
- Base em cinza claro
- Potencialidades com símbolos e manchas em verde, conflitos com símbolos e manchas em vermelho
- Setas de conexão desejada em tracejado
- Terreno destacado em cor de acento (terracota #B4552D) no centro da leitura
ELEMENTOS DE PRANCHA
- Legenda dividida em Potencialidades e Conflitos
- Norte e escala gráfica
ESTILO VISUAL
Diagramático, claro, objetivo, padrão de diagnóstico de plano urbano.
Alta resolução, pronto para prancha.`,
      }),
    ],
  },
]
