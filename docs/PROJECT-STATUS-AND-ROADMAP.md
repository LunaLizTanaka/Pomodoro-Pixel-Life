# Estado do projeto e plano de desenvolvimento

> Documento de continuidade do Pomodoro Pixel Life. Atualizar este arquivo quando uma funcionalidade mudar de estado. "Planejado" não significa implementado ou testado.

## 1. Estado do repositório

- Repositório: https://github.com/LunaLizTanaka/Pomodoro-Pixel-Life
- Branch de trabalho: `feat/life-sim-browser-mvp`
- Pull request: #3 — https://github.com/LunaLizTanaka/Pomodoro-Pixel-Life/pull/3
- Branch de destino: `main`
- Política de trabalho: desenvolver na branch de funcionalidade; não alterar `main`, não fazer merge e não fechar a PR sem autorização explícita.
- Última revisão deste documento: 2026-12-29.
- Commit de referência conhecido antes desta atualização: `a4ddf248aaa8519f221e45fc8937cf4395a9dbec`.
- Publicação GitHub Pages conhecida: https://lunaliztanaka.github.io/Pomodoro-Pixel-Life/

## 2. Tecnologias e estrutura atual

- Vite, TypeScript, Three.js e `@pixiv/three-vrm`.
- Dexie/IndexedDB para dados locais do navegador.
- GLTFLoader para modelos `.glb`/`.gltf`.
- Vitest para testes automatizados.
- GitHub Actions para validação e publicação no GitHub Pages.
- Build atual: `npm run build` executa typecheck, testes e build do Vite.
- O projeto é browser-first e precisa continuar utilizável em Chromebook e celular, sem exigir Windows/macOS, software pago ou um servidor próprio para operações locais.

Arquivos centrais:
- `src/game/game-app.ts`: aplicação/cena e fluxo de interação.
- `src/game/world.ts`: cômodo, móveis, pontos de interação e carregamento de móveis.
- `src/game/collision.ts`: footprints dinâmicos, busca de ponto livre e pathfinding A* em grade para desviar de móveis.
- `src/game/vrm-loader.ts`: carregamento do avatar VRM.
- `src/game/simulation.ts`: relógio, necessidades, habilidades e atividades.
- `src/game/database.ts`: persistência local.
- `public/assets/furniture/catalog.json`: catálogo de móveis técnicos.
- `public/assets/furniture/maxis-match/catalog.json`: catálogo de substituições locais; estava vazio no commit de referência.
- `docs/ASSET-LIBRARY.md`: direção visual, fontes de assets e política de licenças.

## 3. Funcionalidades já implementadas

### Simulação e cômodo
- Cômodo 3D com câmera orbital, zoom e seleção de objetos.
- Avatar VRM importável; arquivo-fonte `.vroid` pode ser preservado localmente, mas o runtime renderiza o `.vrm`.
- Necessidades: fome, energia, higiene, diversão, socialização e conforto.
- Habilidades: culinária, criatividade, lógica, jardinagem, carisma, música e programação.
- Relógio, passagem de dias, pausa e velocidades 1x/2x/4x.
- Atividades temporizadas: descansar, estudar, desenhar, preparar lanche, relaxar, conversar, tomar banho, cuidar de plantas e ouvir música.
- Experiência de habilidade concedida ao concluir atividades correspondentes.
- Dados do personagem e do mundo salvos localmente no IndexedDB.

### Seleção, interação e colisão
- Raycasting para selecionar móveis na cena.
- Menu contextual no cenário e painel de interação.
- Ações associadas a cama, escrivaninha, cozinha, sofá, mesa/telefone, banheiro e planta.
- Pontos de aproximação definidos por objeto.
- Ação selecionada pode aguardar a personagem chegar ao ponto de interação.
- Colisões 2D por footprints AABB calculados dos modelos presentes na cena e navegação A* por grade, com waypoints simplificados e deslizamento incremental como proteção final.
- Testes automatizados para colisões e simulação.

### Limites conhecidos da implementação atual
- A movimentação ainda não tem animação corporal de caminhada. O deslocamento de posição não equivale a uma animação de andar.
- Não há animações corporais completas para sentar, dormir, estudar, cozinhar, tomar banho ou outras atividades.
- O avatar pode permanecer visualmente na pose parada enquanto muda de posição.
- Colisão continua sendo uma aproximação 2D por AABB, não física 3D; a navegação A* em grade já contorna os móveis, mas ainda não é uma navmesh e requer validação com diferentes GLBs.
- Pontos de colisão e aproximação não são calculados automaticamente a partir de qualquer GLB importado.
- Móveis existentes ainda incluem modelos técnicos/provisórios; não foram substituídos pelos CC enviados pela usuária.
- O catálogo local Maxis Match estava vazio no commit de referência.
- Não há editor de cômodo, autonomia de NPCs, relacionamentos, economia/inventário completos, criador de roupas ou sincronização entre dispositivos.
- Testes automatizados não substituem validação visual real em Chromebook e celular.

## 4. Móveis e direção visual

Objetivo visual: móveis de estilo Maxis Match/CC do The Sims 4, com identidade visual coerente, formas e materiais fiéis aos arquivos de origem escolhidos pela usuária. Não substituir os CC desejados por pacotes genéricos sem autorização.

O catálogo atual já aceita substituições locais GLB/GLTF e associa IDs de interação. IDs existentes documentados em `docs/ASSET-LIBRARY.md`: `bed`, `desk`, `sofa`, `phone`, `kitchen`, `bathroom` e `plant`.

### Arquivos CC recebidos em 2026-12-29

Arquivos enviados nesta conversa:
- `LUCK.[OCT-102]locker.package`
- `LUCK.[OCT-101]door.package`
- `猫猫系列CC.zip`
- `三色堇 (1).zip`
- `三色堇.zip`
- `TERRY_towel basket_simri.package`
- `TERRY_cosmetics shelf_simri.package`

Os arquivos foram recebidos como anexos da conversa. Eles ainda não foram adicionados ao repositório e não devem ser commitados automaticamente. Os dois ZIPs `三色堇` foram comparados por SHA-256 e são cópias idênticas; a coleção conta apenas uma vez nos 29 pacotes únicos.

Seis pacotes já foram convertidos em teste local com a versão anterior de saída única; a nova exportação separa instâncias de modelo em GLBs individuais e precisa ser repetida nos anexos reais. Não afirmar que um móvel está integrado até validar GLB, texturas, escala, orientação, colisão, ponto de aproximação, interação e renderização real na sala.

## 5. Importação de The Sims 4 CC — objetivo aprovado

A usuária utiliza somente Chromebook e celular. Portanto, o fluxo oficial do projeto não pode exigir Sims 4 Studio, Windows ou macOS instalados localmente.

Objetivo: criar uma área **Biblioteca de CC** dentro do Pomodoro Pixel Life, acessível no navegador, que permita:
1. Selecionar um ou mais arquivos `.package` e/ou um `.zip`.
2. Ler e listar pacotes suportados.
3. Mostrar nome, recursos encontrados, prévias e variantes/recolorações quando disponíveis.
4. Pré-visualizar o objeto em 3D.
5. Converter o recurso escolhido em GLB com texturas e materiais.
6. Permitir selecionar destino/categoria e importar para a biblioteca local.
7. Associar modelo a um tipo de móvel/interação, definir escala, rotação, posição, footprint de colisão e ponto de aproximação.
8. Manter os arquivos e modelos no armazenamento local do navegador por padrão, sem upload automático para serviços externos.
9. Permitir exportar backup da biblioteca/catálogo do usuário e reimportá-lo em outro navegador/dispositivo, respeitando limites de armazenamento.
10. Exibir mensagens claras quando um pacote ou recurso não for suportado.

### Pesquisa técnica: sims-package2glb

Projeto de referência: https://github.com/infinition/sims-package2glb

- Licença MIT verificada; o texto integral foi preservado em `wasm-converter/LICENSE.sims-package2glb` e a atribuição está em `wasm-converter/THIRD_PARTY_NOTICES.md`.
- README descreve leitura de pacotes The Sims 2, 3 e 4 e exportação de GLB.
- Implementação usa Rust para leitura DBPF, recursos MODL/MLOD/RCOL, malhas, texturas e escrita GLB.
- O aplicativo original usa Tauri 2 e sua distribuição documentada é Windows; não é uma ferramenta pronta para Chromebook/navegador.
- O repositório declara que não inclui assets do jogo e que o conteúdo extraído continua sujeito à licença de seu criador.
- Repositório original: https://github.com/infinition/sims-package2glb
- README: https://github.com/infinition/sims-package2glb#readme
- Licença: https://github.com/infinition/sims-package2glb/blob/main/LICENSE

### Estratégia de adaptação implementada

Não embutir o aplicativo Tauri/Windows. O núcleo Rust foi isolado em `wasm-converter/` e exposto com `wasm-bindgen`:
- DBPF, recursos MODL/MLOD/RCOL, malhas, texturas e escritor GLB foram separados da interface Tauri e de caminhos do sistema operacional.
- O módulo compila para `wasm32-unknown-unknown` e é carregado sob demanda no Web Worker.
- O TypeScript lê índices DBPF v2 e ZIP; o Worker reabre somente o pacote selecionado antes de converter.
- O ZIP é validado por tamanho, quantidade de entradas, CRC32 e métodos suportados; nomes UTF-8/GBK/Info-ZIP Unicode Path são decodificados.
- O parser aplica limites de memória e valida offsets, recursos, texturas e dimensões antes de alocar buffers.
- GLBs e metadados são guardados no IndexedDB do navegador. Backup portátil da biblioteca continua pendente.
- Testes automatizados e conversões reais locais foram executados; testes visuais em ChromeOS/Android permanecem pendentes.

### Etapas e critérios de aceite

**Fase A — inventário e prova de conceito**
- Abrir os anexos enviados como dados binários.
- Calcular hashes, identificar versões DBPF, número e tipos de recursos.
- Escolher um pacote pequeno de teste.
- Comparar o resultado do parser de referência com os recursos encontrados.
- Aceite: relatório de inventário reproduzível e sem modificar os originais.

**Fase B — núcleo de conversão para navegador**
- Isolar parser e exportador do código desktop.
- Escolher WebAssembly ou port TypeScript após teste de viabilidade.
- Implementar cancelamento, progresso, tratamento de erros e limites de memória.
- Aceite: um pacote de teste converte para GLB válido no Chrome sem backend.

**Fase C — Biblioteca de CC**
- Criar painel de importação, lista, prévia 3D, seleção de variantes e importação.
- Guardar modelos e metadados localmente.
- Aceite: fechar e reabrir o navegador mantém o item importado; exportar e reimportar backup preserva metadados.

**Fase D — integração no cômodo**
- Ligar o item da biblioteca ao catálogo e à cena.
- Definir escala e orientação; criar ou ajustar collider e ponto de aproximação.
- Configurar ações contextuais compatíveis com o tipo de móvel.
- Aceite: o objeto aparece corretamente, pode ser selecionado e não permite atravessar sua área de colisão.

**Fase E — compatibilidade e qualidade**
- Testar arquivos individuais, ZIPs, múltiplas recolorações, texturas ausentes, pacote inválido e pacote não suportado.
- Testar Chromebook e Android.
- Medir uso de memória e tempo de conversão.
- Aceite: erros são informativos, a interface não trava e os originais permanecem intactos.

### 5.1. Biblioteca de CC e conversor WASM — estado em 2026-12-29

Implementado na branch `feat/life-sim-browser-mvp`:
- `src/game/dbpf.ts`: leitor TypeScript de DBPF v2 para inventariar recursos, validar limites e expor tipos, grupos, instâncias e tamanhos.
- `src/game/cc-library.ts`: importação de `.package` individual e `.zip`; ZIP stored/deflate, CRC32, limites de tamanho/quantidade e suporte a nomes UTF-8, GBK e Info-ZIP Unicode Path.
- `src/game/cc-import.worker.ts`: leitura e conversão no Web Worker, com progresso, cancelamento e retorno de vários GLBs separados por pacote quando há múltiplas instâncias de modelo.
- `wasm-converter/`: núcleo Rust adaptado de `sims-package2glb`, com `wasm-bindgen`, exportação de **um GLB por instância distinta de modelo MODL/MLOD** e build `wasm32-unknown-unknown` para uso no navegador.
- UI Biblioteca de CC: seleção de pacote para conversão, estado/progresso, erros por arquivo e cancelamento.
- `src/game/database.ts`: Dexie v2 com a tabela `ccAssets` para guardar GLB e metadados localmente no IndexedDB.
- `src/game/cc-preview.ts`: visualizador GLB isolado da sala, com `GLTFLoader`, rotação/zoom por OrbitControls e execução do primeiro clipe incorporado quando existir. Cada GLB exportado aparece como item individual na biblioteca.
- Cada pacote convertido pode gerar vários GLBs separados: malhas que pertencem à mesma instância de modelo permanecem juntas; instâncias distintas são exportadas como assets separados. A conversão e o armazenamento são locais no navegador; os arquivos de origem e GLBs não são enviados automaticamente a servidores e não foram commitados ao GitHub.

### Testes com os anexos reais (cópias locais, sem publicar os binários)

- Os dois arquivos `三色堇.zip` têm SHA-256 idêntico. A coleção única contém 8 `.package`; `猫猫系列CC.zip` contém 17. Com os quatro `.package` avulsos, são 29 pacotes únicos.
- Todos os 29 pacotes foram identificados como DBPF 2.1, com 2.151 recursos no total: 29 MODL, 80 MLOD e 476 IMG.
- Seis pacotes reais foram convertidos localmente: os quatro `.package` avulsos, um item da coleção `猫猫系列CC.zip` e um item de `三色堇.zip`.
- Os seis GLBs passaram por uma verificação estrutural local de GLB 2.0: cabeçalhos e comprimentos, chunks JSON/BIN, bufferViews, accessors, índices, materiais, texturas e imagens incorporadas. Essa verificação não substitui o validador oficial Khronos nem uma inspeção visual no navegador.
- O Worker compilado pela publicação do Pages foi executado num teste local com `三色堇.zip`: descobriu os 8 pacotes, abriu `三色堇/LUCK.[Jul-111]Bedside table with bow tie.package` e converteu para GLB de 1.032.056 bytes. O teste confirmou também a decodificação correta do nome chinês após o ajuste GBK.
- Os binários originais e os GLBs de teste permaneceram fora do repositório e não foram adicionados ao catálogo de móveis.

### Atualização da integração na sala — commit `ab0d31616e284eed95b57f391be286fc657bb20b`

Implementado na branch de desenvolvimento:
- Cada GLB já salvo na Biblioteca de CC oferece **Colocar no cômodo**; a ação carrega o modelo diretamente do IndexedDB com `GLTFLoader`, sem fazer upload para um servidor.
- O cômodo lista os móveis personalizados e permite selecionar pela lista ou tocar no modelo na cena.
- O móvel selecionado pode ser deslocado em passos de 0,25 m, girado em passos de 15° e removido do cômodo. Remover não apaga o GLB da Biblioteca de CC.
- A lista de posicionamentos fica em `WorldState.placedFurniture` no IndexedDB. A propriedade é opcional para preservar salvamentos antigos.
- Os limites do modelo carregado são usados como footprint 2D dinâmico para a movimentação da personagem.

Limitações que continuam abertas e não devem ser confundidas com a integração básica:
- A escala é estimada por categoria inferida do nome do arquivo; ainda não há escala manual por item.
- Ainda não existe tela para atribuir categoria, ações contextuais e ponto de aproximação por móvel. Os móveis CC são selecionáveis/editáveis, mas não ganham automaticamente ações de cama, sofá ou escrivaninha.
- O collider dinâmico é uma caixa AABB projetada no chão, não uma colisão 3D precisa; móveis decorativos de parede e malhas complexas podem precisar de ajuste manual.
- Ainda não houve inspeção visual interativa no Chromebook/Android nem validação de todos os 11 pacotes do catálogo hospedado.

### Limitações atuais da conversão

- O conversor aceita DBPF v2 do The Sims 4; DBPF v1 (The Sims 2) e conteúdo com compressor RefPack (The Sims 3) são recusados. Recursos/compressões desconhecidos também são recusados.
- A entrada de conversão tem limite de 50 MiB; há limites para quantidade/tamanho de recursos, descompressão acumulada, resolução e número total de texturas e tamanho de GLB.
- A conversão escolhe o melhor LOD por instância de modelo e exporta uma saída GLB por instância. Malhas que compõem o mesmo objeto ficam juntas no GLB desse objeto; não há seletor de swatches/recolors na interface, nem garantia de que todos os pacotes com dependências externas sejam autossuficientes.
- ZIP64, arquivos ZIP criptografados, ZIPs multivolume e métodos ZIP fora de stored/deflate não são suportados.
- A prévia 3D está implementada, mas ainda não foi validada visualmente em ChromeOS/Android. A execução do Worker com um ZIP real foi testada localmente com o bundle gerado; isso não substitui a validação interativa no navegador do usuário.
- A biblioteca salva GLBs no IndexedDB, mas backup/exportação da biblioteca completa e recuperação em outro dispositivo ainda não foram implementados.
- Nenhum dos seis modelos foi integrado ao cômodo. Escala final, posição, colisão, ponto de aproximação e ação contextual ainda precisam ser definidos por móvel e testados na cena.

### Build e publicação

- GitHub Actions executa `cargo test`, compila o WASM com `wasm-pack --release --no-opt`, executa `npm install` e `npm run build`.
- `--no-opt` evita a etapa externa `wasm-opt` (Binaryen), que falhou ao interpretar o binário no runner. O perfil `release` do Rust continua ativo.
- No commit de código mais recente desta etapa, `607cd8a4298345d842e17a5273fa43d0ebb13d77`, os checks push/PR e o build/deploy do Pages terminaram com sucesso.

### Estado das fases

- Fase A — inventário DBPF e inspeção: concluída para os 29 pacotes recebidos.
- Fase B — núcleo WebAssembly: implementado e testado com seis pacotes reais; faltam ampliar compatibilidade, swatches e teste visual do GLB no Chrome.
- Fase C — Biblioteca de CC: painel, Worker, conversão, IndexedDB e prévia 3D implementados; backup e teste visual real pendentes.
- Fase D — integração na sala: integração básica de colocação, seleção, movimentação, rotação, remoção e persistência concluída na branch de desenvolvimento; associação de categorias/ações, escala manual, collider e ponto de aproximação específicos por item continuam pendentes.
- Fase E — compatibilidade Chromebook/Android: testes automatizados e build passam; inspeção visual e medição de memória/dispositivo ainda pendentes.
## 6. Animações e movimentação da personagem — prioridade pendente

Objetivo: a personagem deve caminhar visivelmente e executar animações correspondentes às ações, não deslizar pelo cômodo em pose parada.

Plano:
1. Inspecionar VRM e identificar humanoid bones, blendshapes e clipes disponíveis.
2. Criar controlador de animação com estados: idle, walk, approach/turn, sit, sleep/lie, study, draw, cook, shower, relax e outras ações pertinentes.
3. Implementar caminhada procedural ou retarget de animações compatíveis, com ciclo de pernas e balanço de braços.
4. Girar o corpo na direção do deslocamento e suavizar transições idle/walk.
5. Criar poses e movimentos para cada atividade; quando o avatar não tiver animações incorporadas, usar animações próprias compatíveis com o rig humanoide.
6. Sincronizar início/fim da animação com a atividade temporizada e com o ponto de interação.
7. Validar o pathfinding A* leve implementado e, se a complexidade dos cômodos crescer, avaliar navmesh (por exemplo Recast Navigation) ou controlador cinemático, sem adicionar dependências pesadas antes de medir.
8. Testar diferentes VRMs, inclusive rigs com proporções e esqueletos distintos.

Critérios de aceite:
- Ao clicar em um destino livre, a personagem caminha com movimento de pernas e braços.
- Ao clicar em um móvel, ela encontra um caminho válido e se posiciona no ponto de interação.
- A ação inicia apenas quando chega ao local.
- A pose/ação visual corresponde à atividade (por exemplo, sentar no sofá, deitar na cama, usar a escrivaninha).
- Ao terminar/cancelar, retorna suavemente ao estado adequado.
- Não aceitar apenas deslocamento de posição ou mudança de texto como animação.

## 7. Backlog priorizado

| Prioridade | Item | Estado |
|---|---|---|
| P0 | Manter trabalho na branch de funcionalidade e preservar `main` | Regra ativa |
| P0 | Corrigir caminhada visível e controlador de animação do avatar | Planejado |
| P0 | Validar e integrar os CC enviados pela usuária | Seis conversões locais verificadas; integração na sala pendente |
| P0 | Criar prova de conceito do parser PACKAGE no navegador | DBPF v2, ZIP, Web Worker e conversor WASM implementados; seis pacotes reais convertidos em teste local |
| P1 | Biblioteca de CC com importação PACKAGE/ZIP, prévia e GLB | Importação, conversão, IndexedDB e prévia 3D implementados; validação visual e backup pendentes |
| P1 | Substituir os móveis provisórios por CC autorizados escolhidos pela usuária | Planejado |
| P1 | Colisões e pontos de interação derivados/ajustados para cada móvel | Footprint AABB dinâmico implementado; ajustes por item ainda pendentes |
| P1 | Pathfinding ao redor dos móveis | A* em grade implementado; validação visual em dispositivos pendente |
| P2 | Backup portátil da biblioteca local e metadados | Planejado |
| P2 | Editor de cômodo e posicionamento de móveis | Futuro |
| P2 | Testes visuais e de desempenho em Chromebook e Android | Pendente |

## 8. Regras de segurança, privacidade e licenças

- Não enviar arquivos pessoais/CC para servidor sem necessidade e sem informar a usuária.
- Não incluir os anexos originais no GitHub por padrão.
- Não redistribuir meshes, texturas, recolorações ou arquivos extraídos de CC sem licença que permita expressamente esse uso ou autorização do criador.
- A licença MIT do conversor não concede direitos sobre os assets que ele lê.
- Registrar autor, URL de origem, licença, atribuição e restrições de cada asset.
- Não extrair nem redistribuir conteúdo proprietário do jogo base.
- Não afirmar que um pacote é compatível até passar pela conversão e validação.
- Não afirmar que animações, colisões ou importação estão prontas apenas porque existem menus, tipos ou testes unitários.

## 9. Processo de desenvolvimento

1. Ler o estado atual da branch e os arquivos envolvidos antes de editar.
2. Implementar em mudanças pequenas e reversíveis.
3. Executar typecheck, testes e build antes de atualizar documentação de conclusão.
4. Consultar GitHub Actions do commit mais recente; não usar resultados de commits antigos para declarar sucesso.
5. Fazer inspeção visual real quando a alteração afetar WebGL, layout ou interação; distinguir teste automatizado de teste visual.
6. Atualizar este documento e os READMEs relevantes depois que o estado real mudar.
7. Manter a PR #3 aberta e `main` intacta até autorização explícita.

## 10. Estado desta atualização documental

O inventário, a conversão WASM, o painel da Biblioteca de CC, o armazenamento local e a prévia 3D estão implementados na branch de trabalho. A validação real local cobriu seis pacotes, mas não substitui a inspeção visual em Chromebook/Android. A substituição dos móveis na sala, colisões/posicionamento por móvel e animações corporais continuam pendentes.


### Correção de exportação multiobjeto — 2026-12-29

A usuária identificou que a conversão anterior achatava as malhas de um pacote em um único GLB, misturando objetos distintos. A implementação foi corrigida: o conversor agora agrupa recursos MODL/MLOD pela instância do modelo, escolhe o melhor LOD dentro de cada instância e exporta um GLB separado para cada instância. As malhas que compõem o mesmo móvel continuam juntas no GLB correspondente. O Worker retorna a lista de saídas e a Biblioteca salva cada GLB como item individual, com prévia e download separados. A validação automatizada dessa alteração ainda está em andamento; os seis testes reais anteriores não validam o novo comportamento multiobjeto.


### Correção de navegação e auditoria de runtime — 2026-12-29

Na revisão completa da cena e dos módulos de runtime, foi corrigida uma causa de bloqueios invisíveis: `ROOM_COLLIDERS` ainda continha footprints fixos da antiga mobília de demonstração, mesmo depois de o quarto ter sido esvaziado. Esses footprints foram removidos. O sistema agora cria colisores somente a partir de móveis que realmente estão carregados na cena; por isso, as áreas antigas da cama, mesa, sofá, cozinha e demais demonstrações não bloqueiam mais a personagem.

Também foram corrigidos problemas de navegação:
- A busca por ponto livre retorna `null` quando não encontra local válido, em vez de devolver silenciosamente um ponto ainda bloqueado.
- A nova rotina A* calcula uma rota em grade ao redor dos footprints existentes, impede cortes diagonais pelos cantos e simplifica o percurso com verificações de linha de visão.
- Toques fora do limite do piso são projetados para a borda caminhável do cômodo.
- O controlador percorre os waypoints, detecta ausência de progresso e interrompe o movimento com uma mensagem em vez de ficar tentando atravessar o mesmo obstáculo indefinidamente.
- A movimentação respeita pausa e Modo Construção.
- O Modo Construção registra a pausa anterior em `WorldState.buildModePreviousPaused`, e `pauseStateVersion: 1` distingue salvamentos novos dos antigos. Ao reabrir o jogo, restaura a pausa real anterior e preserva pausas manuais de salvamentos novos; salvamentos legados com `paused: true` sem marcador são retomados uma vez, corrigindo partidas que ficavam visualmente no modo normal, mas com o movimento bloqueado.

Outras correções de runtime feitas durante a revisão:
- Pré-visualizações GLB recebem um identificador de geração; uma carga antiga que termina depois de outra prévia ou depois do fechamento do modal é descartada e seus recursos são liberados.
- Trocas rápidas de personagem recebem identificadores de geração para impedir que um VRM mais antigo substitua a seleção atual.
- O avatar e os meshes provisórios anteriores são descartados ao trocar personagem, evitando acumular recursos WebGL.

Os testes de colisão foram ampliados para cobrir o quarto vazio, footprints reais, procura sem solução, desvio de móveis, barreiras contínuas e limites do cômodo. A validação automatizada e o deploy do commit final desta atualização devem ser consultados no GitHub Actions antes de considerar a publicação concluída. A navegação foi validada por testes de lógica; ainda falta inspeção visual/interativa real em Chromebook e Android.
