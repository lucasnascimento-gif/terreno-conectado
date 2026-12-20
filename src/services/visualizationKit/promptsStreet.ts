/* Kit de Visualização do Terreno — Passo 3 (bloco Arq Street): os 10 prompts
   de rua, extraídos VERBATIM do PDF arq-street-prompts-de-rua-1a3da.pdf.
   Adaptação autorizada: acento do terreno "vinho (bordô)" → "terracota #B4552D". */

import type { PromptTemplate } from './promptsBase'
import type { PromptGroup } from './promptsUrban'

export const ARQ_STREET_GROUPS: PromptGroup[] = [
  {
    id: 'arq-street-fotografia',
    title: 'Arq Street · Fotografia e colagem',
    description:
      'Vistas de rua humanizadas a partir do print do modelo 3D, do Google Earth ou de uma foto da rua: maquete em corte, drone, chuva, noite, colagem e percurso serial.',
    prompts: [
      {
        id: 'street-01-isometrica-corte',
        title: '01 Rua Isométrica em Corte (Fatia com Subsolo)',
        useFor: 'Fatia da cidade em corte, mostrando também o que está abaixo do chão.',
        inputLabel: 'Envie: a imagem da rua (modelo no SketchUp, Revit, print 3D ou foto aérea)',
        text: `Use a imagem enviada (modelo da rua no SketchUp, Revit, print 3D ou foto aérea) como única referência.
Preserve 100% da configuração original da rua: largura da pista e das calçadas, posição, forma, altura e aberturas de todas as edificações. Não redesenhar, mover, adicionar ou remover nenhum prédio.
OBJETIVO
Transformar a rua em uma MAQUETE ISOMÉTRICA HUMANIZADA EM CORTE, como uma fatia retirada da cidade, mostrando também o que está abaixo do chão.
REPRESENTAÇÃO
- Vista isométrica a 45 graus, com o trecho da rua recortado em bloco
- Na face cortada do bloco, mostrar o solo em camadas de terra e as redes de infraestrutura: drenagem, esgoto, água e cabos, em tubos coloridos e limpos
- Acima do chão: asfalto, faixa de pedestres, calçadas, árvores, postes, bancos
- Pessoas caminhando, ciclistas e poucos carros em escala correta
ESTILO VISUAL
Maquete digital limpa, luz de dia suave, sombras curtas, fundo branco, paleta clara com materiais realistas e suaves.
Alta resolução, pronto para prancha.`,
      },
      {
        id: 'street-02-drone-humanizada',
        title: '02 Vista Aérea de Drone Humanizada',
        useFor: 'Fotografia aérea oblíqua da rua, humanizada e realista.',
        inputLabel: 'Envie: modelo 3D da rua ou print do Google Earth',
        text: `Use a imagem enviada (modelo 3D da rua ou print do Google Earth) como única referência.
Preserve 100% da configuração original: traçado da rua, posição, volumetria, altura e fachadas das edificações. Não alterar a arquitetura.
OBJETIVO
Gerar uma FOTOGRAFIA AÉREA DE DRONE realista da rua, em vista oblíqua a cerca de 60 metros de altura.
HUMANIZAÇÃO
- Pessoas caminhando nas calçadas, atravessando na faixa e sentadas em bancos
- Ciclistas, poucos carros e um ônibus em movimento
- Árvores com copas cheias, canteiros e gramados
- Materiais realistas no asfalto, nas calçadas e nos telhados
ILUMINAÇÃO
Manhã de céu limpo, luz natural lateral, sombras definidas, leve névoa no horizonte para profundidade.
ESTILO VISUAL
Fotografia aérea profissional de arquitetura, cores naturais, nitidez alta, aparência de foto real.
Alta resolução.`,
      },
      {
        id: 'street-03-dia-de-chuva',
        title: '03 Rua em Dia de Chuva',
        useFor: 'Cena atmosférica editorial da rua com clima cinematográfico.',
        inputLabel: 'Envie: render, modelo 3D ou vista da rua ao nível do pedestre',
        text: `Use a imagem enviada (render, modelo 3D ou vista da rua ao nível do pedestre) como única referência.
Preserve 100% da configuração original: posição e forma dos prédios, fachadas, aberturas, largura da rua, calçadas e ângulo de câmera. Não alterar a arquitetura.
OBJETIVO
Transformar a cena em uma IMAGEM ATMOSFÉRICA DE DIA DE CHUVA, com clima editorial e cinematográfico.
ATMOSFERA
- Chuva fina visível contra o fundo
- Asfalto e calçadas molhados com reflexos das fachadas e das luzes
- Poças pequenas e naturais
- Céu nublado claro, luz difusa e suave
- Pessoas com guarda-chuvas coloridos, caminhando e esperando no ponto de ônibus
- Algumas vitrines e janelas acesas em tom quente, contrastando com o ambiente frio
ESTILO VISUAL
Fotografia arquitetônica realista, tons frios com pontos quentes, profundidade de campo natural.
Alta resolução.`,
      },
      {
        id: 'street-04-noturna',
        title: '04 Rua Noturna ao Nível do Pedestre',
        useFor: 'Fotografia noturna realista na altura dos olhos de quem caminha.',
        inputLabel: 'Envie: render, modelo 3D ou vista da rua',
        text: `Use a imagem enviada (render, modelo 3D ou vista da rua) como única referência.
Preserve 100% da configuração original: prédios, fachadas, aberturas, largura da rua, calçadas e ângulo de câmera. Não alterar a arquitetura.
OBJETIVO
Gerar uma FOTOGRAFIA NOTURNA realista da rua, vista na altura dos olhos de quem caminha pela calçada.
ILUMINAÇÃO
- Postes com luz quente formando círculos de luz no chão
- Janelas acesas com variação de intensidade e temperatura de cor
- Vitrines e térreos comerciais iluminados, convidando o pedestre
- Faróis e lanternas de carros em leve rastro de movimento
- Céu noturno azul escuro, sem estrelas exageradas
HUMANIZAÇÃO
Pessoas caminhando, conversando na porta de um café e sentadas em mesas na calçada, com leve desfoque de movimento.
ESTILO VISUAL
Fotografia de arquitetura noturna, exposição equilibrada, sem estourar as luzes, cores quentes e realistas.
Alta resolução.`,
      },
      {
        id: 'street-05-colagem-detalhe',
        title: '05 Colagem de Detalhe Urbano (Ampliação)',
        useFor: 'Prancha em colagem: a rua ao fundo e ampliações circulares dos detalhes.',
        inputLabel: 'Envie: vista da rua, modelo 3D ou render',
        text: `Use a imagem enviada (vista da rua, modelo 3D ou render) como única referência.
Preserve 100% da configuração original da rua e dos edifícios. Não alterar a arquitetura.
OBJETIVO
Criar uma PRANCHA EM COLAGEM DE DETALHES URBANOS: a rua inteira ao fundo e de 3 a 4 ampliações circulares destacando os detalhes do projeto.
AMPLIAÇÕES
- Mobiliário urbano (banco, bicicletário ou ponto de ônibus)
- Encontro do piso da calçada com o canteiro e a árvore
- Iluminação pública e sinalização
- Térreo ativo (fachada comercial com pessoas)
Cada ampliação em círculo com contorno fino, ligada ao ponto da rua por uma linha fina.
ESTILO VISUAL
Colagem arquitetônica editorial: cores pastel chapadas, textura leve de papel, pessoas recortadas em fotografia, sombras suaves, fundo creme. Composição organizada e respirada.
Alta resolução, pronto para prancha.`,
      },
      {
        id: 'street-10-percurso-serial',
        title: '10 Percurso Serial (Sequência de 3 Vistas)',
        useFor: 'Três vistas humanizadas lado a lado, como uma caminhada pela rua.',
        inputLabel: 'Envie: modelo 3D da rua',
        text: `Use a imagem enviada (modelo 3D da rua) como única referência.
Preserve 100% da arquitetura, do traçado da rua e da posição de todos os elementos em todas as vistas.
OBJETIVO
Criar uma PRANCHA DE PERCURSO SERIAL: três vistas humanizadas ao nível do pedestre, lado a lado, como se a pessoa caminhasse pela rua do início ao fim.
SEQUÊNCIA
- Vista 1: chegada, olhando a rua de frente
- Vista 2: meio do percurso, com o térreo ativo e as pessoas próximas
- Vista 3: final do percurso, revelando a praça, a esquina ou o ponto focal do projeto
- Um pequeno mapa isométrico abaixo, com a linha do percurso e os três pontos de vista numerados
ESTILO VISUAL
Fotografias realistas com a mesma luz e a mesma paleta nas três vistas, molduras finas, fundo claro, composição editorial.
Alta resolução, pronto para prancha.`,
      },
    ],
  },
  {
    id: 'arq-street-diagramas',
    title: 'Arq Street · Diagramas da rua',
    description:
      'Diagramas isométricos do espaço da rua: camadas explodidas, distribuição do espaço viário, calçada e acessibilidade e sombra das árvores.',
    prompts: [
      {
        id: 'street-06-camadas-explodidas',
        title: '06 Diagrama Explodido das Camadas da Rua',
        useFor: 'A rua separada em camadas sobrepostas, em diagrama isométrico.',
        inputLabel: 'Envie: modelo 3D ou vista isométrica da rua',
        text: `Use a imagem enviada (modelo 3D ou vista isométrica da rua) como única referência.
Preserve 100% do traçado da rua, das calçadas e da posição dos elementos existentes.
OBJETIVO
Gerar um DIAGRAMA ISOMÉTRICO EXPLODIDO mostrando a rua separada em camadas sobrepostas, flutuando uma acima da outra.
CAMADAS (de baixo para cima)
- Pavimentação: asfalto, calçadas, faixas e piso tátil
- Drenagem e áreas permeáveis
- Vegetação: árvores, canteiros e jardins de chuva
- Mobiliário urbano: bancos, lixeiras, bicicletários, pontos de ônibus
- Iluminação pública
- Fluxos: pedestres, ciclistas e veículos em setas coloridas
Linhas tracejadas verticais ligando as camadas para manter o alinhamento.
ESTILO VISUAL
Diagrama minimalista de concurso, fundo branco, volumes brancos e cinza claro, cor só no elemento principal de cada camada.
Alta resolução.`,
      },
      {
        id: 'street-07-espaco-viario',
        title: '07 Diagrama de Distribuição do Espaço Viário',
        useFor: 'Quanto da rua é ocupado por cada modal, com barra de proporção.',
        inputLabel: 'Envie: modelo da rua, corte viário ou vista isométrica',
        text: `Use a imagem enviada (modelo da rua, corte viário ou vista isométrica) como única referência.
Preserve 100% das larguras e posições originais de pista, calçadas, canteiros e edificações. Não alterar dimensões.
OBJETIVO
Gerar um DIAGRAMA ISOMÉTRICO DE MOBILIDADE mostrando quanto da rua é ocupado por cada modal.
REPRESENTAÇÃO
- Pista de carros preenchida em cinza
- Ciclovia ou ciclofaixa em verde
- Faixa ou corredor de ônibus em vermelho
- Calçadas e espaço do pedestre em amarelo claro
- Canteiros e vegetação em verde-oliva
- Um ícone simples de cada modal sobre sua faixa (pessoa, bicicleta, ônibus, carro)
- Barra horizontal ao lado do desenho mostrando a proporção da largura total ocupada por cada modal, em cores iguais às da rua
ESTILO VISUAL
Infográfico arquitetônico limpo, cores chapadas, edifícios em volumes brancos sem textura, fundo branco.
Alta resolução.`,
      },
      {
        id: 'street-08-calcada-acessibilidade',
        title: '08 Diagrama de Calçada e Acessibilidade',
        useFor: 'Faixas de uso da calçada e rota acessível (desenho universal).',
        inputLabel: 'Envie: modelo da rua, planta ou vista isométrica',
        text: `Use a imagem enviada (modelo da rua, planta ou vista isométrica) como única referência.
Preserve 100% das larguras e da geometria originais da calçada, da pista e das edificações.
OBJETIVO
Gerar um DIAGRAMA ISOMÉTRICO DA CALÇADA mostrando as faixas de uso e a rota acessível, como em estudos de desenho universal.
REPRESENTAÇÃO
- Faixa de serviço (árvores, postes, mobiliário) em uma cor
- Faixa livre de circulação em outra cor, contínua e sem obstáculos
- Faixa de acesso aos lotes em uma terceira cor
- Rampas de acesso nas esquinas e na faixa de pedestres
- Piso tátil direcional e de alerta em amarelo
- Rota acessível marcada por uma linha tracejada contínua com setas
- Uma pessoa em cadeira de rodas e uma pessoa com carrinho de bebê usando a rota
ESTILO VISUAL
Diagrama técnico e didático, fundo branco, volumes em cinza claro, cores suaves nas faixas.
Alta resolução, pronto para prancha.`,
      },
      {
        id: 'street-09-arborizacao-sombra',
        title: '09 Diagrama de Arborização e Sombra',
        useFor: 'Conforto térmico: onde a rua tem sombra para quem caminha.',
        inputLabel: 'Envie: modelo 3D ou vista isométrica da rua',
        text: `Use a imagem enviada (modelo 3D ou vista isométrica da rua) como única referência.
Preserve 100% do traçado da rua, das calçadas e da volumetria das edificações.
OBJETIVO
Gerar um DIAGRAMA ISOMÉTRICO DE CONFORTO TÉRMICO mostrando onde a rua tem sombra para quem caminha.
REPRESENTAÇÃO
- Árvores com copas em verde, volumes simples e elegantes
- Manchas de sombra das árvores e dos prédios projetadas no chão em azul translúcido
- Áreas expostas ao sol em amarelo dourado translúcido
- Pessoas caminhando pelas faixas sombreadas
- Arco solar fino em laranja sobre a cena, com a posição do sol do meio da tarde
ESTILO VISUAL
Diagrama ambiental minimalista, fundo branco, edifícios em branco e cinza claro, leitura imediata de sol e sombra.
Alta resolução.`,
      },
    ],
  },
]
