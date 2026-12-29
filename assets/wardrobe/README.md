# Biblioteca 3D do Guarda-Roupa

Esta pasta será o catálogo central de modelos e peças 3D que o editor poderá listar no guarda-roupa. Preferir GLB/glTF para runtime no navegador e VRM para avatares completos quando adequado.

## Estrutura planejada

- `characters/`: avatares completos para testes de importação/visualização; não são roupas.
- `bases/`: corpos e cabeças-base.
- `hair/`: cabelos e peças de cabelo.
- `clothing/tops/`, `bottoms/`, `dresses/`, `outerwear/`, `shoes/`: peças vestíveis.
- `accessories/`: chapéus, orelhas, joias, bolsas etc.
- `materials/`: materiais e texturas.
- `manifests/`: catálogo JSON lido pelo guarda-roupa.

## Nova direção artística

Pesquisar modelos originais de VTubers 3D e personagens anime 3D com qualidade visual próxima ao acabamento de Genshin Impact: rostos detalhados, olhos expressivos, cabelo em mechas volumosas, roupas elaboradas, acessórios e materiais toon/NPR.

Genshin Impact é apenas referência visual. Não incorporar modelos oficiais extraídos do jogo nem fan models de personagens protegidos sem autorização adequada. Não usar modelos da seleção anterior como candidatos ou substitutos.

## Política de importação

1. Verificar a página exata do modelo e garantir que a imagem apresentada corresponda ao arquivo anunciado.
2. Confirmar licença de modelo, texturas, rig, animações e dependências separadamente.
3. Confirmar que a licença permite uso no jogo, modificação e redistribuição necessárias.
4. Baixar somente após aprovação explícita do usuário.
5. Manter licença/README original junto dos arquivos.
6. Testar rig, escala, materiais, expressões, clipping e desempenho.
7. Não tratar avatar completo como roupa modular; peças vestíveis precisam ser separadas e compatíveis com o corpo/rig.

## Estado atual

A lista antiga de candidatos foi removida. O manifesto foi zerado para não carregar modelos rejeitados. Nenhum binário foi baixado ou instalado.

O guarda-roupa deve listar como instalados somente itens com `status: "installed"` e caminho local validado. Itens externos não devem aparecer como se já estivessem no projeto.

## Próxima etapa

Selecionar e aprovar uma base VTuber/anime 3D que corresponda à direção visual; depois testar o sistema de roupas com essa mesma base, evitando construir o guarda-roupa sobre modelos que serão descartados.
