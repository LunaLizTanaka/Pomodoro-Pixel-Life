# Biblioteca Pixel Art do Guarda-Roupa

Esta pasta será a biblioteca central de personagens e itens em pixel art do Pomodoro Pixel Life. A direção do projeto foi alterada para **2D pixel art**; não manteremos pipeline, modelos, formatos ou ferramentas de personagens 3D.

## Estrutura planejada

- `characters/`: personagens completos e presets para testes.
- `bases/body/`: corpos-base e variações de silhueta.
- `bases/heads/`: cabeças e formatos de rosto.
- `face/eyes/`, `face/eyebrows/`, `face/mouth/`: elementos faciais combináveis.
- `hair/`: cabelos, franjas, laterais e partes traseiras.
- `clothing/tops/`, `bottoms/`, `skirts/`, `dresses/`, `outerwear/`, `shoes/`: roupas por categoria.
- `accessories/`: joias, brincos, chapéus, bolsas e outros acessórios.
- `spritesheets/`: folhas de sprites organizadas por personagem, peça ou animação.
- `animations/`: sequências de quadros para idle, caminhada, ações e expressões.
- `palettes/`: paletas de cores reutilizáveis.
- `manifests/`: catálogo JSON dos assets e suas compatibilidades.

## Regras de montagem

1. Definir uma resolução-base e uma escala consistente para os sprites.
2. Usar camadas e pontos de encaixe padronizados para cabelo, rosto, roupas e acessórios.
3. Manter alinhamento, pivô e dimensões consistentes entre peças compatíveis.
4. Planejar as animações para que as peças modulares continuem alinhadas em todos os quadros.
5. Registrar origem, autor, licença e atribuição exigida para cada asset.
6. Não adicionar assets externos sem verificar a licença e a permissão de modificação/uso no projeto.
7. Manter arquivos-fonte editáveis quando disponíveis, além dos sprites exportados.

## Estado da migração

A documentação e a pesquisa específicas de personagens 3D foram removidas do projeto. Nenhum modelo 3D foi mantido como asset ativo. A biblioteca será reorganizada para pixel art; os sprites e dimensões definitivas serão definidos antes de criar um grande conjunto de peças.

## Próxima etapa

Definir o estilo pixel art, a resolução-base dos personagens e o conjunto inicial de animações. Depois, criar uma personagem-base e validar a troca de cabelo, olhos, roupas e acessórios por camadas.
