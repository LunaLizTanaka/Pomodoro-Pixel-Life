# Auditoria técnica — importação de móveis do The Sims 4

Data da auditoria: 2026-12-29  
Branch analisada: `feat/life-sim-browser-mvp`

## Escopo e evidências

Foram inspecionados o leitor DBPF, a biblioteca/importação de CC, o worker de conversão, o carregamento e posicionamento de móveis, o preview Three.js e oito pacotes presentes em `public/assets/furniture/custom-cc/`.

Pacotes analisados:

| Arquivo | Tamanho | Recursos DBPF | IMG | MODL | MLOD |
|---|---:|---:|---:|---:|---:|
| LUCK.[Jul-101]Cute Star Pillow1.package | 3.16 MB | 69 | 14 | 1 | 3 |
| LUCK.[Jul-104]Cute Kitty Single Bed.package | 2.01 MB | 43 | 6 | 1 | 3 |
| LUCK.[Jul-107]Cute Kitty Cabinet.package | 1.12 MB | 45 | 6 | 1 | 3 |
| LUCK.[Jul-110]Cabinet with door curtain.package | 6.74 MB | 80 | 27 | 1 | 1 |
| LUCK.[Jul-111]Bedside table with bow tie.package | 0.86 MB | 61 | 12 | 1 | 1 |
| LUCK.[Jul-112]Cute wall lamp.package | 3.22 MB | 51 | 8 | 1 | 3 |
| LUCK.[Jul-113]Circular photo frame.package | 3.24 MB | 81 | 18 | 1 | 3 |
| LUCK.[Jul-114]Hanging cloth on the wall.package | 3.45 MB | 67 | 14 | 1 | 1 |

Todos os oito arquivos têm assinatura DBPF e versão 2.1. Os registros de modelo e textura são comprimidos com marcador `0x5A42` (zlib). Os pacotes também contêm recursos de catálogo/definição, footprint, slots, rig e tabelas de strings. Portanto, não são simplesmente malhas e imagens independentes.

> Esta auditoria confirma a estrutura dos índices e os tamanhos dos recursos. Ela não afirma que os payloads binários de todas as malhas foram decodificados e comparados visualmente: isso exige executar e instrumentar o conversor WASM com os arquivos reais.

## Diagnóstico do pipeline atual

### 1. DBPF não é ZIP e não é GLB

O DBPF contém um cabeçalho, payloads de recursos possivelmente comprimidos e um índice que liga cada recurso à chave `(type, group, instance)`. A leitura do índice só identifica os recursos; não reconstrói o objeto.

O código `src/game/dbpf.ts` é explicitamente um leitor de inventário: valida o cabeçalho/índice, mas não descompacta nem interpreta payloads. Além disso, o rótulo de `MODL`/ `MLOD` como “malha” é simplificado demais: `MODL` pode ser um descritor de LOD e os chunks RCOL referenciam buffers, formatos de vértice, índices e materiais.

### 2. A conversão precisa reconstruir a rede de recursos RCOL

Um objeto Build/Buy pode relacionar:
- `MODL`: descritor de modelo/LOD;
- `MLOD`: grupos de malha por LOD;
- `VRTF`, `VBUF`, `IBUF`: formato, vértices e índices;
- `MATD` e `MTST`: materiais e estados/conjuntos de materiais;
- `IMG`: texturas, incluindo diffuse e mapas auxiliares;
- `OBJD`, `COBJ` e dados associados: definição e catálogo;
- `FTPT`: footprint/área de ocupação;
- `RSLT`/slot data: pontos de encaixe;
- `LITE`: propriedades de iluminação, quando presentes.

Uma falha em resolver referências RCOL, fatias de buffers, índices ou vínculos de material pode gerar triângulos espúrios, peças ausentes, cores erradas ou objetos visualmente “explodidos”.

### 3. Riscos conhecidos de decodificação que precisam de testes explícitos

A documentação técnica de formatos e o projeto independente `sims-package2glb` descrevem armadilhas específicas do TS4:
- As referências de chunks RCOL são relativas ao chunk que as contém; tratá-las como offsets absolutos liga chunks errados.
- Vários grupos de malha podem compartilhar os mesmos VBUF/IBUF. É necessário recortar a fatia de cada grupo com offsets e contagens corretos.
- O buffer de índices usa codificação delta; deve ser reconstruído antes de extrair a fatia de cada grupo.
- Posições de vértice usam componentes homogêneos (x, y, z, w), não apenas XYZ simples.
- Texturas TS4 com assinatura DST5 não devem ser decodificadas como DXT5 comum: a disposição de planos alpha/cor é diferente e produz ruído/colorização incorreta se ignorada.
- Normal maps precisam preservar canais e convenção de orientação; o canal verde DirectX pode precisar ser invertido ao exportar para glTF.
- O material default pode apontar para fora do pacote. Recolors podem trazer materiais/texturas adicionais, portanto seguir apenas o material default pode produzir objeto sem textura.

Esses pontos são hipóteses técnicas prioritárias para conferir no código Rust/WASM real. Não se deve declarar que qualquer um deles é a causa comprovada de um glitch específico sem capturar o recurso e validar o resultado.

### 4. O posicionamento no jogo descarta semântica importante do objeto

Em `src/game/game-app.ts`, `loadPlacedFurnitureRuntime()`:
- carrega o primeiro `gltf.scene` sem metadados semânticos de objeto;
- mede a bounding box e normaliza o maior eixo para um valor heurístico baseado no nome;
- centraliza X/Z e alinha o menor Y ao chão;
- aplica a mesma lógica para móveis de chão e objetos de parede.

Isso é incompatível com alguns dos pacotes presentes. Luminária de parede, porta-retrato e tecido de parede não devem ser automaticamente colocados no piso. O nome do arquivo não é uma fonte confiável de categoria, escala, origem ou orientação. A normalização uniforme preserva proporções, mas pode destruir escala relativa e ponto de ancoragem esperados pelo autor.

Também se calcula o collider como uma caixa alinhada aos eixos da cena a partir da bounding box. Isso é uma aproximação; não representa footprint poligonal, slots, recortes ou a orientação original do objeto.

### 5. A biblioteca armazena somente GLB

`CcLibraryAssetRecord` persiste nome, origem e Blob GLB. Ela não persiste:
- chaves DBPF e relação entre recursos;
- LODs e grupo de malha selecionado;
- variantes/recolors/swatch;
- transform/origem/âncora e classe de posicionamento;
- footprint e slots;
- materiais/estados e mapa de dependências;
- relatório de validação da conversão.

Depois da conversão, o jogo não tem como recuperar essas informações sem reabrir o pacote.

## Mudanças necessárias

### Fase A — Instrumentação e classificação (antes de alterar o decodificador)

1. Corrigir o inventário para classificar tipos relevantes (COBJ, OBJD, FTPT, RSLT, LITE, STBL, RIG, MATD/MTST, GEOM e IMG) em vez de mostrar tudo como desconhecido.
2. Exportar um relatório local de diagnóstico por pacote: chaves, grupos, instâncias, compressão, tamanhos, recursos relacionados e avisos.
3. No conversor WASM, emitir diagnósticos por etapa: DBPF, decompress, RCOL graph, mesh groups, LOD selection, material binding, texture decode, GLB validation.
4. Guardar o relatório JSON junto ao GLB na biblioteca IndexedDB. Não enviar os arquivos para servidor.

### Fase B — Corrigir a reconstrução 3D

1. Validar resolução de referências relativas RCOL e detecção de ciclos/referências ausentes.
2. Reconstruir buffers compartilhados e índices delta; validar todos os offsets/contagens contra os limites do buffer.
3. Preservar normais, tangentes, UVs, winding, transformações homogêneas e grupos de material.
4. Decodificar DST1/DST5/ATI2 e mipmaps conforme o formato real; mapear corretamente diffuse, normal, specular e demais mapas suportados.
5. Resolver recolors por Object Catalog/OBJD e vínculos MATD/MTST, apresentando variantes selecionáveis em vez de misturá-las ou escolher arbitrariamente.
6. Selecionar LOD apropriado e manter pelo menos LOD alto e LOD de distância quando disponíveis, se o custo de memória permitir.
7. Validar GLB exportado: cenas, meshes, materiais, texturas, UVs, normais, bounding box e ausência de geometria não finita.

### Fase C — Modelo de objeto e posicionamento

Criar um manifesto de asset separado do GLB, por exemplo:
- `category`: floor, wall, ceiling, surface/decor, modular;
- `anchor`: floor-center, wall-back, ceiling, tabletop;
- `sourceTransform`: origem, rotação e escala de referência;
- `dimensions`: dimensões físicas em unidades do jogo;
- `footprint`: polígono/caixa de ocupação;
- `slots`: pontos de encaixe;
- `variants`: materiais/swatches disponíveis;
- `lods`: referências às malhas exportadas.

O posicionador deve usar esse manifesto. Itens de parede precisam de modo de colocação em parede e altura/offset próprios; itens de superfície precisam de slots; itens de chão precisam respeitar footprint. A escala padrão deve preservar a escala de origem, oferecendo ajuste manual, e não inferir tamanho pelo nome.

### Fase D — Testes de regressão com o corpus real

Usar os oito pacotes deste diretório como corpus fixo local, sem redistribuir CC fora do repositório onde a usuária já os colocou. Para cada um:
- gerar GLB e relatório;
- abrir o GLB no preview;
- verificar contagem de meshes, grupos, materiais e texturas;
- comparar dimensões e orientação;
- colocar no cômodo usando a âncora/categoria correta;
- verificar footprint, colisão e restauração após reload.

Adicionar também fixtures sintéticas para referências RCOL relativas, buffers compartilhados, índices delta, DST5, material default externo e objeto de parede.

## Próxima etapa de implementação

A prioridade é localizar e revisar o código-fonte Rust que gera `wasm/sims_converter.js`/WASM. O worker TypeScript apenas chama `convert_package_assets()`; não contém o parser real. Sem esse código e sem logs do conversor não é seguro corrigir o decoder no escuro.

Em paralelo, o posicionador deve deixar de tratar todos os assets como móveis de chão. A classificação semântica precisa vir dos recursos do pacote, e não do nome do arquivo.

## Referências técnicas

- The Sims 4 Modders Reference — DBPF: https://thesims4moddersreference.org/reference/dbpf-format/
- The Sims 4 Modders Reference — File Types: https://thesims4moddersreference.org/reference/file-types/
- Sims 4 Modding Archive (SimsEdit): https://github.com/SimsEdit/Sims-4-Modding-Docs
- Mod The Sims — RCOL: https://modthesims.info/wiki.php?title=Sims_4%3ARCOL
- Mod The Sims — MLOD: https://modthesims.info/wiki.php?title=Sims_4%3A0x01D10F34
- infinition/sims-package2glb (MIT): https://github.com/infinition/sims-package2glb

O projeto `sims-package2glb` é uma referência independente útil para formatos e casos-limite, não uma prova de que seu código pode ser incorporado sem revisão. Antes de reutilizar código, conferir a licença MIT, preservar avisos e revisar compatibilidade e dependências. Assets extraídos continuam sujeitos à licença de seus criadores.
