# Índice central de pesquisas — Pomodoro Pixel Life

Este arquivo é o ponto de entrada para pesquisas, referências, ferramentas, bibliotecas e decisões relacionadas ao projeto. Atualizar sempre que uma pesquisa relevante for concluída.

## Objetivo atual

Construir primeiro um editor web de personagens 3D anime com alto padrão visual, gratuito sempre que possível, utilizável pelo Chrome/ChromeOS e com arquitetura extensível para diferentes estilos visuais, raças/espécies e proporções corporais. O jogo de simulação de vida e integração Pomodoro virão em etapas posteriores.

## Documentos de pesquisa

- [GITHUB-RESEARCH.md](./GITHUB-RESEARCH.md) — projetos open source, criadores de personagens, simulação de vida e arquitetura web.
- [HOYOVERSE-STYLE-RESEARCH.md](./HOYOVERSE-STYLE-RESEARCH.md) — referências de qualidade visual de Genshin Impact/Honkai: Star Rail, bases e bibliotecas gratuitas, ferramentas, licenças e referências visuais fornecidas pelo usuário.
- [README.md](./README.md) — catálogo inicial de assets e recursos VRoid/anime já avaliados.

## Projetos e ferramentas úteis já pesquisados

### Editores e arquitetura de personagem
- [M3-org/CharacterStudio](https://github.com/M3-org/CharacterStudio) — editor web VRM/Three.js; README declara MIT. Assets externos precisam de licença própria.
- [pipln/avatar-studio](https://github.com/pipln/avatar-studio) — editor web VRM derivado do CharacterStudio; verificar assets/dependências individualmente.
- [GamesRedone/Capybara3D](https://github.com/GamesRedone/Capybara3D) — criador VRM web; licença do projeto e dos assets deve ser conferida separadamente.
- [LuanDucate/Ducz.CharacterCreator](https://github.com/LuanDucate/Ducz.CharacterCreator) — referência para peças modulares, acessórios, animações e salvar/carregar configuração JSON; confirmar licença do código antes de reutilizar.
- [Three.js](https://threejs.org/) e [guia de modelos glTF/GLB](https://threejs.org/manual/pages/loading-3d-models.html) — possível base de runtime web.
- [@pixiv/three-vrm](https://github.com/pixiv/three-vrm) — integração de VRM com Three.js.
- [VRoid Studio](https://vroid.com/en/studio) — ferramenta de criação de avatares anime; [condições das amostras oficiais](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use).

### Bibliotecas e bases gratuitas a avaliar
- [Broadside — 50 Free 3D Anime Characters](https://broadside2037.itch.io/free-3d-anime-characters) — CC0 1.0 declarado na página; pacote informa VRM/GLB/FBX. Confirmar conteúdo/licença do download e conservar o registro.
- [Quaternius — Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) — bases humanoides rigadas, CC0 declarado; referência técnica, estilo não anime.
- [Quaternius — Modular Character Outfits: Fantasy](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html) — roupas modulares CC0 declarado; útil como referência de montagem.
- [Genshin Style Anime Female Base Mesh — Sketchfab](https://sketchfab.com/3d-models/genshin-style-anime-female-base-mesh-for-blender-c2d6727e8c9742feb9a4a3bccac6e0e0) — base anime com shape keys/shader; CC BY indicado, requer atribuição e verificação dos termos do arquivo.

### Simulação de vida — referências conceituais
- [riperiperi/FreeSO](https://github.com/riperiperi/FreeSO) — reimplementação de The Sims Online; MPL-2.0, depende de arquivos originais do jogo e não é base direta para o editor web.
- [francot514/FreeSims](https://github.com/francot514/FreeSims) — engine inspirada em The Sims 1; depende dos arquivos originais do jogo.
- [simtactics/mysimulation](https://github.com/simtactics/mysimulation) — projeto experimental multiplayer inspirado em The Sims Online; stack diferente, referência conceitual.

## Direção visual atual do primeiro personagem

Prioridade: combinar características gerais da primeira referência enviada (rosto delicado, olhos azul-violeta, cabelo loiro-bege volumoso e opção de orelhas élficas) com características da terceira (cabelo longo rosa pastel, roupa gótica/alternativa detalhada, mangas volumosas, babados, laços, acessórios e materiais variados). Criar personagem original, sem reproduzir exatamente personagens protegidos.

A imagem chibi permanece como referência futura para variedade de proporções, mas não é foco da primeira personagem.

## Arquitetura de variação desejada

Manter dimensões separadas e combináveis:
1. Estilo visual (anime detalhado, anime suave, chibi e outros futuros).
2. Raça/espécie (humana, elfa, meio-elfa, demônio, anjo etc.).
3. Proporções corporais (anime padrão, chibi e futuras opções).
4. Personalização (rosto, olhos, cabelo, roupas, acessórios, cores, materiais e expressões).

Cada peça deve declarar compatibilidade com rig, proporção, espécie e demais peças. A primeira personagem deve priorizar corpo anime estilizado não-chibi.

## Política de licenças e incorporação

- Pesquisar, documentar e testar não significa que um asset foi baixado ou incorporado.
- Antes de incorporar qualquer arquivo de terceiros, verificar licença específica do código, modelo, textura, animação, dependência e conteúdo do pacote.
- Não redistribuir modelos, texturas, personagens ou arquivos extraídos de Genshin Impact, Honkai: Star Rail ou outros jogos proprietários sem autorização expressa.
- Não assumir que “grátis” significa uso comercial ou redistribuição permitidos.
- Para cada asset aprovado, registrar URL, autor, licença, data de verificação, atribuição exigida, arquivos e restrições.
- Preferir CC0, domínio público ou licenças permissivas compatíveis com a distribuição do jogo. Se a licença for ambígua, não incorporar.

## Estado de implementação

Até a data desta revisão, os documentos de pesquisa foram registrados no GitHub. Isso não significa que os modelos listados foram baixados, integrados ao projeto, testados no ChromeOS ou aprovados em testes de desempenho. A próxima etapa é selecionar e testar uma base adequada e construir um protótipo real do editor.

## Regra de manutenção

Ao concluir novas pesquisas relevantes para Pomodoro Pixel Life, adicionar os achados ao documento temático correspondente e atualizar este índice. Registrar também decisões do usuário e distinguir claramente recursos apenas encontrados, recursos com licença verificada, arquivos efetivamente baixados e assets realmente integrados.


## Biblioteca local do guarda-roupa
- [assets/wardrobe/README.md](../wardrobe/README.md) — estrutura de pastas e política de importação de modelos/peças 3D.
- [assets/wardrobe/manifests/wardrobe-assets.json](../wardrobe/manifests/wardrobe-assets.json) — catálogo inicial em JSON com fontes, formatos, licenças e status de importação.
- Estado atual: os recursos estão catalogados, mas os binários ainda não foram baixados nem adicionados. O manifesto marca esses itens como `external`; o guarda-roupa deve listar como instalados apenas arquivos locais validados.


## Correção da seleção de modelos — decisão do usuário

Os modelos Quaternius anteriormente listados não correspondem às referências artísticas e não devem ser usados como padrão visual ou conteúdo visual prioritário. Permanecem, no máximo, como exemplos técnicos de rig/modularidade. A prioridade para modelos e peças é anime 3D de alta qualidade, com VRoid Studio/VRM como referência de criação e compatibilidade, sempre verificando licenças por asset. A primeira personagem deve combinar rosto/cabelo/orelha élfica da primeira imagem com o vestuário e cabelo pastel elaborado da terceira.
