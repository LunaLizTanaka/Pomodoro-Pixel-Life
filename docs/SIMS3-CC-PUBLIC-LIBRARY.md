# Biblioteca pública de CC e mods — The Sims 3

## Objetivo

Manter uma coleção organizada de mods e conteúdo personalizado públicos do The Sims 3, separando os arquivos autorizados para hospedagem das referências para conteúdo que deve continuar no site do criador.

A biblioteca não é a mesma coisa que o armazenamento local do usuário no navegador nem que a pasta de testes cas-tests/.

## Estrutura no repositório

- cas-library/README.md
- cas-library/catalog/index.json
- cas-library/packages/ (subpastas por categoria)
- cas-library/metadata/README.md
- cas-library/metadata/entry-template.json

Categorias de pacote: cabelos, roupas, acessórios, móveis, objetos, sliders, mods de gameplay e substituições padrão.

## Catálogo e metadados

O catálogo inicial está em cas-library/catalog/index.json e usa schemaVersion: 1. Cada item deve ter uma ficha baseada em cas-library/metadata/entry-template.json, com:

- identificador único, nome e categoria;
- jogo e versão compatível, quando conhecidos;
- nome do criador e URL da fonte original;
- licença e URL dos termos;
- status de redistribuição e evidência;
- modo de hospedagem, caminho do repositório e hashes dos arquivos;
- dependências e observações.

O catálogo permanece vazio até que existam registros completos. Não criar entradas com nomes, autores, páginas ou licenças inventados.

## Hospedar ou apenas referenciar

| Situação | O que publicar |
|---|---|
| Licença ou autorização expressa permite redistribuição | Binário .package, ficha, créditos, licença e hash. |
| Criador permite download, mas proíbe reupload | Apenas metadados e link para a origem oficial. |
| Termos não estão claros | Apenas referência provisória; não hospedar o binário até verificar. |

Ter um arquivo disponível publicamente não é, por si só, prova de autorização para copiá-lo para outro servidor. Não inclua meshes, texturas ou modelos extraídos do jogo base. Licenças do código-fonte e do conversor não autorizam redistribuir os arquivos de CC que eles processam.

## Separação da pasta de testes

- cas-tests/packages/: arquivos locais usados para testes; continuam ignorados pelo Git.
- cas-library/packages/: arquivos destinados à biblioteca pública; não são ignorados pelo .gitignore.
- A importação no CAS Studio continua sendo manual pelo seletor de arquivos nesta etapa. O site ainda não busca automaticamente o catálogo remoto.

## Os dois pacotes analisados nesta conversa

DEFAULT_Stylistroom_Weeb_RandomSimAddict.package e DEFAULT_CASroom_Wild Forest_RandomSimAddict.package foram usados para validar leitura DBPF/RefPack e inventário de texturas. A análise identificou recursos de objetos de Build/Buy, sem CASP/GEOM. Eles não foram copiados para a biblioteca nesta alteração: não foi fornecida uma página original ou evidência de permissão de redistribuição. Podem continuar sendo usados como arquivos de teste locais.

## Próxima etapa técnica

Após adicionar registros de CC com suas fontes e permissões verificadas:

1. implementar um carregador de catalog/index.json no CAS Studio;
2. mostrar categorias, busca, nome do criador, origem e status de licença;
3. permitir baixar arquivos hospedados no repositório;
4. para referências externas, abrir a página do criador em vez de espelhar o binário;
5. permitir selecionar arquivos e enviar ao leitor existente, mantendo o processamento local no dispositivo.
