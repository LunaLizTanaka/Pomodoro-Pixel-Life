# Biblioteca de personagens e assets — Pomodoro Pixel Life

## Direção visual aprovada

- Estética **HD Pixel Art**, detalhada e delicada.
- Abordagem **híbrida 2.5D**: cenário e câmera em 3D, com personagens/elementos renderizados para preservar a estética pixel art.
- Câmera com zoom e rotação ao redor do ambiente; observar personagens de frente, lado e costas.
- Personalização com peças prontas e peças criadas/importadas pela usuária.
- Personagens caminham pelo cenário e interagem com objetos; cabelo, roupas e acessórios podem ter movimento secundário.

A técnica definitiva dos personagens ainda será escolhida após protótipo. Não manter como decisão definitiva o pipeline exclusivamente 2D descrito anteriormente.

## Arquitetura: aparência separada de comportamento

- **Aparência:** corpo, cabeça, rosto, cabelo, roupas, calçados e acessórios.
- **Rig/animação:** esqueleto ou convenção de movimento padronizada, com ações como idle, caminhar, sentar, estudar, dormir e interagir.
- Peças intercambiáveis seguem padrões de escala, pivôs, pontos de encaixe, hierarquia e compatibilidade.
- Movimento secundário de cabelos, tecidos e acessórios pode usar ossos auxiliares, deformação, física controlada ou animações específicas por peça.
- Uma peça pode exigir ajustes próprios, mas não deve exigir reprogramar todas as ações do personagem.

## Opções técnicas a prototipar

### A — Personagem 3D estilizado com aparência pixel art
- Malha 3D, rig/esqueleto padronizado e materiais/texturas com estética pixel art.
- Permite rotação real da câmera e visualização de frente, lado, costas e ângulos intermediários.
- Cabelos e roupas podem ser peças 3D modulares ligadas ao rig; texturas e detalhes podem ser desenhados em ferramentas 2D.
- Exige compatibilidade com rig, proporções, encaixes e pesos de deformação definidos.

### B — Sprites HD Pixel Art direcionais em cenário 3D
- Personagens 2D no mundo 3D, com sprites para diferentes direções.
- Facilita desenhar personagens e roupas diretamente em pixel art.
- A rotação seleciona a direção de sprite apropriada; não há rotação volumétrica contínua real.
- Costas, laterais e diagonais exigem vistas e animações correspondentes.

### C — Solução combinada
- Usar 3D para cenário, câmera e objetos; combinar personagens 3D e sprites/elementos 2D conforme a necessidade.
- Validar consistência visual, nitidez, iluminação, profundidade e desempenho.

**Hipótese inicial para teste:** experimentar primeiro a opção A para atender à rotação livre desejada, com rig padrão e peças modulares; comparar com B antes de fechar a tecnologia. A escolha final não está implementada nem irrevogavelmente decidida.

## Padrões de compatibilidade a definir

1. Proporções e escala visual.
2. Rig padrão, nomes/hierarquia de ossos e convenções de animação (se aplicável).
3. Grade, pivôs, âncoras e pontos de encaixe para cabelos, roupas e acessórios.
4. Categorias, camadas e regras de sobreposição.
5. Formatos de arquivos-fonte e importação, incluindo criação de texturas/detalhes em ferramentas 2D.
6. Compatibilidade de cada peça com corpos, rigs, animações e outras peças.
7. Renderização pixel art: resolução, filtragem, escala, iluminação e sombras para evitar borrões durante o zoom.
8. Validação de assets importados: dimensões, formato, transparência quando aplicável, rig, pivôs, encaixes, materiais e metadados.

## Cabelos, roupas e movimento secundário

Prever cabelos curtos, longos, rabos de cavalo e maria-chiquinhas; partes separadas (base, franja, laterais, pontas e acessórios); movimento secundário específico por penteado; tecidos e acessórios com movimento; limites/colisões para evitar atravessamentos; e fallback para peças sem física própria. Peças podem fornecer parâmetros de movimento ou ossos auxiliares e herdar as animações principais do rig sempre que compatíveis.

## Criação e importação de peças próprias

O objetivo é permitir adicionar conteúdo sem alterar o código do jogo. Documentar como:
- criar texturas, padrões, detalhes e sprites em ferramenta 2D;
- criar/adaptar peças 3D modulares caso o protótipo confirme personagens 3D;
- definir categoria, identificador, escala, pivô, encaixes e compatibilidade;
- configurar materiais, paletas e movimento secundário;
- pré-visualizar e validar a peça antes de adicioná-la à biblioteca.

Formato final de importação e editor serão definidos após escolher o protótipo e a engine.

## Licenças e procedência

Registrar origem, autor, licença e atribuições exigidas. Não incluir assets externos sem verificar permissões de uso, modificação e redistribuição. Distinguir assets próprios, licenciados e placeholders. Não afirmar que um asset foi incorporado sem isso ter ocorrido.

## Plano de validação

1. Construir um cômodo 3D simples com câmera orbitável e zoom.
2. Criar uma personagem-protótipo HD Pixel Art.
3. Testar vistas frontal, lateral, traseira e ângulos intermediários.
4. Testar idle, caminhada e uma ação sentada (estudar).
5. Trocar cabelo, roupa e acessórios sem reconstruir o conjunto de animações.
6. Testar movimento secundário do cabelo e de uma peça de roupa.
7. Importar uma peça criada externamente.
8. Avaliar nitidez, iluminação, sombras, desempenho e facilidade de autoria.
9. Comparar personagem 3D com sprites direcionais antes de fechar o pipeline.

## Estado atual

**Confirmado:** estética HD Pixel Art, personalização com peças prontas e próprias, ambiente 3D com câmera móvel e exploração de abordagem híbrida 2.5D.

**Em aberto:** técnica definitiva dos personagens (3D estilizado, sprites 2D direcionais ou combinação), engine, rig, resolução, formatos e ferramenta de autoria. Não prometer compatibilidade universal sem padrões e testes.

## Próxima etapa

Criar um protótipo comparativo: quarto 3D com câmera orbitável e personagem estilizada, avaliando rotação, animações, modularidade e fluxo de criação/importação de peças.