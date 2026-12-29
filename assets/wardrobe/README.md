# Biblioteca HD Pixel Art do Guarda-Roupa

Esta pasta será a biblioteca central de personagens, roupas e acessórios do Pomodoro Pixel Life.

## Direção visual aprovada

- **Estilo:** HD Pixel Art 2D, com acabamento detalhado, delicado e estético.
- **Câmera:** permitir zoom para observar personagens e ambientes de perto.
- **Personalização:** combinar peças prontas e permitir que a usuária crie e importe peças próprias.
- **Escopo:** pipeline exclusivamente 2D. Não manter modelos, rigs ou pipeline de personagens 3D como parte desta direção.

A resolução-base, a escala de pixel e as dimensões definitivas ainda precisam ser testadas com uma personagem-protótipo antes da produção em escala.

## Princípio de arquitetura

A aparência do personagem deve ser independente de suas ações e comportamentos.

- **Aparência:** corpo, cabeça, rosto, cabelo, roupas, calçados e acessórios.
- **Comportamento/animação:** estados e ações como idle, caminhar, sentar, estudar, dormir e interagir.
- O jogo deve montar a aparência a partir de camadas/peças compatíveis e aplicar a animação sem exigir um spritesheet completo para cada combinação de roupa, cabelo e acessórios.
- As animações podem exigir variantes animadas de uma peça ou ajustes por quadro, mas não devem multiplicar assets por todas as combinações possíveis de vestuário.

## Estrutura planejada

- `characters/`: personagens completos e presets para testes.
- `bases/body/`: corpos-base e variações de silhueta.
- `bases/heads/`: cabeças e formatos de rosto.
- `face/eyes/`, `face/eyebrows/`, `face/mouth/`: elementos faciais combináveis.
- `hair/`: cabelos, franjas, laterais e partes traseiras.
- `clothing/tops/`, `bottoms/`, `skirts/`, `dresses/`, `outerwear/`, `shoes/`: roupas por categoria.
- `accessories/`: joias, brincos, chapéus, bolsas e outros acessórios.
- `spritesheets/`: folhas de sprites organizadas por peça, personagem ou animação.
- `animations/`: sequências de quadros para idle, caminhada, ações e expressões.
- `palettes/`: paletas de cores reutilizáveis.
- `manifests/`: catálogo JSON dos assets, pontos de encaixe, camadas e compatibilidades.
- `sources/` (quando necessário): arquivos-fonte editáveis e documentação de criação/importação.

## Regras de montagem e compatibilidade

1. Definir resolução-base, escala e dimensões por meio de um protótipo visual e técnico.
2. Usar uma grade, pivô, alinhamento e pontos de encaixe padronizados.
3. Definir a ordem de renderização das camadas (por exemplo: cabelo traseiro, corpo, roupa, rosto, cabelo frontal e acessórios), permitindo exceções documentadas.
4. Registrar quais bases, silhuetas, animações e outras peças cada item suporta.
5. Garantir que as peças permaneçam alinhadas durante os quadros das animações compatíveis.
6. Preferir composição em tempo de execução das camadas, evitando gerar e armazenar uma imagem para cada combinação possível.
7. Preservar transparência e usar escala por múltiplos inteiros/filtragem adequada para não borrar os pixels durante o zoom. O comportamento visual da câmera deverá ser validado no protótipo.
8. Prever uma validação de importação para verificar dimensões, formato, transparência, pivô, camada, compatibilidade e metadados antes de aceitar uma peça criada pela usuária.

## Criar e importar peças próprias

O fluxo de autoria deverá permitir que a usuária desenhe peças em uma ferramenta externa de pixel art e importe os arquivos para a biblioteca do jogo. O jogo/editor deverá orientar ou validar:

- categoria e identificador único;
- arquivo e dimensões esperadas;
- corpo/base e animações compatíveis;
- camada e ordem de desenho;
- pivô e pontos de encaixe;
- paleta ou variações de cor, quando aplicável;
- autor, origem, licença e atribuições.

O formato final de importação e o manifesto ainda serão definidos após escolher a ferramenta de autoria e validar o protótipo.

## Licenças e procedência

1. Registrar origem, autor, licença e atribuição exigida para cada asset.
2. Não adicionar assets externos sem verificar a licença e a permissão de uso, modificação e redistribuição no projeto.
3. Distinguir claramente assets próprios, assets licenciados e placeholders.
4. Não afirmar que um asset foi baixado ou incorporado sem que isso tenha sido efetivamente realizado.

## Plano de validação

1. Criar uma personagem-protótipo com uma base, rosto, cabelo, uma roupa e acessórios.
2. Testar troca de peças sem reconstruir o personagem inteiro.
3. Validar pelo menos idle, caminhada e uma ação sentada (por exemplo, estudar).
4. Testar zoom em diferentes níveis e conferir nitidez, alinhamento e legibilidade dos detalhes.
5. Importar uma peça de teste criada externamente e verificar o fluxo de validação.
6. Só então fechar resolução, convenções de nomes, manifesto e estrutura definitiva da biblioteca.

## Estado

A direção aprovada é HD Pixel Art 2D com personalização modular, incluindo peças prontas e criação/importação de peças próprias. A arquitetura separa aparência de ações/animações. Nenhum modelo 3D faz parte do pipeline ativo.

## Próxima etapa

Definir a especificação do protótipo: escala visual, resolução-base, grade/pivô, camadas, formato de arquivo e primeira personagem de teste. As escolhas devem ser validadas em conjunto antes de produzir um grande catálogo de peças.
