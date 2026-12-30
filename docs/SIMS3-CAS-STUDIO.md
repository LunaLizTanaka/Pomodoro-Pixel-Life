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
- A branch já possui Vite, TypeScript, Three.js, Dexie/IndexedDB, um Web Worker de importação e um núcleo Rust/WebAssembly adaptado de sims-package2glb.
- A biblioteca de CC existente foi criada principalmente para objetos/móveis e não constitui um CAS de personagens.

## Limites técnicos identificados — não confundir com suporte pronto

O conversor atual não deve ser anunciado como leitor completo de CC de CAS do The Sims 3.

1. A interface da biblioteca existente informa que o fluxo atual é voltado a conteúdo do The Sims 4.
2. O leitor DBPF reconhece o marcador de compressão associado a pacotes do The Sims 3, mas a implementação atual preserva esse payload como bytes opacos; isso não equivale a implementar a descompressão RefPack necessária para converter todos os recursos do TS3.
3. O exportador atual concentra-se em recursos MODL/MLOD/RCOL e meshes de objetos. Conteúdo de CAS requer outros tipos e relações de recursos, especialmente CASP, GEOM e imagens/texturas associadas.
4. Uma malha de roupa ou cabelo não pode ser simplesmente anexada ao avatar VRM. É necessário compreender o esqueleto, pesos, bind poses, morphs/partes e convenções de corpo do The Sims 3, e então adaptar a malha ao avatar-base.
5. O site hospedado é estático; a hospedagem não deve receber nem armazenar automaticamente os arquivos pessoais de CC.

## Arquitetura proposta

### 1. Área separada: Sims 3 CAS Studio

Adicionar uma entrada própria no Pomodoro Pixel Life, sem substituir nem quebrar o modo de simulação de vida existente. A experiência deve funcionar em telas estreitas, com controles de toque, painéis recolhíveis e uma área 3D central.

### 2. Pipeline de leitura

- Reutilizar o leitor de contêiner DBPF onde for compatível.
- Implementar e testar descompressão RefPack do The Sims 3 com limites estritos de tamanho e memória.
- Inventariar recursos por type/group/instance e identificar CASP, GEOM, IMG e recursos relacionados.
- Resolver referências TGI entre CASP, malhas e texturas.
- Não interpretar recursos desconhecidos como geometria; exibir estado “não suportado” com identificação do recurso.

### 3. Pipeline de geometria e materiais

- Implementar parser de GEOM e testes com fixtures sintéticas e arquivos autorizados para teste.
- Preservar UVs, normais, grupos de vértices, índices e submeshes.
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

- Não incluir arquivos .package, meshes, texturas ou conteúdo extraído de The Sims no repositório.
- Não enviar arquivos pessoais para serviços de conversão externos.
- Preservar atribuição e licença do código adaptado de sims-package2glb (MIT); essa licença não concede direitos sobre conteúdo de terceiros.
- Respeitar as condições de uso dos criadores de CC; conversão para outro contexto não implica permissão de redistribuição.
- Manter a simulação Pomodoro Pixel Life funcional mesmo se o módulo CAS falhar ao carregar.

## Implementação na branch em 2026-12-30

Criado:
- `cas.html`: página independente e responsiva, com acesso pelo botão CAS Studio no projeto principal.
- `src/cas/main.ts`, `src/cas/worker.ts` e `src/cas/styles.css`: interface móvel, processamento em Web Worker, lista de recursos e miniaturas extraídas.
- `cas-wasm/`: leitor DBPF v2 e decodificador RefPack para browser, adaptado de Sims-3-Tools (MIT), com testes unitários.
- Pipeline Actions separado para testar e compilar o leitor TS3 em `public/cas-wasm/` antes de publicar GitHub Pages.

Limites desta entrega:
- A página importa arquivos `.package` individuais de até 50 MB; ZIP/Sims3Pack não estão habilitados nesta versão.
- Mostra metadados e miniaturas PNG quando existirem. Pacotes sem thumbnail não são tratados como vazios.
- Identifica recursos CASP e GEOM, mas ainda não interpreta os campos internos do CASP nem renderiza malhas GEOM.
- Não existe ainda personagem-base com roupas/cabelos vestíveis, seleção de categorias CAS ou preview 3D de peça.
- Build e testes CI após estes commits ainda precisam ser confirmados.

## Próxima implementação técnica

1. Adicionar fixtures TS3 reais e sintéticas autorizadas para validar index/RefPack no browser.
2. Implementar parser CASP e resolver seus TGI de GEOM/texturas.
3. Portar a leitura GEOM usando como referência documentada o Blender Sims 3 GEOM Tools, preservando posição, normais, UVs, vertex IDs, quatro pesos/índices ósseos e morph data.
4. Renderizar primeira malha CAS extraída em Three.js, antes de tentar vestir uma Sim.
5. Depois integrar um rig/base compatível e trocar uma peça por categoria.

Não chamar o módulo de CAS completo antes da prévia 3D de CASP/GEOM e do encaixe de uma peça em uma personagem terem sido validados.