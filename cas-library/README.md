# Biblioteca pública de conteúdo personalizado — The Sims 3

Esta é a coleção pública do projeto para mods e conteúdo personalizado (CC) do The Sims 3. Ela é separada da pasta local de testes cas-tests/ e do armazenamento particular da Biblioteca de CC no navegador.

## O que entra aqui

- Arquivos .package cujo criador permita redistribuição pública.
- Metadados para identificar item, criador, origem, categoria, jogo e licença.
- Referências para downloads originais quando a hospedagem do binário não for permitida ou não estiver confirmada.

## Categorias

Os pacotes autorizados devem ficar em packages/, na categoria correspondente:

- hairstyles/: cabelos.
- clothing/: roupas e conjuntos.
- accessories/: acessórios, maquiagem, olhos e detalhes de aparência.
- furniture/: móveis.
- objects/: objetos de Build/Buy que não sejam classificados como móveis.
- sliders/: sliders e morphs.
- gameplay-mods/: mods de gameplay, scripts e tuning.
- default-replacements/: substituições padrão.

O índice fica em catalog/index.json. A ficha de cada item deve seguir metadata/entry-template.json.

## Regra de publicação

**Disponível publicamente para download não significa automaticamente autorizado para reupload.** Antes de colocar um arquivo binário nesta biblioteca, registre a permissão expressa do criador ou uma licença que permita redistribuição. Se a condição for desconhecida, não copie o .package: cadastre apenas a página original de download e marque a redistribuição como unknown.

Não remova créditos, não altere a licença do criador, não declare autoria do conteúdo de terceiros e não inclua conteúdo extraído dos arquivos oficiais do jogo. A licença do leitor/conversor do projeto não se estende aos mods e CC.

## Como adicionar um item

1. Verifique a página original e as regras de redistribuição do criador.
2. Crie uma ficha baseada em metadata/entry-template.json.
3. Adicione o registro a catalog/index.json, usando um id único.
4. Se a redistribuição for autorizada, coloque o .package correspondente na pasta correta e registre o caminho, tamanho e SHA-256 em files.
5. Se não for autorizada ou estiver incerta, mantenha apenas source_url e use hosting.mode = "external-reference".
6. Confirme créditos, versão do jogo, dependências e eventuais restrições.

## Estrutura e estado inicial

- catalog/: índice público pesquisável em JSON.
- packages/: arquivos .package autorizados, separados por categoria.
- metadata/: modelo de ficha e instruções.
- O índice começa vazio. Isso é intencional: nenhum item é apresentado como licenciado sem uma fonte verificável.

## Importação no CAS Studio

Nesta etapa, esta pasta organiza e publica os arquivos e metadados no repositório. O CAS Studio ainda **não** possui uma tela que carregue automaticamente o índice remoto ou baixe os pacotes desta biblioteca. Para testar um arquivo no CAS Studio, selecione-o manualmente pelo botão de importação. A integração do catálogo público à interface fica como etapa técnica posterior.
