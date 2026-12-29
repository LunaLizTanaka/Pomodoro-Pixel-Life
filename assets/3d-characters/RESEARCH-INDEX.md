# Índice central de pesquisas — Pomodoro Pixel Life

Ponto de entrada para pesquisas, referências, ferramentas e decisões do projeto.

## Objetivo atual

Criar primeiro um editor web de personagens 3D anime de alta qualidade, acessível pelo Chrome/ChromeOS, com arquitetura extensível para diferentes estilos, espécies e proporções. O editor e a biblioteca de roupas devem ser testados com a mesma base de personagem aprovada.

## Pesquisa visual atual

- [HOYOVERSE-STYLE-RESEARCH.md](./HOYOVERSE-STYLE-RESEARCH.md) — referências de qualidade visual Genshin Impact, modelos originais VTuber 3D, VRoid, rig, expressões, formatos e licenças.
- [README.md](./README.md) — catálogo de personagens; seleção antiga removida, aguardando nova curadoria.

## Ferramentas e arquitetura já estudadas

- [M3-org/CharacterStudio](https://github.com/M3-org/CharacterStudio) — editor web VRM/Three.js; verificar separadamente licença de código e assets.
- [pipln/avatar-studio](https://github.com/pipln/avatar-studio) — editor web VRM; referência de personalização e exportação.
- [GamesRedone/Capybara3D](https://github.com/GamesRedone/Capybara3D) — criador VRM web; verificar licença e assets individualmente.
- [Three.js](https://threejs.org/) e [guia glTF/GLB](https://threejs.org/manual/pages/loading-3d-models.html) — runtime 3D web.
- [@pixiv/three-vrm](https://github.com/pixiv/three-vrm) — suporte a VRM em Three.js.
- [VRoid Studio](https://vroid.com/en/studio) — ferramenta de criação anime; apenas samples explicitamente CC0 são CC0.
- [VRoid sample model licensing](https://vroid.pixiv.help/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use) — fonte oficial de condições dos samples.

## Referências de simulação de vida

- [FreeSO](https://github.com/riperiperi/FreeSO) — referência conceitual para mundo e simulação; depende de arquivos originais do jogo, não incorporar conteúdo proprietário.
- [FreeSims](https://github.com/francot514/FreeSims) — referência histórica/conceitual, depende de arquivos originais.
- [My Simulation](https://github.com/simtactics/mysimulation) — referência conceitual, stack diferente.

## Direção visual

Usar Genshin Impact como referência de acabamento de anime 3D (olhos, cabelo, roupas, materiais e toon shading), sem copiar assets oficiais. Priorizar modelos originais de VTubers 3D, personagens anime originais e arquivos com licenças que permitam uso no jogo.

A primeira personagem continua orientada pelas imagens fornecidas pelo usuário: rosto delicado e olhos detalhados, cabelo volumoso e opção de orelhas élficas; roupas pastel/góticas elaboradas. A imagem chibi é referência futura, não prioridade inicial.

## Regras de seleção e aprovação

1. Cada candidato precisa de página e imagem individualmente correspondentes.
2. Não reutilizar um link para representar modelos diferentes.
3. Verificar autoria, formato, rig, expressões, licença, modificação e redistribuição.
4. Não usar modelos oficiais extraídos de jogos comerciais nem presumir que fan models tenham direitos de redistribuição.
5. Não baixar ou instalar sem aprovação explícita do usuário.
6. Distinguir referências, candidatos, aprovados, baixados e instalados.

## Biblioteca do guarda-roupa

- [assets/wardrobe/README.md](../wardrobe/README.md) — estrutura, política de importação e direção visual.
- [wardrobe-assets.json](../wardrobe/manifests/wardrobe-assets.json) — manifesto limpo; nenhum modelo antigo permanece cadastrado.
- Estado: nenhum binário de modelo está instalado.

## Histórico de decisão

O usuário rejeitou a seleção anterior de modelos porque as aparências não correspondiam à direção visual desejada e as imagens/links apresentados estavam incorretos ou repetidos. A seleção anterior foi removida. A pesquisa recomeça usando Genshin Impact como referência estética e modelos VTuber 3D originais como possíveis bases técnicas/visuais.
