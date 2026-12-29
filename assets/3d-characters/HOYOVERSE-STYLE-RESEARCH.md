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

## Próximos passos

1. Receber imagens de referência do usuário e extrair características visuais (não copiar personagens/assets).
2. Definir um padrão de qualidade para rosto, olhos, cabelo, roupas, materiais e iluminação.
3. Testar as bases CC0/CC BY em Blender e no protótipo web, mantendo cada licença documentada.
4. Construir uma base anime original com peças modulares e expressões faciais.
5. Validar desempenho no Chrome/ChromeOS antes de ampliar a biblioteca.

Pesquisa documental inicial; nenhum asset foi baixado, incorporado ou testado no projeto nesta etapa.
