# Biblioteca 3D do Guarda-Roupa

Esta pasta será o catálogo central de modelos e peças 3D que o editor poderá listar no guarda-roupa. Os modelos devem ser arquivos locais do projeto (GLB/glTF preferencialmente; VRM para avatares completos) acompanhados de licença e metadados.

## Estrutura planejada

- `characters/`: avatares completos usados para testes de importação/visualização, não como roupas.
- `bases/`: corpos e cabeças-base.
- `hair/`: cabelos e peças de cabelo.
- `clothing/tops/`, `bottoms/`, `dresses/`, `outerwear/`, `shoes/`: peças vestíveis.
- `accessories/`: chapéus, orelhas, joias, bolsas etc.
- `materials/`: materiais e texturas.
- `manifests/`: catálogo JSON que o guarda-roupa poderá ler.

## Prioridade artística corrigida (decisão do usuário)

A biblioteca de produção deve priorizar assets de anime 3D compatíveis com as referências fornecidas: rosto delicado, olhos grandes detalhados, cabelo em mechas volumosas e roupas anime elaboradas. Modelos realistas, low-poly ou com estética incompatível não devem ser tratados como candidatos visuais para os personagens finais.

VRoid Studio e modelos VRM de estética anime são referências de fluxo de criação e formato, mas cada modelo/peça precisa ter licença individual verificada. A compatibilidade técnica com VRM não garante qualidade visual nem autorização de redistribuição.

Quaternius foi removido da seleção e do catálogo por não corresponder à direção artística. Não usar nem instalar esses modelos.

## Recursos encontrados para avaliação técnica (não aprovados como visual final)

| Recurso | Categoria | Licença declarada | Uso no projeto |
|---|---|---|---|
| Broadside — 50 Free 3D Anime Characters | Avatares completos de teste | CC0 1.0 | Testar importação GLB/VRM, rig humanoide e expressões; não são roupas nem bases modulares |
| Quaternius — Universal Base Characters | Corpos-base humanoides | CC0 1.0 | Base técnica/compatibilidade de rig; estilo visual diferente da meta anime |
| Quaternius — Modular Character Outfits Fantasy | Roupas modulares | CC0 1.0 | Biblioteca técnica de vestuário intercambiável; adaptar/avaliar proporções e clipping |
| VRoid Studio sample models | Avatares de exemplo | CC0 para os samples identificados na documentação oficial | Testes de VRM e referência anime; verificar cada arquivo/sample |

## Política de importação

1. Baixar o pacote apenas da página oficial do autor.
2. Manter o README/licença original junto aos arquivos.
3. Preferir GLB/glTF para runtime no navegador; manter VRM para testes de avatar quando necessário.
4. Testar cada peça no corpo/rig compatível e verificar clipping, pesos, escala e texturas.
5. Registrar autor, URL, licença, data de verificação, formato e versão no manifesto.
6. Não importar modelos oficiais extraídos de Genshin Impact, Honkai: Star Rail ou outros jogos comerciais.
7. Não tratar avatar completo como roupa modular. Peças de vestuário precisam ser separadas e compatíveis com o rig/corpo.

## Estado atual

O catálogo e a estrutura lógica foram preparados. **Os arquivos binários dos modelos ainda não foram baixados nem colocados nesta pasta.** O ambiente de edição disponível nesta sessão não oferece uma transferência binária externa confiável para baixar pacotes grandes e enviá-los ao GitHub.  Não marcar nenhum asset como instalado até que o arquivo real esteja no repositório e seja validado.

## Próxima etapa de integração

Implementar o leitor de `manifests/wardrobe-assets.json` no editor. O guarda-roupa deve apresentar somente itens com `status: "installed"` e caminho local válido; itens ainda externos aparecem como disponíveis para importação, nunca como se já estivessem instalados.


## Candidatos anime 3D aguardando aprovação
- [Broadside — 50 Free 3D Anime Characters](https://broadside2037.itch.io/free-3d-anime-characters): CC0 1.0 declarado; VRM/GLB/FBX; avatares completos, não roupas modulares.
- [Broadside — Wolf/Werewolf Anime Pack](https://broadside2037.itch.io/free-vrchat-avatars-wolf): CC0 1.0 declarado; 16 avatares completos.
- [Broadside — Cyberpunk Anime Pack](https://broadside2037.itch.io/free-vrchat-avatars-cyberpunk): CC0 1.0 declarado; 16 avatares completos.
- [Broadside — Pink Hair Anime Pack](https://broadside2037.itch.io/free-vrchat-avatars-pink-hair): CC0 1.0 declarado; 17 avatares completos.
- [Blender-chan — Amarillo](https://getassetpack.com/asset/blender-chan): personagem anime Blender com rig e shape keys; confirmar licença na fonte original.

Todos aguardam aprovação do usuário. Avatares completos testam importação e aparência, mas não são peças de roupa separadas. Para cabelo/roupas modulares, buscar itens VRoid/BOOTH com permissão expressa de modificação e redistribuição no jogo.
