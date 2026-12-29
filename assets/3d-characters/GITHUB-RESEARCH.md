# Pesquisa GitHub — criador 3D e simulação de vida
Data da pesquisa: 28/12/2026

Objetivo: identificar projetos gratuitos/open source que ajudem a construir o criador de personagens anime 3D e, futuramente, os sistemas de vida inspirados em The Sims para Pomodoro Pixel Life. Esta pesquisa registra referências e arquitetura; não copia código, modelos ou assets de terceiros para este repositório.

## Conclusão executiva

**É tecnicamente viável criar, combinar e salvar personagens 3D no navegador, inclusive no ChromeOS, desde que o dispositivo suporte WebGL 2.0 e tenha desempenho suficiente.** Os projetos CharacterStudio e Avatar Studio comprovam a viabilidade de um editor de avatares VRM baseado em navegador; Ducz.CharacterCreator comprova a montagem de partes modulares em um personagem com esqueleto compartilhado, troca de cores, animações e exportação GLB.

### Recomendação para nosso projeto

Construir primeiro um **site/app web**, usando:
- Three.js + WebGL para renderização 3D no Chrome.
- @pixiv/three-vrm para carregar e exibir modelos VRM.
- Componentes/peças 3D modulares, preferencialmente GLB/glTF, para roupas e acessórios combináveis.
- JSON para guardar a aparência escolhida (IDs de peças, cores, proporções e parâmetros), sem salvar um modelo 3D inteiro a cada alteração.
- IndexedDB/local storage para protótipo local; backend e conta/sincronização só quando forem necessários.
- Exportação GLB/VRM como etapa posterior.

O Godot continua sendo opção para o jogo completo, mas sua exportação web depende de WebAssembly e WebGL 2.0, e o Godot 4 para web usa o renderizador Compatibility. Para um editor de avatar que precisa rodar diretamente no ChromeOS, Three.js tem referências mais diretamente alinhadas ao caso pesquisado.

## Projetos GitHub prioritários

### 1. M3-org/CharacterStudio
- Repositório: https://github.com/M3-org/CharacterStudio
- Documentação: https://m3-org.github.io/characterstudio-docs/
- Licença indicada no README: MIT.
- O que oferece: estúdio de avatares glTF/VRM no navegador; criação por clique; importação de arquivos VRM e texturas; seletor de cores; animações; exportação GLB/VRM e screenshots; otimizador de VRM com merge de skinned meshes e texture atlasing.
- Stack: Three.js, WebGL e React (README também diz que a lógica CharacterManager foi refatorada para não depender de React).
- Dependência de assets: o README orienta instalar separadamente https://github.com/M3-org/loot-assets e aponta exemplos em https://github.com/memelotsqui/character-assets.
- Avaliação: **referência principal** para a arquitetura de editor anime/VRM. Não assumir que os assets associados têm a mesma licença MIT do código. Conferir a licença de cada pack antes de reutilizar.

### 2. pipln/avatar-studio
- Repositório: https://github.com/pipln/avatar-studio
- Demo indicada pelo README: https://kjaylee.github.io/avatar-studio/
- Licença declarada no README: MIT.
- O que oferece: editor VRM no navegador; presets de personagens anime; troca de cores de cabelo, pele e roupa com preview em tempo real; exportação VRM; interface responsiva; sem instalação.
- Stack: Three.js + @pixiv/three-vrm, Vite e Vitest.
- Arquitetura destacada: assetManager, colorManager, presetManager, manifestDataManager, seletor de personagem, color picker e painel de exportação.
- Avaliação: **referência principal para o primeiro protótipo**. É mais enxuto que uma simulação de vida e já tem exatamente o fluxo de carregar avatar, trocar aparência e exportar. Verificar atividade, dependências e licença dos assets de exemplo antes de incorporá-los.

### 3. GamesRedone/Capybara3D
- Repositório: https://github.com/GamesRedone/Capybara3D
- Demo: https://gamesredone.com/charactercreator/
- O que oferece: criador de avatar VRM no navegador, com UI point-and-click, personalização de roupa e cor de pele, animações, otimização VRM e exportação GLB/VRM.
- O README informa que é um clone direto do CharacterStudio e que partes do projeto derivam de software MIT; também declara direitos autorais próprios e aponta THIRD-PARTY-LICENSES.
- Avaliação: **referência visual/funcional**, não tratar o repositório inteiro nem os assets da biblioteca de personagens como MIT sem conferir os arquivos de licença e os termos próprios de cada asset.

### 4. LuanDucate/Ducz.CharacterCreator
- Repositório: https://github.com/LuanDucate/Ducz.CharacterCreator
- Demo: https://luanducate.github.io/Ducz.CharacterCreator/
- O que oferece: criador 3D leve no navegador, feito com Vite e Three.js sem framework de UI; mistura cabeça, corpo, pernas e pés de 21 outfits sobre um esqueleto compartilhado; acessórios; recoloração de materiais; 24 animações; exportação GLB rigada e animada.
- Cada personagem é um pequeno JSON que pode ser copiado, baixado e carregado.
- O README credita os modelos e animações a Quaternius Ultimate Modular Characters e Ultimate Modular Women, CC0 1.0.
- Avaliação: **melhor referência para combinar partes modulares e salvar combinações em JSON**. O estilo original é low-poly, não anime; aproveitar o padrão técnico, não necessariamente o visual. O README não bastou para confirmar a licença do código do próprio criador: revisar LICENSE antes de copiar código.

### 5. riperiperi/FreeSO
- Repositório: https://github.com/riperiperi/FreeSO
- Licença: Mozilla Public License 2.0 (MPL-2.0).
- O que oferece: reimplementação de The Sims Online com bairros, casas, controles em primeira/terceira pessoa e modos de renderização; inclui sistemas de conteúdo e SimAntics VM. Tem modo 3D experimental e ferramentas de edição de objetos.
- Dependências/limitações: README indica MonoGame e .NET; o projeto depende de arquivos originais do jogo para funcionar. O projeto declara que não inclui conteúdo autoral do jogo.
- Regra de contribuição: README atual diz que não aceita contribuições assistidas por IA.
- Avaliação: **estudar apenas conceitos de simulação, estrutura de mundo e arquitetura de comportamento**. Não é base recomendada para o nosso site: stack e dependências são diferentes e não é um editor anime web. Não copiar conteúdo de The Sims/EA nem assets do jogo.

### 6. M3-org/loot-assets
- Repositório: https://github.com/M3-org/loot-assets
- O que oferece: coleção de assets 3D remixáveis voltados a avatares e desenvolvimento de jogos, incluindo categorias de vestuário/equipamento e diretórios de animação.
- O README consultado não deixa clara uma licença universal para todos os arquivos.
- Avaliação: **fonte para investigar peças e acessórios**, mas cada arquivo/pasta precisa de licença confirmada antes de uso no jogo.

### 7. memelotsqui/character-assets
- Repositório: https://github.com/memelotsqui/character-assets
- Referenciado pelo README do CharacterStudio como exemplo de asset pack.
- Avaliação: investigar como exemplo de organização de biblioteca de assets. Não presumir licença nem direitos de redistribuição; confirmar os termos de cada modelo.

## Referências The Sims / simulação de vida

### FreeSO — conceitos de mundo e vida
O FreeSO é útil para estudar como um jogo de simulação organiza bairros, lotes, casas, interações e sistemas de comportamento. Porém, ele é uma reimplementação de The Sims Online e depende de arquivos originais do jogo. A licença MPL-2.0 tem obrigações próprias para redistribuição do código-fonte coberto. Não usar conteúdo de EA, nomes/logos ou assets proprietários como se fossem recursos livres.

### FreeSims — recriação do The Sims 1
- Repositório: https://github.com/francot514/FreeSims
- Licença: Mozilla Public License 2.0.
- O projeto pretende recriar a engine de The Sims 1, mas requer os arquivos do jogo original e tem requisitos desktop/MonoGame.
- Avaliação: referência histórica de arquitetura, não dependência para o nosso protótipo web.

### My Simulation
- Repositório: https://github.com/simtactics/mysimulation
- Licença indicada no GitHub: GPL-3.0.
- Projeto experimental multiplayer baseado em The Sims Online; cliente em Zig/Raylib e backend baseado em FreeSO.
- Avaliação: referência conceitual, não recomendada para integrar no protótipo web por stack e dependências diferentes.

## Como adaptar ideias de The Sims sem copiar o jogo

Podemos criar nossos próprios sistemas inspirados no gênero:
1. Necessidades: energia, fome, higiene, diversão e social.
2. Traços de personalidade: introvertido/extrovertido, criativo, organizado, curioso etc.
3. Humor/estado emocional: resultado de necessidades, eventos e interações.
4. Rotina: dormir, estudar, trabalhar, cuidar da casa e hobbies.
5. Relações: amizade, afinidade, convivência e conversas.
6. Autonomia: personagem escolhe ações conforme necessidades, traços, objetivos e contexto.
7. Memória de eventos: pequenas lembranças que afetam humor e relações.

Esses sistemas devem ter nomes, regras, interface, personagens e conteúdo originais. A referência é o gênero de simulação de vida, não os arquivos ou expressões protegidas de The Sims.

## Prova de viabilidade: montagem de personagem

A pesquisa de código demonstra três estratégias reais:

**A. Avatar VRM + personalização de materiais**
- Carregar um VRM pronto.
- Permitir mudar cores de cabelo, pele, olhos e roupa quando o modelo/material expuser esses parâmetros.
- Selecionar presets.
- Exportar VRM.
- Referências: pipln/avatar-studio e M3-org/CharacterStudio.

**B. Peças modulares com esqueleto compartilhado**
- Carregar catálogo de partes compatíveis.
- Trocar cabeça/cabelo/roupa/calçados/acessórios.
- Garantir que cada peça use o mesmo esqueleto, escala, origem e convenção de nomes.
- Atualizar materiais e cores.
- Salvar a combinação como JSON.
- Exportar GLB.
- Referência: Ducz.CharacterCreator.

**C. Biblioteca de itens + manifesto**
- Manter o código do editor separado dos packs de assets.
- Cada item recebe ID, categoria, miniatura, caminho do arquivo, slots compatíveis, paleta e licença.
- A interface carrega somente o necessário e combina as peças em tempo real.
- Referências: CharacterStudio e Avatar Studio.

### Limite importante da prova
Esta foi uma validação por inspeção de repositórios, READMEs, arquitetura descrita e licenças visíveis. **Não foi executado um build, nem testado no dispositivo ChromeOS do usuário.** Portanto, a compatibilidade concreta com o Chromebook ainda precisa ser comprovada com um protótipo web leve.

## Plano de protótipo para ChromeOS

### Fase 1 — prova mínima
- Página web com Three.js.
- Um modelo VRM gratuito com licença verificada.
- Visualização 3D com rotação e zoom.
- Botões para trocar preset e cores.
- Salvar e carregar a configuração em JSON.

### Fase 2 — combinar peças
- Definir uma base anime.
- Adicionar dois cabelos, duas roupas e alguns acessórios compatíveis.
- Montar as peças no mesmo esqueleto.
- Testar clipping, pesos, materiais e desempenho.
- Salvar e restaurar combinações.

### Fase 3 — personalidade
- Nome, pronomes opcionais e descrição.
- Traços de personalidade como dados independentes da aparência.
- Preferências, hobbies e estilo de roupa.
- Retrato e ficha do personagem.

### Fase 4 — jogo
- Levar o personagem para um ambiente 3D pequeno.
- Adicionar necessidades, rotina, ações e interações.
- Conectar o ciclo Pomodoro à vida do personagem.

## Checklist de teste real no ChromeOS

- [ ] Abrir o protótipo no Chrome estável.
- [ ] Confirmar suporte WebGL 2.0.
- [ ] Carregar um único modelo e medir tempo de carregamento.
- [ ] Verificar FPS e uso de memória em rotação contínua.
- [ ] Testar tela cheia, toque e mouse.
- [ ] Testar uma combinação de cabelo/roupa/acessório.
- [ ] Salvar, recarregar e conferir a persistência do JSON.
- [ ] Testar exportação GLB/VRM.
- [ ] Repetir com qualidade gráfica reduzida.

## Fontes técnicas

- Godot — exportação web: https://docs.godotengine.org/pt-br/4.x/tutorials/export/exporting_for_web.html
  - Requer WebAssembly e WebGL 2.0; Godot 4 web usa renderizador Compatibility.
- Three.js — carregamento de modelos: https://threejs.org/manual/pages/loading-3d-models.html
  - Recomenda glTF/GLB para entrega em tempo real; suporta meshes, materiais, texturas, skins, morph targets e animações.
- VRM: https://vrm.dev/en/
- three-vrm: https://github.com/pixiv/three-vrm

## Decisão recomendada

Para o primeiro marco, não iniciar por uma simulação de vida completa nem migrar o FreeSO. Criar um **editor web anime de personagens** inspirado tecnicamente em Avatar Studio/CharacterStudio e no sistema modular de Ducz.CharacterCreator. Manter a lógica de personalidade e simulação em módulos separados para adicionar depois.

O primeiro resultado demonstrável deve ser: abrir o site no ChromeOS, carregar um avatar, alterar pelo menos cabelo/cor/roupa/acessório, salvar a combinação e recuperá-la depois.
