# Pesquisa — Qualidade de personagens anime 3D (referências HoYoverse)

> Objetivo: estudar a qualidade visual de jogos como Genshin Impact e Honkai: Star Rail e identificar recursos reutilizáveis legalmente no Pomodoro Pixel Life. As referências visuais servem para orientar um estilo original; não copiar nem redistribuir modelos, texturas, personagens ou dados extraídos dos jogos.

## Direção artística a estudar

- Silhueta e proporções estilizadas consistentes.
- Rosto: planos faciais, olhos grandes com camadas/reflexos, sobrancelhas e expressões.
- Cabelo: mechas em volumes separados, silhueta legível e controle de movimento.
- Roupas: camadas, recortes, acessórios e detalhes de superfície.
- Materiais separados para pele, olhos, cabelo, tecido, metal e transparências.
- Toon/NPR shading: rampas de sombra, controle de luz no rosto, contorno seletivo e highlights.
- Rig humanoide, pesos limpos, blend shapes faciais e animações retargetáveis.
- Otimização para navegador: malha, draw calls, texturas e LOD.

## Recursos gratuitos promissores

| Recurso | Conteúdo | Licença / cuidado | Uso recomendado |
|---|---|---|---|
| [Genshin Style Anime Female Base Mesh — Sketchfab](https://sketchfab.com/3d-models/genshin-style-anime-female-base-mesh-for-blender-c2d6727e8c9742feb9a4a3bccac6e0e0) | Base anime para Blender, shape keys de proporções e shader | CC BY; dar atribuição, preservar avisos e conferir a licença na página/download | Estudo e protótipo de base estilizada; verificar se a licença cobre o arquivo específico |
| [Broadside — 50 Free 3D Anime Characters](https://broadside2037.itch.io/free-3d-anime-characters) | 50 avatares anime, VRM 0.x, GLB e FBX; rig humanoide, expressões e texturas | CC0 1.0 declarado pelo autor; conservar registro da licença e do pacote obtido | Biblioteca inicial para testes de importação, expressões e referência de qualidade |
| [Quaternius — Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) | Bases humanoides rigadas, proporções variadas e cabelos | CC0 declarado | Referência técnica de rig, modularidade e animação; estilo não é anime |
| [Quaternius — Modular Character Outfits: Fantasy](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html) | 12 roupas em 62 peças modulares, texturas e rig humanoide | CC0 declarado | Estudar sistema de roupas intercambiáveis; adaptar a arquitetura, não o estilo visual |
| [VRoid Studio](https://vroid.com/en/studio) e [amostras oficiais CC0](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use) | Criação de personagens anime e modelos de amostra | As amostras indicadas no artigo são CC0; conferir cada arquivo e seus termos | Ferramenta de criação e fonte de exemplos VRM |

## Estudos técnicos

- [Recriação de shader Genshin no Blender — artigo](https://bjayers.artstation.com/blog/9oOD/blender-npr-recreating-the-genshin-impact-shader): estudo comunitário de NPR/toon shading. É uma referência técnica, não uma licença para usar assets da HoYoverse.
- [Shader Blender miHoYo — GitHub](https://github.com/festivities/Blender-miHoYo-Shaders): shader comunitário sob GPL-3.0, destinado principalmente a modelos extraídos de jogos. Avaliar compatibilidade, obrigações GPL e adequação a modelos originais antes de integrar.
- [CharacterStudio — GitHub](https://github.com/M3-org/CharacterStudio): editor web VRM/Three.js, código MIT segundo o README; os assets externos têm licenças próprias.
- [Avatar Studio — GitHub](https://github.com/pipln/avatar-studio): editor VRM web derivado do CharacterStudio; verificar separadamente código, dependências e assets.
- [Three.js — carregamento de modelos 3D](https://threejs.org/manual/pages/loading-3d-models.html): glTF/GLB como formato recomendado para runtime.

## Limites importantes de direitos autorais

- Os modelos, personagens, texturas, arte e demais materiais de Genshin Impact e Honkai: Star Rail pertencem à HoYoverse/ titulares correspondentes.
- Não incorporar ao jogo modelos oficiais, arquivos extraídos/datamined, texturas, rigs ou conversões de fãs de personagens protegidos sem autorização/licença expressa.
- Um arquivo disponível gratuitamente para download não é automaticamente livre para redistribuição ou uso comercial.
- A política de fan creations de Honkai: Star Rail trata de criações de fãs em condições específicas; isso não equivale a uma licença geral para usar assets oficiais dentro de outro jogo.
- Fontes: [Termos de Genshin Impact](https://genshin.hoyoverse.com/en/company/terms) e [Honkai: Star Rail Fan Creations Guide](https://hsr.hoyoverse.com/en-us/news/111203?type=news).
- Para cada asset aceito, registrar URL de origem, autor, licença, data de verificação, arquivos incluídos e atribuição exigida. Se a licença for ambígua, não empacotar no jogo até esclarecer.

## Proposta de biblioteca do Pomodoro Pixel Life

Organizar os assets originais em categorias independentes:
1. Bases corporais e proporções.
2. Cabeças, olhos, sobrancelhas e expressões.
3. Cabelos e acessórios de cabeça.
4. Roupas por camada (top, bottom, shoes, outerwear).
5. Acessórios (óculos, brincos, piercings, bolsas etc.).
6. Materiais, paletas e texturas.
7. Esqueletos, pesos e animações.

Cada item deve ter um manifesto JSON com identificador, categoria, formato, compatibilidade de rig, dependências, licença, atribuição e origem. A aparência deve ser original, inspirada em princípios gerais de anime 3D, sem reproduzir personagens ou arquivos protegidos.


## Referências visuais fornecidas pelo usuário — primeira análise

As três imagens anexadas nesta conversa passam a ser a referência visual primária do projeto. Esta seção descreve características gerais observáveis, sem identificar ou reproduzir personagens protegidos.

### Imagem 1 — close-up facial
- Cabeça anime estilizada com face pequena, queixo suave e nariz/boca discretos.
- Olhos grandes azul-violeta, com íris em gradiente, brilho e contorno escuro bem definido.
- Bochechas levemente rosadas e pele clara com sombreamento suave.
- Cabelo loiro-bege/rosado, com franja longa em mechas sobrepostas, laterais volumosas e fios desenhados sobre grandes massas de cabelo.
- Sombreamento cel-shaded com transições suaves e linhas finas para separar mechas.
- Prioridade de produção: qualidade do rosto, olhos e cabelo em close-up; o cabelo não pode parecer uma única peça lisa.

### Imagem 2 — modelo 3D em pose de referência
- Modelo tridimensional apresentado em pose T/A para inspeção de corpo, roupa e cabelo.
- Proporções deliberadamente fofas/chibi: cabeça grande em relação ao corpo, membros e tronco compactos.
- Cabelo longo em camadas, com mechas individuais e acessórios/orelhas integrados à silhueta.
- Roupa alternativa gótica: mangas amplas, tecido xadrez, corpete ajustado, saia em camadas e pequenos detalhes decorativos.
- A imagem sugere que o editor deve oferecer uma visualização de corpo inteiro e uma pose neutra para inspeção de clipping, encaixe das roupas e deformação do rig.
- Não fixa uma única proporção para todos os personagens: considerar presets de proporção (anime padrão e chibi) sem misturar automaticamente os rigs.

### Imagem 3 — roupa e apresentação de corpo inteiro
- Personagem de corpo inteiro com proporção anime estilizada, pernas longas e silhueta delicada.
- Paleta pastel rosa/lilás combinada com preto, branco e pequenos detalhes dourados.
- Vestido escuro com gola/decote contrastante, laços, botões, saia rodada, mangas brancas volumosas e babados.
- Acessórios independentes: boina, gargantilha, pingente, meias/perneiras franzidas e sapatos.
- Cabelo longo rosa claro, com mechas frontais e laterais; aparência de volume e movimento.
- Prioridade de produção: roupas em camadas com acabamento de costura, renda, babados, botões, laços e materiais diferentes.

### Requisitos de arte derivados das três referências

1. **Rosto configurável:** formato do rosto, olhos, íris, sobrancelhas, boca, blush e expressões.
2. **Cabelo modular de verdade:** base/cap, franja, laterais, parte traseira, rabos/tranças e acessórios como peças combináveis.
3. **Proporções selecionáveis:** anime estilizado como padrão e opção chibi; proporções devem ser compatíveis com o esqueleto e as roupas.
4. **Vestuário em camadas:** corpo base, roupa interna, peça principal, sobreposição, mangas, saia/calça, meias e calçados.
5. **Detalhes de acabamento:** renda, babados, costuras, botões, fivelas, laços, estampas e acessórios como componentes separados sempre que viável.
6. **Materiais distintos:** pele, cabelo, olhos, tecido, couro, metal e materiais translúcidos; permitir recoloração sem destruir detalhes de textura.
7. **Duas câmeras no editor:** close-up facial e visualização de corpo inteiro; pose neutra para inspeção e pose natural para apresentação.
8. **Animação e física com limites:** cabelo, laços e tecidos podem ter movimento secundário, mas com custo controlado para navegador.
9. **Acessibilidade de personalização:** salvar e restaurar cada combinação por identificadores de peças, paletas e parâmetros em JSON.

### Critério de qualidade
Não considerar uma base aprovada apenas por ser VRM/GLB ou gratuita. Avaliar close-up facial, silhueta do cabelo, deformação do corpo, qualidade das texturas, encaixe das roupas, expressões, licença e desempenho no navegador. Os modelos gratuitos servem como ponto de partida técnico; se não atingirem o padrão visual, devem ser substituídos ou retrabalhados com assets originais/licenciados.



## Referências visuais enviadas pelo usuário — foco atual do primeiro personagem

As imagens anexadas na conversa devem orientar a direção artística do primeiro personagem. Nesta etapa, priorizar a primeira e a terceira imagens. A imagem chibi permanece apenas como referência futura de variedade de proporções; não é o foco da primeira personagem.

### Referência A — close-up da personagem de aparência élfica
- Rosto anime delicado, queixo pequeno e traços discretos.
- Olhos grandes azul-violeta com gradiente, reflexos e contorno bem definido.
- Pele clara com blush suave e sombreamento delicado.
- Cabelo loiro-bege com nuance rosada, volumoso, dividido em mechas sobrepostas; franja longa e laterais emoldurando o rosto.
- Orelhas pontudas como referência de raça/espécie élfica.
- Meta técnica: qualidade convincente em close-up, sobretudo olhos, rosto e cabelo; evitar cabelo como uma única massa lisa.

### Referência B — personagem de cabelo rosa e roupa elaborada
- Personagem anime de corpo inteiro, proporções estilizadas não-chibi.
- Cabelo longo rosa pastel, com mechas e volume.
- Vestido escuro com contraste preto/branco, mangas volumosas, babados, laços, botões e detalhes de acabamento.
- Acessórios independentes: boina/chapéu, gargantilha, pingente, meias/perneiras, laços e sapatos.
- Paleta pastel rosa/lilás com preto, branco e pequenos acentos dourados.
- Meta técnica: sistema de roupas em camadas, acessórios removíveis e materiais diferentes para tecido, renda, metal, couro e cabelo.

### Referência C — personagem chibi (secundária/futura)
- Manter apenas como referência para uma futura opção de proporção corporal.
- Não usar como padrão nem prioridade na primeira personagem.
- A arquitetura deverá permitir proporções chibi sem obrigar todos os estilos ou raças a adotá-las.

## Decisões de escopo atuais

1. O primeiro protótipo visual deve focar em uma personagem original que combine a delicadeza facial/cabelo da Referência A com o nível de detalhe de cabelo e vestuário da Referência B.
2. Priorizar corpo anime estilizado não-chibi.
3. Orelhas élficas devem ser uma opção de raça/espécie, não uma característica fixa de todo personagem.
4. Não reproduzir exatamente as personagens das imagens; usar características gerais como direção artística para um design original.
5. O padrão de qualidade deve ser avaliado em duas escalas: close-up facial e corpo inteiro.
6. Não aceitar uma base apenas por ser gratuita ou compatível com VRM/GLB: avaliar rosto, olhos, cabelo, rig, deformação, roupas, materiais, licença e desempenho.

## Arquitetura de personalização de longo prazo

Manter independentes quatro dimensões para evitar limitar o criador:

- **Estilo visual:** anime detalhado, anime suave, anime estilizado, chibi e estilos futuros.
- **Raça/espécie:** humana, elfa, meio-elfa, demônio, anjo e espécies futuras.
- **Proporções corporais:** anime padrão, chibi e outras proporções.
- **Peças e aparência:** rosto, olhos, cabelo, roupas, acessórios, cores, materiais e expressões.

Essas dimensões devem ser combináveis quando houver compatibilidade técnica. Cada combinação precisa declarar compatibilidade de rig, proporção, cabeça/corpo e peças de roupa. Estilo visual não deve ser confundido com raça ou proporção.

## Plano imediato

1. Selecionar uma base 3D tecnicamente adequada para personagem anime não-chibi.
2. Testar a qualidade do rosto e olhos em close-up.
3. Testar cabelo em peças/mechas separadas e opções de cor.
4. Prototipar orelhas élficas como peça substituível.
5. Montar um conjunto de roupa gótica/alternativa com camadas e acessórios.
6. Verificar rig, clipping, pesos, expressões e performance no navegador.
7. Guardar configurações do personagem em JSON por IDs de peças, paletas e parâmetros.


## Próximos passos

1. Receber imagens de referência do usuário e extrair características visuais (não copiar personagens/assets).
2. Definir um padrão de qualidade para rosto, olhos, cabelo, roupas, materiais e iluminação.
3. Testar as bases CC0/CC BY em Blender e no protótipo web, mantendo cada licença documentada.
4. Construir uma base anime original com peças modulares e expressões faciais.
5. Validar desempenho no Chrome/ChromeOS antes de ampliar a biblioteca.

Pesquisa documental inicial; nenhum asset foi baixado, incorporado ou testado no projeto nesta etapa.


## Correção de direção artística — decisão do usuário

O usuário apontou que os modelos Quaternius selecionados anteriormente não correspondem às imagens de referência e não devem ser usados como padrão visual. A prioridade é exclusivamente anime 3D de alta qualidade, mais próximo da estética de modelos criados no VRoid: rosto estilizado delicado, olhos grandes e detalhados, cabelo em mechas volumosas e roupas anime personalizáveis. Modelos realistas/low-poly não são candidatos visuais para o personagem final.

VRoid Studio deve ser tratado como referência prioritária de fluxo de criação e ecossistema de avatares anime (VRM), sem presumir que qualquer modelo baixado seja redistribuível. Conferir a licença de cada modelo, textura, roupa e acessório. A referência final continua sendo a combinação original das imagens enviadas: rosto/cabelo/orelha élfica da primeira e vestuário/cabelo pastel elaborado da terceira.

Quaternius Universal Base Characters e Modular Character Outfits permanecem apenas como possíveis testes técnicos de rig e montagem modular, não como assets de arte aprovados. Não os instalar como conteúdo visual do guarda-roupa final sem nova aprovação do usuário.
