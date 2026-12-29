# Biblioteca de móveis 3D

## Direção visual

O projeto segue uma direção **Maxis Match-inspired**: silhuetas simples e legíveis, bordas suaves, volumes arredondados, materiais foscos e uma paleta pastel coerente com a interface. Isso é uma referência estética, não uma afiliação com The Sims, Maxis ou EA.

### Pacote de referência preferido

**Furniture Asset Pack 3D — Aline**  
https://ladoncha.itch.io/furniture-asset-pack

A página do criador descreve um conjunto modular low-poly, macio e pastel, com formatos GLTF, FBX, OBJ, DAE e STL. A página declara licença CC0 1.0 e informa que não foi usada IA generativa. O arquivo compactado anunciado tem 62 MB. É a referência visual escolhida; os modelos individuais ainda não foram incorporados ao repositório.

### Pacote técnico temporário

**Bedroom and Living Room Furniture — 3DAssets.dev**  
https://3dassets.dev/packs/bedroom-and-living-room-furniture

Este conjunto contém 55 GLBs CC0, usa metros e eixo Y para cima, e tem tamanho total anunciado de aproximadamente 4,5 MB. O manifesto indica que os 55 modelos foram gerados com IA. É mais realista que a direção Maxis Match-inspired; no protótipo é usado apenas para validar escala, carregamento GLB e animações rígidas. Alguns modelos, como a escrivaninha, oferecem clipes `open` e `close`.

### Outra fonte CC0

**Quaternius — Furniture Pack**  
https://quaternius.com/packs/furniture.html

São 23 modelos em FBX, OBJ e Blend sob CC0. É uma fonte alternativa para peças low-poly; cada modelo deve ser convertido e testado antes de entrar na cena.

## Uso de conteúdo personalizado de The Sims

Conteúdo personalizado criado para The Sims 4 não é automaticamente liberado para uso em outro jogo ou site. A política de mods da EA rege distribuição de mods para The Sims; a licença do criador continua sendo essencial para saber se uma malha pode ser convertida, modificada e redistribuída fora do jogo.

Regras deste repositório:
- Usar CC de The Sims como referência de arte, proporção, organização e interação.
- Só incorporar malhas de criadores quando a licença individual autorizar expressamente uso fora do The Sims, conversão e redistribuição, ou quando houver autorização escrita.
- Não incluir arquivos `.package`, conteúdo extraído dos jogos ou meshes de CC sem permissão.
- Não sugerir afiliação ou aprovação pela EA, Maxis ou The Sims.
- Para cada asset, registrar autor, origem, URL, licença, atribuição e eventuais restrições.

Referências:
- EA — Política de Modificações: https://help.ea.com/pt-br/articles/the-sims/the-sims-4/mods-policy/
- Sims 4 Studio — recursos de exportação de mesh e integração com Blender: https://www.sims4studio.org/
- Creative Commons CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/

O Sims 4 Studio pode ajudar criadores a inspecionar/editar conteúdo do próprio fluxo de The Sims, mas exportar uma malha não concede permissão para reutilizá-la fora do jogo. O runtime do Pomodoro Pixel Life não depende do Sims 4 Studio.

## Adicionar um móvel Maxis Match-inspired

1. Coloque os arquivos GLB ou GLTF selecionados em `public/assets/furniture/maxis-match/`. Para GLTF com arquivos de textura ou BIN externos, preserve a estrutura relativa do pacote.
2. Edite `catalog.json` na mesma pasta.
3. Adicione um item com `id`, `file`, `position`, `rotation` e, quando aplicável, `interaction`.
4. Para substituir um móvel atual, use um destes IDs: `bed`, `desk`, `sofa` ou `phone`. O modelo local substitui o modelo técnico remoto de mesmo ID.
5. Use `interaction` para associar a peça a uma interação existente: `bed`, `desk`, `sofa`, `phone`, `kitchen`, `bathroom` ou `plant`.
6. O carregador lê clipes de animação incorporados no GLB/GLTF e os disponibiliza pelo nome do clipe. A escrivaninha técnica já demonstra `open` e `close`.
7. Confira as dimensões em metros com a altura de referência de 1,70 m do avatar. Colisores, navegação e pontos de encaixe ainda são dados separados do modelo visual.

O catálogo inicial da pasta está vazio de propósito: não inventamos nomes de arquivos internos do ZIP da Aline nem adicionamos binários grandes sem selecionar e otimizar as peças necessárias.
