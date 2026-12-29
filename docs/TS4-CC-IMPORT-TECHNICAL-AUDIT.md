# The Sims 4 CC — estrutura, conversão e integração

Atualizado em 29/12/2026. Branch de trabalho: `feat/life-sim-browser-mvp`.

## Escopo da investigação

A análise foi feita sobre o conversor Rust/WebAssembly real em `wasm-converter/`, a integração TypeScript/Three.js e onze pacotes de CC que já pertencem ao projeto, em `public/assets/furniture/custom-cc/`.

Os onze arquivos são DBPF 2.1, com recursos de modelo `MODL`/`MLOD`, imagens `IMG`, catálogo `COBJ`, definição `OBJD`, footprint `FTPT`, slots `RSLT`, tabelas de strings e outros dados. Tamanho e contagem variam por pacote; o inventário inicial está registrado acima no histórico desta auditoria.

**Importante:** DBPF é um contêiner/indexador de recursos. O objeto não é um único modelo 3D. A definição de catálogo, a definição do objeto, os recursos geométricos, materiais/texturas, slots e footprint precisam ser relacionados pelas chaves de recurso.

## Relações de recursos que o jogo precisa respeitar

### Catálogo e definição

- `COBJ` (`0x319E4F1D`) descreve a entrada de catálogo e guarda propriedades de Build/Buy como flags de colocação, conjunto de tipos de slot, tamanho de decoração de slot, cores de swatch e uma chave fallback de objeto.
- O `SlotTypeSet` do COBJ aponta para um recurso XML `0x3F163505` (`slot_type_set`). Esse XML lista os nomes de `slot_type` que o objeto aceita e pode ter um recurso SimData companheiro `0x545AC67A`. Cada tipo de slot XML usa o tipo `0x69A5DAA4`.
- Um encaixe especial exige interseção entre os nomes de tipos aceitos pelo objeto e os tipos fornecidos pelo conjunto do slot do recipiente. Igualdade de tamanho não substitui essa regra.
- Para a classificação inicial, `PlacementFlagsLow & 0x08` indica anexação ao teto e `PlacementFlagsLow & 0x06` indica altura fixa/variável para anexação à parede. `0x100` é a regra de visibilidade com paredes baixadas, não a categoria de parede.
- `SlotDecoSize` indica a classe de tamanho que o item pode ocupar em slots de superfície (0 = grande sem encaixe comum; 1 = pequeno; 2 = médio; 3 = grande decoração). Não deve ser usado como âncora padrão do próprio objeto.
- `OBJD` (`0xC0DB5AE7`) é uma tabela de propriedades com offsets relativos aos valores. Ela liga a entrada do objeto aos recursos de modelo, rig, slots, footprint, componentes, tuning e variante de material.
- O vínculo entre uma swatch de `COBJ` e a sua definição `OBJD` é feito pelo instance ID. O código não deve combinar registros diferentes por posição no arquivo ou nome de pacote.
- O TGI completo é `(type, group, instance)`; não basta comparar apenas o instance.
- A serialização depende do recurso. Algumas listas marcadas como *swapped ITG* em `OBJD` e referências de materiais usam a transformação de palavras de 32 bits implementada nos parsers específicos desses recursos.
- Já o `ResourceKey` em `ContextData` RCOL v3 segue ITG padrão: `UInt64 instance` little-endian, depois `type` e `group`, sem rotação. Aplicar a transformação de OBJD a essas chaves impede que referências delayed encontrem o recurso DBPF correto.

### Modelo e materiais

- `MODL` fornece a descrição/associação de níveis de detalhe; `MLOD` contém grupos de geometria. Um descritor pode apontar para chunks internos ao próprio RCOL ou para recursos DBPF externos através de referências delayed.
- RCOL relaciona os grupos às estruturas de formato de vértice, buffers e índices (`VRTF`, `VBUF`, `IBUF`) e aos materiais. No ContextData v3, a tabela distingue chaves de chunks públicos/privados, referências externas comuns e referências delayed. `ChunkReference` codifica o tipo no nibble superior e o índice baseado em 1 nos bits inferiores; o índice privado é relativo ao prefixo de chunks públicos, e o tipo delayed aponta para a tabela de recursos adiados.
- Referências internas de RCOL não são deslocamentos relativos ao chunk atual: são índices tipados para as tabelas de objetos/chunks. Grupos podem compartilhar buffers; offsets de stream e contagens de vértices/índices precisam ser limitados e validados.
- Materiais usam referências a recursos; a comparação apenas por instance ID é insuficiente.
- Os formatos VRTF são interpretados pelo código declarado no descritor; IBUF distingue índices 16/32 bit, diferencial e tipo de primitiva.
- A seleção do MODL escolhe o melhor LOD visual disponível (high, depois medium/low) e exclui IDs de shadow LOD.
- As referências de textura também precisam preservar type e group. A normalização de instance deve seguir o layout específico de cada recurso: não aplicar a regra de listas swapped ITG a ResourceKey padrão de RCOL ContextData.
- O conversor suporta um conjunto delimitado de imagens e formatos comprimidos. ATI2/BC5 agora é reconhecido como mapa normal de dois canais. Isso não equivale a afirmar suporte universal a todos os formatos de textura do jogo, estados de material ou recolors.

### Footprints e slots

- `FTPT` pode conter polígonos de footprint/roteamento ou apontar para outro recurso de footprint por TGI. Esse recurso referenciado pode estar no próprio pacote ou em conteúdo/base game externo.
- `RSLT` contém arrays de rotas, recipientes (slots de superfície), efeitos, alvos de cinemática inversa e cones. Cada slot guarda hashes de nome/osso, transform 3D, e, quando é um recipiente, tamanho, SlotTypeSet, trava de direção e hash legado.
- Os offsets de slot podem acrescentar posição/rotação para instâncias; estes arrays também são preservados.
- A definição `OBJD` referencia o recurso RSLT que pertence ao objeto; cada slot do tipo container pode, por sua vez, referenciar um conjunto `SlotTypeSet` do catálogo.
- `client_only_parenting` e `force_full_footprint_checks` do XML SlotTypeSet são extraídos e preservados. A trava de direção do RSLT também é preservada.
- Quando um footprint é um template externo não presente no pacote, o cliente não deve usar o footprint de outro objeto como substituto. Usa uma aproximação por bounding box até que a dependência seja resolvida.
- A colisão atualmente usa o AABB do polígono de footprint quando ele está disponível, não a simulação completa de polígonos/roteamento do jogo original.

## Problemas corrigidos nesta rodada

1. **Leitura do catálogo recente:** os arquivos testados usam COBJ versão 26, CatalogCommon versão 11 e AuralProperties versão 5. O parser agora entende o layout específico de v3, v4 e v5; v3 tem instance de ambience + override (9 bytes), v4 tem 1 byte e v5 tem 2 bytes. A leitura anterior avançava o cursor pelo comprimento errado e deslocava os flags de colocação.
2. **Dados de posicionamento:** a leitura COBJ agora preserva registros por swatch, incluindo flags, SlotTypeSet e SlotDecoSize; não combina flags de vários registros com OR.
3. **OBJD:** foi adicionado parser da tabela de propriedades, para preservar model/rig/slot/footprint/tuning/components/materialVariant/price/environment score e ligar as entradas de catálogo pela instance ID.
4. **Slots RSLT e tuning de slots:** o parser lê rotas, recipientes, efeitos, alvos IK, cones, transforms, slot size, SlotTypeSet, direction lock, hashes e offsets. Também extrai os nomes e campos XML de `SlotTypeSet` e `SlotType`, identifica SimData companheiro por instance e preserva sua chave/tamanho.
5. **Grafo de modelo/LOD:** as referências de RCOL agora distinguem chunks públicos, privados e recursos delayed usando os índices definidos pelo formato. As chaves delayed de ContextData são lidas em ITG padrão (sem word-swap). Quando o MODL aponta para um MLOD externo, o conversor resolve o TGI completo dentro do mesmo DBPF e agrega apenas o LOD visual escolhido; não confunde LODs de sombra nem objetos de outro grupo.
6. **Geometria:** os campos Format de VRTF são interpretados explicitamente; IBUF suporta índices de 16/32 bits, diferencial e triangulação de listas, strips, fans e quads. Malhas com índices fora de faixa são rejeitadas em vez de terem índices removidos e topologia alterada.
7. **Footprint:** os recursos FTPT são preservados individualmente por chave, com suas referências a templates. A integração tenta resolver os encadeamentos referenciados pelo OBJD e evita substituir uma dependência externa por footprint sem relação.
8. **Materiais:** o parser compara recursos por chave completa e aplica normalização somente nos campos de material/OBJD que usam listas swapped ITG. O teste de RCOL confirma que ContextData ITG padrão mantém o UInt64 instance intacto.
9. **Texturas:** foi adicionado suporte ATI2/BC5 como normal map, mantendo o tratamento de canal necessário para conversão em glTF.
10. **Integração no jogo:** o GLB é armazenado junto de um manifesto JSON no IndexedDB. O jogo passou a preservar escala relativa/origem X/Z em vez de inferir uma escala pelo nome do arquivo. Há pontos de ancoragem de piso, parede, teto e superfície; itens de parede/teto não bloqueiam a caminhada.

## Verificação com o corpus do projeto

A suíte Rust inclui:
- leitura COBJ e OBJD dos onze pacotes;
- fixture binária sintética de RSLT com recipiente e cone, incluindo seus offsets;
- associação entre COBJ e OBJD por instance;
- verificação de referências a modelos em OBJD;
- leitura de FTPT direto ou referências a templates;
- conversão dos onze pacotes em GLB, inclusive MLOD externo referenciado por MODL delayed;
- validação estrutural e geométrica dos GLBs (magic, versão 2, tamanho, JSON, meshes, nodes, scenes, primitivas, contagem de vértices/índices triangulados e bounds POSITION finitos não degenerados);
- testes unitários para offsets truncados, referências RCOL públicas/privadas/delayed, ordem ITG de ContextData, TGI específico de OBJD/material, metadados e geometrias inválidas.

A suíte TypeScript inclui testes de manifesto, associação COBJ/OBJD, resolução de footprint, compatibilidade por tipo compartilhado, incompatibilidade, conjunto não resolvido e fallback genérico por tamanho apenas para decoração comum. O resultado definitivo do CI deve ser consultado na execução que corresponde ao HEAD da branch.

## O que já funciona no Pomodoro Pixel Life

- Importação de `.package` e ZIP com pacotes.
- Inventário DBPF no Worker e conversão em segundo plano para GLB via WASM.
- Biblioteca local IndexedDB que guarda GLB e manifesto.
- Preview e colocação no cômodo.
- Categoria de ancoragem inicial inferida das flags documentadas do catálogo (parede/teto); `SlotDecoSize` é preservado em separado.
- Controles de âncora e altura no modo Construção.
- Dados RSLT, XML SlotTypeSet/SlotType e chaves/tamanhos dos SimData companheiros são preservados junto ao manifesto local.
- Encaixe especial aceita somente quando os conjuntos de SlotType do item e do slot têm pelo menos um nome em comum. Conjuntos XML incluídos no próprio pacote são lidos; há também uma pequena tabela local de conjuntos-base conhecidos.
- Para a família genérica de slots de decoração (`_gameplaySlot_Deco_Small/Medium/Large`), itens sem SlotTypeSet próprio podem usar o SlotDecoSize como fallback, respeitando SlotSize.
- Footprint de piso é usado como origem para uma caixa de colisão aproximada quando a referência está disponível.
- GLBs separados por instância de modelo; o conversor não junta modelos não relacionados na mesma cena.

## Limitações que permanecem

Isto ainda não é uma implementação do motor de objetos do The Sims 4. A conversão preserva e usa uma parte crescente da semântica de Build/Buy, mas o jogo não executa todo o sistema original.

- **Swatches/recolors:** cores e identificadores de catálogo são preservados, mas a UI ainda não oferece uma troca confiável de material por swatch. Para isso, é necessário resolver corretamente MaterialVariant, MTST/estados e os vínculos de cada material à swatch.
- **Slots:** a primeira camada de compatibilidade por tipo foi implementada. O jogo compara os nomes de `slot_type` do SlotTypeSet do objeto com os nomes do conjunto referenciado pelo slot RSLT; incompatibilidades e referências desconhecidas são rejeitadas, sem presumir encaixe só pelo tamanho. Os XML encontrados dentro do pacote são extraídos, conjuntos-base conhecidos têm uma tabela explícita limitada e a decoração genérica pode usar SlotDecoSize/SlotSize. O encaixe pai-filho, desencaixe, rotação bloqueada e remoção em cascata continuam ativos.
- **SimData:** o parser identifica recursos `0x545AC67A`, preserva sua chave e tamanho e associa companheiros XML por instance, mas ainda não decodifica o formato binário SimData nem valida todos os campos XML contra o schema correspondente. Portanto, flags avançadas e regras dependentes de SimData ainda são incompletas.
- **SlotTypeSet externo:** quando um conjunto customizado ou do jogo-base não está no pacote nem na tabela local, o jogo falha de forma segura e não tenta encaixar o item por aproximação. Ainda falta resolver dependências de múltiplos pacotes/instalação-base; a tabela de conjuntos-base atual é deliberadamente pequena.
- **Footprint:** templates externos ao pacote não são baixados nem resolvidos automaticamente; usa-se bounding box segura em vez de footprint poligonal exato. Mesmo footprints locais ainda são aproximados para colisão pelo AABB.
- **Interações/tuning:** o nome e identificador de tuning são metadados, não um script de interação. Sentar, dormir, abrir portas/gavetas, usar eletrodomésticos e animações requerem lógica equivalente própria no Pomodoro Pixel Life.
- **LOD:** o conversor segue os descritores MODL e escolhe o primeiro nível visual disponível por prioridade (high, depois medium e low), excluindo variantes de sombra. Ainda não há streaming automático de LOD por distância durante a execução.
- **Texturas:** formatos não reconhecidos, mapas auxiliares e estados de shader ainda podem exigir trabalho específico. Não se deve assumir suporte universal a DST5 ou a todos os formatos/estados apenas por um pacote ter sido convertido.
- **Posicionamento:** itens de parede/teto usam âncoras iniciais derivadas das flags; superfícies usam os slots RSLT e SlotTypeSet quando resolvidos. `force_full_footprint_checks` é preservado, mas a verificação poligonal exata e a prevenção de interseções ainda não estão completas. Também faltam snapping de parede por segmentos/alturas e grade configurável.
- **Semântica e dependências:** COBJ/OBJD/FTPT externos ou compartilhados podem apontar para recursos do jogo base ou outros pacotes. O browser não possui a instalação completa do The Sims 4 para resolver todo esse grafo automaticamente.

## Próximas etapas técnicas recomendadas

1. Decodificar SimData e validar os campos de SlotTypeSet/SlotType usando os schemas oficiais correspondentes.
2. Resolver dependências de XML, SimData, FTPT e RSLT por TGI entre múltiplos pacotes selecionados e conteúdos-base autorizados.
3. Implementar geometria de colisão poligonal rotacionada, `force_full_footprint_checks` e prevenção de interseções entre irmãos.
4. Mapear MaterialVariant, MTST, estados MATD, COBJ swatches e texturas para seleção efetiva de recolors na UI.
5. Resolver LODs de distância e texturas auxiliares com orçamento de memória.
6. Criar um catálogo de ações próprias do Pomodoro Pixel Life, mapeando tuning conhecido para comportamentos implementados (sem executar scripts do The Sims).

## Referências de formato e implementação

- The Sims 4 Modders Reference — DBPF: https://thesims4moddersreference.org/reference/dbpf-format/
- The Sims 4 Modders Reference — File Types: https://thesims4moddersreference.org/reference/file-types/
- Sims 4 Modding Archive (SimsEdit): https://github.com/SimsEdit/Sims-4-Modding-Docs
- Mod The Sims — RCOL: https://modthesims.info/wiki.php?title=Sims_4%3ARCOL
- Mod The Sims — MLOD: https://modthesims.info/wiki.php?title=Sims_4%3A0x01D10F34
- Sims 4 Tools / s4pi: https://github.com/s4ptacle/Sims4Tools
- Binary Templates for Sims 4: https://github.com/Llama-Logic/Binary-Templates
- infinition/sims-package2glb (MIT): https://github.com/infinition/sims-package2glb

O código s4pi/Sims4Tools foi usado como referência de formato, não incorporado ao projeto. Não foram copiados assets ou código GPL. O projeto MIT foi consultado como referência, sem incorporar código/arquivos nesta rodada. Os pacotes CC originais continuam sob os termos de seus criadores.
