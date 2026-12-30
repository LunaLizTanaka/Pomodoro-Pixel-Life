# Pomodoro Pixel Life

Protótipo de um life simulation 3D para navegador. Esta branch inicia o runtime jogável; ainda não é a versão completa do jogo.

## Requisitos e execução

- Node.js 22.12 ou superior.
- Navegador moderno com WebGL2.

Na raiz do projeto, execute `npm install` e depois `npm run dev`.

## Validação e build

- `npm run typecheck`
- `npm test`
- `npm run build`

## Documentação do projeto

- [Estado atual, decisões e roadmap](docs/PROJECT-STATUS-AND-ROADMAP.md)
- [Biblioteca e licenças de assets](docs/ASSET-LIBRARY.md)
- [The Sims 3 CAS Studio — arquitetura e roadmap](docs/SIMS3-CAS-STUDIO.md)
- [Biblioteca pública de CC do The Sims 3](cas-library/README.md)
- [Política e catálogo público de CC](docs/SIMS3-CC-PUBLIC-LIBRARY.md)
- [Abrir Sims 3 CAS Studio](./cas.html)
- [Pasta local para pacotes de teste](cas-tests/README.md)

## Funcionalidades deste protótipo

- Cômodo residencial 3D, câmera orbital, zoom e seleção de móveis.
- Movimento básico do personagem ao clicar no chão ou em um objeto.
- Importação de avatar VRM por @pixiv/three-vrm.
- Associação e preservação local do arquivo .vroid original; o .vroid não é interpretado pelo runtime.
- IndexedDB gerenciado por Dexie para personagens, arquivos e estado do mundo.
- Necessidades (fome, energia, higiene, diversão, socialização e conforto), habilidades, relógio, passagem de dias, pausa e velocidades 1×/2×/4×.
- Atividades temporizadas: descansar, estudar programação, desenhar, preparar lanche, relaxar, conversar, tomar banho, cuidar de plantas e ouvir música.
- Experiência de habilidade concedida ao concluir a atividade correspondente; jardinagem e música já possuem interações no cenário.
- Biblioteca de CC: importa `.package`/`.zip`, converte cada instância distinta de modelo para um GLB separado com WebAssembly, salva no IndexedDB e oferece prévia 3D individual. Os modelos salvos podem ser colocados no cômodo, selecionados, movidos, girados e removidos sem apagar o item da biblioteca; a disposição fica salva localmente.

## Importar personagem do VRoid

1. Selecione o arquivo .vroid para preservá-lo como projeto-fonte.
2. Exporte o avatar como .vrm no VRoid Studio.
3. Selecione o .vrm para renderizar o personagem.
4. Salve ou atualize o personagem. Os dois arquivos podem ser associados em etapas separadas.

## Limitações conhecidas

- Personagem demonstrativo é geometria provisória.
- Ainda não há mapeamento de animações VRM para caminhar, sentar, estudar ou dormir.
- Movimentação básica, sem navmesh, pathfinding ou colisões completas.
- Ainda não há autonomia de NPCs, relacionamentos, economia, criador de roupas ou sincronização entre dispositivos.
- Cenário usa materiais e geometrias provisórias; testes visuais em vários dispositivos permanecem pendentes.

Arquivos importados permanecem no IndexedDB deste navegador. Nenhum `.package`, `.vroid`, `.vrm` ou GLB é enviado automaticamente a servidores ou ao GitHub. Faça cópias de segurança dos projetos importantes separadamente.

Veja `docs/THIRD-PARTY-SYSTEMS.md` e `THIRD_PARTY_NOTICES.md` para as bibliotecas e licenças.