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
- `src/game/collision.ts`: colisões 2D simplificadas e busca de ponto livre.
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
- Colisões 2D por footprints retangulares e movimento incremental com deslizamento simples nos eixos.
- Testes automatizados para colisões e simulação.

### Limites conhecidos da implementação atual
- A movimentação ainda não tem animação corporal de caminhada. O deslocamento de posição não equivale a uma animação de andar.
- Não há animações corporais completas para sentar, dormir, estudar, cozinhar, tomar banho ou outras atividades.
- O avatar pode permanecer visualmente na pose parada enquanto muda de posição.
- Colisão é uma aproximação 2D com footprints fixos, não física 3D, navmesh ou pathfinding completo.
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

Os arquivos foram recebidos como anexos da conversa. Eles ainda não foram adicionados ao repositório e não devem ser commitados automaticamente. Os dois ZIPs `三色堇` foram identificados anteriormente como cópias da mesma coleção; verificar novamente por hash quando o pipeline de importação for criado.

**Próxima etapa para os anexos:** processar cópias locais dos arquivos, inventariar recursos, extrair prévias e converter modelos para GLB. Não afirmar que um móvel está integrado até validar o GLB, suas texturas, escala e renderização no jogo.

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

- Código-fonte publicado sob licença MIT (verificar a licença e versão exatas no momento de integrar).
- README descreve leitura de pacotes The Sims 2, 3 e 4 e exportação de GLB.
- Implementação usa Rust para leitura DBPF, recursos MODL/MLOD/RCOL, malhas, texturas e escrita GLB.
- O aplicativo original usa Tauri 2 e sua distribuição documentada é Windows; não é uma ferramenta pronta para Chromebook/navegador.
- O repositório declara que não inclui assets do jogo e que o conteúdo extraído continua sujeito à licença de seu criador.
- Repositório original: https://github.com/infinition/sims-package2glb
- README: https://github.com/infinition/sims-package2glb#readme
- Licença: https://github.com/infinition/sims-package2glb/blob/main/LICENSE

### Estratégia de adaptação proposta

Não embutir o aplicativo Tauri/Windows no projeto. Avaliar a extração do núcleo Rust e separá-lo da camada desktop:
- Isolar o parser DBPF, descompressão, parser de recursos, parser de malha, decodificador de textura e escritor GLB.
- Remover dependências de caminho de arquivo, diálogo nativo, Tauri e APIs exclusivas do sistema operacional da camada que será executada no navegador.
- Criar interface de entrada/saída por bytes (`Uint8Array`/slices) e compilar o núcleo compatível para WebAssembly usando uma ponte adequada, se as dependências e APIs permitirem.
- Alternativa: portar apenas os módulos necessários para TypeScript/Web Workers se a compilação WebAssembly não for viável.
- Processar arquivos grandes em Web Worker para não congelar a interface.
- Para ZIP, usar extração no navegador com validação de tamanho, quantidade de entradas, caminhos e proteção contra ZIP bombs/path traversal.
- Usar streaming ou processamento por etapas quando possível; não carregar uma coleção inteira sem limite na memória.
- Não confiar em nomes de arquivos ou extensões: validar cabeçalhos DBPF e estrutura interna.
- Persistir GLBs e metadados no IndexedDB; oferecer exportação/importação de backup.
- Testar em navegador ChromeOS e Android, com limites de memória e armazenamento realistas.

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

### 5.1. Implementação inicial do inventário no navegador — 2026-12-29

Implementado na branch feat/life-sim-browser-mvp:
- src/game/dbpf.ts lê cabeçalho e índice DBPF v2, valida limites e lista tipo, grupo, instance, tamanhos e marcador de compressão. Não descompacta recursos e não converte meshes.
- src/game/cc-library.ts aceita arquivos .package e .zip; lê entradas ZIP stored ou deflate, verifica CRC32, valida diretório central/cabeçalho local e impõe limites de tamanho e quantidade.
- Painel Biblioteca de CC adicionado à interface. Os arquivos são lidos no navegador; não são enviados a servidor nem commitados no repositório.
- Testes automatizados cobrem índice DBPF, campos constantes, arquivos inválidos e pacote dentro de ZIP.

Inspeção independente dos anexos recebidos (cópias locais, sem upload ao GitHub):
- Os dois arquivos 三色堇.zip possuem SHA-256 idêntico; contam como uma coleção.
- 猫猫系列CC.zip contém 17 arquivos .package; 三色堇.zip contém 8.
- Somando os quatro .package individuais e as duas coleções únicas: 29 pacotes.
- A inspeção independente identificou DBPF 2.1 nos 29 pacotes, com 2.151 recursos no total, incluindo 109 MODL/MLOD e 476 IMG.
- Essa contagem confirma índices e recursos de modelo/textura; não comprova que todos convertam corretamente.

Limitações desta primeira fatia:
- Ainda não há conversão de MODL/MLOD/RCOL/IMG para GLB, prévia 3D, seleção de recolorações, persistência dos modelos no IndexedDB ou integração dos móveis na sala.
- O leitor de índice é síncrono e o ZIP é descompactado no fluxo da interface; mover o trabalho pesado para Web Worker é necessário antes de processar lotes grandes em celulares.
- ZIP64, ZIP criptografado, DBPF v1 (The Sims 2) e métodos ZIP diferentes de stored/deflate ainda não são suportados.
- A contagem feita por script nos anexos é distinta dos testes de unidade; a importação dos arquivos originais pela interface ainda precisa de validação visual.

## 6. Animações e movimentação da personagem — prioridade pendente

Objetivo: a personagem deve caminhar visivelmente e executar animações correspondentes às ações, não deslizar pelo cômodo em pose parada.

Plano:
1. Inspecionar VRM e identificar humanoid bones, blendshapes e clipes disponíveis.
2. Criar controlador de animação com estados: idle, walk, approach/turn, sit, sleep/lie, study, draw, cook, shower, relax e outras ações pertinentes.
3. Implementar caminhada procedural ou retarget de animações compatíveis, com ciclo de pernas e balanço de braços.
4. Girar o corpo na direção do deslocamento e suavizar transições idle/walk.
5. Criar poses e movimentos para cada atividade; quando o avatar não tiver animações incorporadas, usar animações próprias compatíveis com o rig humanoide.
6. Sincronizar início/fim da animação com a atividade temporizada e com o ponto de interação.
7. Corrigir navegação para contornar móveis; avaliar navmesh/pathfinding (por exemplo Recast Navigation) ou controlador cinemático, sem adicionar dependências pesadas antes de medir.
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
| P0 | Validar e integrar os CC enviados pela usuária | Aguardando pipeline |
| P0 | Criar prova de conceito do parser PACKAGE no navegador | Leitor DBPF v2 e inventário ZIP implementados; conversão pendente |
| P1 | Biblioteca de CC com importação PACKAGE/ZIP, prévia e GLB | Painel de inventário implementado; prévia e GLB pendentes |
| P1 | Substituir os móveis provisórios por CC autorizados escolhidos pela usuária | Planejado |
| P1 | Colisões e pontos de interação derivados/ajustados para cada móvel | Parcial |
| P1 | Pathfinding ao redor dos móveis | Planejado |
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

Este documento registra o estado conhecido e o plano aprovado. A criação deste documento, por si só, **não implementa** o conversor WebAssembly, a Biblioteca de CC, a substituição dos móveis ou as animações corporais. Essas tarefas continuam no backlog até serem implementadas e validadas.
