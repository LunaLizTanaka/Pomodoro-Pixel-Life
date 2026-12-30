# The Sims 3 CAS Studio — plano de implementação

## Objetivo

Criar dentro do Pomodoro Pixel Life uma ferramenta web independente para celular e Chromebook, inspirada no Criar um Sim (CAS) do The Sims 3. O foco inicial é visualizar conteúdo personalizado de aparência do The Sims 3 — cabelo, roupas, acessórios, pele, olhos e maquiagem — sem iniciar o jogo.

A ferramenta será hospedada junto do site do projeto. O processamento dos arquivos deve acontecer no navegador, usando Web Workers e WebAssembly quando apropriado. Por padrão, os arquivos .package escolhidos pela pessoa usuária não serão enviados ao servidor nem commitados no GitHub.

## Estado confirmado em 2026-12-30

- Repositório: https://github.com/LunaLizTanaka/Pomodoro-Pixel-Life
- Branch de trabalho: `feat/life-sim-browser-mvp`
- PR de desenvolvimento existente: #3
- Site: https://lunaliztanaka.github.io/Pomodoro-Pixel-Life/
- O workflow de GitHub Pages executado em 2026-12-29 concluiu build e deploy com sucesso (run 52621023003).
- A branch já possui Vite, TypeScript, Three.js, Web Workers e um leitor Rust/WebAssembly independente para DBPF v2/RefPack do The Sims 3, baseado em Sims-3-Tools (MIT).
- A biblioteca de CC existente foi criada principalmente para objetos/móveis e não constitui um CAS de personagens.

## Limites técnicos identificados — não confundir com suporte pronto

O conversor atual não deve ser anunciado como leitor completo de CC de CAS do The Sims 3.

1. A interface da biblioteca existente informa que o fluxo atual é voltado a conteúdo do The Sims 4.
2. O leitor DBPF implementa descompressão RefPack com limites de tamanho e memória. Isso permite ler os recursos comprimidos, mas não significa que todos os tipos de recurso do TS3 já sejam interpretados. A prévia automática atual procura miniaturas PNG; texturas DDS ainda são inventariadas, mas não aparecem como miniaturas.
3. O exportador atual concentra-se em recursos MODL/MLOD/RCOL e meshes de objetos. Conteúdo de CAS requer outros tipos e relações de recursos, especialmente CASP, GEOM e imagens/texturas associadas.
4. Uma malha de roupa ou cabelo não pode ser simplesmente anexada ao avatar VRM. É necessário compreender o esqueleto, pesos, bind poses, morphs/partes e convenções de corpo do The Sims 3, e então adaptar a malha ao avatar-base.
5. O site hospedado é estático; a hospedagem não deve receber nem armazenar automaticamente os arquivos pessoais de CC.

## Arquitetura proposta

### 1. Área separada: Sims 3 CAS Studio

Adicionar uma entrada própria no Pomodoro Pixel Life, sem substituir nem quebrar o modo de simulação de vida existente. A experiência deve funcionar em telas estreitas, com controles de toque, painéis recolhíveis e uma área 3D central.

### 2. Pipeline de leitura

- Usar o leitor DBPF v2/RefPack independente de `cas-wasm/`, adaptado de `czM000/Sims-3-Tools` (MIT). Não usar o conversor antigo de móveis/CC do The Sims 4 do Pomodoro nem `sims-package2glb` nesta área.
- Implementar e testar descompressão RefPack do The Sims 3 com limites estritos de tamanho e memória.
- Inventariar recursos por type/group/instance e identificar CASP, GEOM, IMG e recursos relacionados.
- Resolver referências TGI entre CASP, malhas e texturas.
- Não interpretar recursos desconhecidos como geometria; exibir estado “não suportado” com identificação do recurso.

### 3. Pipeline de geometria e materiais

- Implementar parser de GEOM e testes com fixtures sintéticas e arquivos autorizados para teste.
- Preservar posições, normais, primeiro canal UV, índices, hashes ósseos, atribuições e pesos.
- Decodificar texturas suportadas e mapear materiais.
- Identificar os dados de rigging/skin weights e a compatibilidade com o esqueleto-base.
- Manter os dados extraídos na memória/IndexedDB local; liberar buffers temporários após cada conversão.

### 4. Personagem-base e encaixe de CC

- Criar um avatar-base de teste com licença adequada ou permitir importar um modelo-base fornecido pela usuária.
- Não distribuir meshes, texturas ou modelos extraídos do jogo.
- Adaptar peças de CAS ao rig-base somente após validar hierarquia óssea, pesos e orientação.
- Permitir ativar/desativar peças e trocar uma categoria de cada vez para evitar sobrecarga no celular.
- Se uma peça não for compatível, mostrar uma mensagem clara em vez de produzir uma prévia enganosa.

### 5. Interface prevista

- Personagem 3D central com rotação de 360° e zoom por gesto.
- Categorias: cabelo, sobrancelhas, olhos, maquiagem, pele, roupa superior, roupa inferior, corpo inteiro, sapatos e acessórios.
- Lista de arquivos importados com nome, categoria inferida, estado de leitura e miniatura quando disponível.
- Filtros, busca, favoritos e comparação de variantes.
- Botões para ocultar/exibir peças e redefinir a personagem.
- Importação de .package e .zip, com processamento local.
- Exportação de backup local do catálogo e metadados, sem redistribuir conteúdo de terceiros.

## Plano de execução e critérios de aceite

### Fase A — inventário TS3
- Criar fixtures DBPF/RefPack e testar identificação dos recursos.
- Testar pacotes de CAS autorizados sem modificar os originais.
- Aceite: relatório de recursos por pacote e identificação explícita dos recursos não suportados.

### Fase B — leitura CASP/GEOM
- Implementar RefPack e parser CASP/GEOM.
- Adicionar testes unitários de limites, offsets, truncamento, índices, UVs e topologia.
- Aceite: extrair uma peça de CAS real de teste e validar a geometria sem depender do jogo aberto.

### Fase C — prévia individual
- Renderizar uma peça extraída com texturas em Three.js.
- Aceite: rotação, zoom e materiais corretos em navegador Android/ChromeOS.

### Fase D — personagem vestível
- Carregar avatar-base, rig e pesos.
- Adaptar cabelo/roupa como primeira categoria, com troca e remoção.
- Aceite: peça acompanha o esqueleto sem deformação grave e sem sobreposição indevida no teste de referência.

### Fase E — CAS móvel
- Adicionar categorias, filtros, variantes, favoritos e persistência local.
- Medir memória, tempo de conversão e estabilidade em celular.
- Aceite: trocar várias peças sem recarregar a página, sem travar a interface e sem enviar CC ao servidor.

### Fase F — publicação
- Integrar a área ao build Vite já publicado no GitHub Pages.
- Executar typecheck, testes, build WASM e build web no GitHub Actions.
- Fazer deploy de preview pela branch de desenvolvimento; não alterar `main` nem fazer merge automático.
- Aceite: link hospedado abre a área CAS Studio em Android e Chromebook e permite importar um pacote de teste local.

## Regras de segurança, privacidade e licenças

- Não incluir arquivos .package, meshes, texturas ou conteúdo extraído de The Sims na biblioteca pública sem permissão de redistribuição verificável. A pasta cas-library/ é a exceção controlada para CC autorizado; arquivos pessoais de teste continuam em cas-tests/packages/, que permanece ignorada pelo Git.
- Não enviar arquivos pessoais para serviços de conversão externos.
- Preservar a atribuição e licença MIT do leitor DBPF/RefPack adaptado de `czM000/Sims-3-Tools`; essa licença não concede direitos sobre conteúdo personalizado ou assets do jogo.
- Respeitar as condições de uso dos criadores de CC; conversão para outro contexto não implica permissão de redistribuição.
- Manter a simulação Pomodoro Pixel Life funcional mesmo se o módulo CAS falhar ao carregar.

## Implementação na branch em 2026-12-30

Criado:
- `cas.html`: página independente e responsiva, com acesso pelo botão CAS Studio no projeto principal.
- `src/cas/main.ts`, `src/cas/worker.ts` e `src/cas/styles.css`: interface móvel, processamento em Web Worker, inventário de recursos, miniaturas e acionamento da prévia 3D.
- `cas-wasm/`: leitor DBPF v2/RefPack para navegador, adaptado de Sims-3-Tools (MIT), com extração limitada de recursos GEOM.
- `src/cas/geom.ts`: parser independente da estrutura RCOL/GEOM com validação de limites e leitura de posições, normais, primeiro UV, índices, hashes ósseos e dados de pesos/atribuições.
- `src/cas/geom-preview.ts`: prévia Three.js individual da malha, com rotação e zoom por toque.
- `tests/sims3-geom.test.ts`: fixtures sintéticas para malha, UVs, índices e truncamento.
- Pipeline Actions compila e testa apenas o leitor TS3 em `public/cas-wasm/` antes do build do site; o conversor legado de objetos TS4 fica fora deste pipeline.

Limites desta entrega:
- A página importa arquivos `.package` individuais de até 50 MB; ZIP/Sims3Pack não estão habilitados nesta versão.
- Os workflows CI e GitHub Pages compilam apenas o leitor Rust/WASM específico do CAS; não executam nem dependem do conversor antigo de móveis/CC do The Sims 4.
- Mostra metadados e miniaturas PNG quando existirem. Pacotes sem thumbnail não são tratados como vazios.
- Identifica recursos CASP e GEOM. Permite abrir prévia 3D individual de um recurso GEOM, mas ainda não aplica texturas nem faz skinning pelos pesos ósseos.
- CASP ainda não é interpretado para associar cada parte às malhas GEOM e recolorações corretas.
- Não existe ainda Sim-base com roupa/cabelo vestíveis nem seleção de categorias CAS. A malha aparece isolada, não vestida em personagem.
- ZIP e Sims3Pack ainda não são aceitos; a primeira etapa importa `.package` individuais de até 50 MB.
- Build, testes CI e validação visual real em Android/ChromeOS após estes commits ainda precisam ser confirmados.

## Próxima implementação técnica

1. Adicionar fixtures de pacotes TS3 reais de teste, com permissão, para validar o leitor e o parser em navegador.
2. Implementar CASP e resolver as referências TGI para GEOM e texturas.
3. Decodificar texturas DDS suportadas e associá-las aos materiais da malha.
4. Resolver o rig adulto e os hashes ósseos; aplicar skinning com os quatro pesos/índices por vértice e avaliar morphs.
5. Montar um avatar-base licenciado e então testar cabelo/roupa como a primeira peça vestível.

Não chamar o módulo de CAS completo antes de CASP, texturas, rigging e pelo menos uma peça vestível terem sido validados numa Sim-base.

## Teste com os dois pacotes fornecidos em 2026-12-30

Os arquivos foram analisados localmente, sem serem adicionados ao GitHub ou enviados ao servidor. A verificação reproduziu a leitura de cabeçalho/índice DBPF e a rotina RefPack presente em `cas-wasm/src/lib.rs`. O ambiente desta sessão não tinha `cargo`/ `rustc`, portanto isto não substitui a execução do binário WASM no navegador nem `cargo test`.

| Pacote | Entradas DBPF | Recursos RefPack | Texturas DDS | CASP | GEOM |
|---|---:|---:|---:|---:|---:|
| `DEFAULT_Stylistroom_Weeb_RandomSimAddict.package` | 8 | 7/7 decodificadas | 4 | 0 | 0 |
| `DEFAULT_CASroom_Wild Forest_RandomSimAddict.package` | 22 | 21/21 decodificadas | 17 | 0 | 0 |

Todas as entradas comprimidas produziram o tamanho descomprimido declarado no índice, sem erro. As texturas identificadas são DDS:
- Stylistroom Weeb: três texturas 512×512 DXT5 e uma 2048×2048 DXT5.
- CASroom Wild Forest: onze texturas 512×512 DXT5, três 2048×2048 DXT5, duas 512×512 DXT1 e uma 256×256 DXT1.

Os dois pacotes contêm recursos de objeto, não peças de CAS: MODL, VPXY, OBJK e OBJD; o Wild Forest também contém MLOD. Nenhum contém CASP ou GEOM, então eles validam a leitura do contêiner e a descompressão, mas **não servem como fixtures para testar roupa/cabelo ou a prévia de malha de CAS**. Os tipos MODL, MLOD, OBJD e OBJK foram adicionados ao inventário com nomes legíveis.

O teste também revelou uma classificação incorreta: a presença de VPXY sozinha fazia um pacote de objeto parecer um slider. A heurística foi corrigida para não usar VPXY como sinal suficiente, e foram adicionados testes unitários para VPXY isolado e BOND.

## Biblioteca pública de CC

A coleção pública foi separada da área local de testes em cas-library/. Ela possui um índice JSON, metadados por item e pastas para cabelos, roupas, acessórios, objetos, móveis, sliders, mods de gameplay e substituições padrão. Um arquivo .package só pode ser hospedado no repositório quando a autorização/licença do criador permitir redistribuição. Quando isso não estiver claro, a biblioteca registra apenas a referência para a página original de download, sem copiar o binário.

- Estrutura e instruções: [cas-library/README.md](../cas-library/README.md).
- Política de publicação e campos do catálogo: [docs/SIMS3-CC-PUBLIC-LIBRARY.md](./SIMS3-CC-PUBLIC-LIBRARY.md).
- cas-tests/packages/ continua sendo exclusivamente uma pasta local de teste e não é sincronizada com a biblioteca pública.

**Estado desta etapa:** estrutura e catálogo inicial criados; nenhum pacote binário foi publicado ainda. Os dois pacotes analisados anteriormente são objetos de Build/Buy (não peças CAS) e só poderão ser hospedados após confirmação das condições de redistribuição do autor.

## Pasta local para arquivos de teste

Foi criada a pasta `cas-tests/packages/` para os arquivos que a usuária deseja testar. Coloque ali cópias dos `.package` que pretende examinar.

- A documentação da pasta está em [cas-tests/README.md](../cas-tests/README.md) e [cas-tests/packages/README.md](../cas-tests/packages/README.md).
- O `.gitignore` exclui o conteúdo de `cas-tests/packages/` dos commits, preservando somente o README. Assim, arquivos de CC, meshes e texturas pessoais não são enviados ao GitHub por engano.
- O CAS Studio ainda não lê essa pasta automaticamente. Com uma cópia local do repositório, selecione os arquivos no botão de importação; no site hospedado, selecione os arquivos diretamente no dispositivo.
- Na versão atual, importe `.package` individual de até 50 MB. ZIP e Sims3Pack ainda não são aceitos.
