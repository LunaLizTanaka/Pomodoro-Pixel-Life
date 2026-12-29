# Biblioteca de móveis 3D

## Direção aprovada

A prioridade é usar os arquivos de CC do The Sims 4 enviados e escolhidos pela usuária, preservando a aparência real dos móveis e objetos. Não substituir esses CC por pacotes genéricos, packs low-poly aleatórios ou alternativas que a usuária não escolheu.

A usuária não selecionou o Furniture Asset Pack 3D — Aline como substituto. Ele não deve ser tratado como pacote preferido nem adicionado ao projeto.

## Estado atual do cenário

- A cena ainda contém móveis procedurais de fallback.
- src/game/world.ts ainda carrega modelos técnicos externos do pacote 3DAssets.dev para cama, escrivaninha, sofá e mesa/telefone.
- Esses modelos são provisórios e não atendem ao objetivo visual final. Ainda não foram substituídos pelos arquivos CC da usuária.
- public/assets/furniture/maxis-match/catalog.json continua sem modelos locais.
- Nenhum arquivo .package enviado foi convertido, integrado ou commitado no repositório.

A próxima integração deve substituir os modelos provisórios com modelos convertidos dos CC selecionados, após validar geometria, textura, escala, orientação, colisão e licença.

## CC recebidos e inventariados em 2026-12-29

Anexos originais:
- LUCK.[OCT-102]locker.package
- LUCK.[OCT-101]door.package
- 猫猫系列CC.zip
- 三色堇 (1).zip
- 三色堇.zip
- TERRY_towel basket_simri.package
- TERRY_cosmetics shelf_simri.package

Os dois ZIPs 三色堇 têm SHA-256 idêntico. Contagem sem duplicar a coleção: quatro pacotes individuais + 17 pacotes em 猫猫系列CC.zip + 8 em 三色堇.zip = 29 pacotes.

A inspeção local identificou DBPF 2.1 nos 29 pacotes, 2.151 recursos no total, 109 recursos MODL/MLOD e 476 IMG. Esta é apenas uma leitura do índice: ainda não é uma conversão de modelos.

## Biblioteca de CC no navegador

Implementado inicialmente:
- Painel de importação para arquivos .package e .zip.
- Leitor DBPF v2 com validação de limites e inventário de recursos.
- Leitura ZIP de entradas stored e deflate, com verificação CRC32 e limites contra arquivos excessivos.
- Nenhum upload automático dos anexos; os binários originais permanecem fora do GitHub.

Ainda pendente:
- Executar a importação dos anexos pela interface no Chrome.
- Mover descompressão e parsing para Web Worker.
- Decodificar recursos MODL/MLOD/RCOL e texturas IMG.
- Construir GLB com geometria, UVs, materiais, texturas e recolorações.
- Mostrar prévia 3D e permitir seleção de variantes.
- Guardar modelos convertidos e metadados no IndexedDB.
- Exportar/importar backup da biblioteca.
- Ligar cada item ao catálogo do cenário com escala, orientação, collider e ponto de interação.

## Licenças e atribuição

Conteúdo personalizado criado para The Sims 4 não é automaticamente liberado para uso em outro jogo ou site. A licença do criador continua sendo essencial para saber se uma malha pode ser convertida, modificada e redistribuída fora do jogo.

Regras:
- Os anexos da usuária podem ser usados para testes locais nesta conversa, mas não devem ser publicados no repositório por padrão.
- Não incluir arquivos .package, conteúdo extraído dos jogos ou meshes/texturas de CC sem permissão.
- Só redistribuir assets quando a licença individual autorizar expressamente esse uso ou houver autorização escrita do criador.
- Registrar autor, origem, URL, licença, atribuição e restrições de cada asset.
- Não sugerir afiliação ou aprovação pela EA, Maxis ou The Sims.
- A licença MIT de qualquer ferramenta de conversão não concede direitos sobre os assets que ela lê.

Referências:
- EA — Política de Modificações: https://help.ea.com/pt-br/articles/the-sims/the-sims-4/mods-policy/
- Creative Commons CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/
- Conversor de referência: https://github.com/infinition/sims-package2glb

## Integração de um móvel convertido

1. Validar o GLB em um visualizador independente e no Chrome.
2. Registrar origem, autor, licença e atribuição.
3. Colocar apenas o modelo autorizado em public/assets/furniture/maxis-match/.
4. Adicionar o item ao catalog.json com id, file, position, rotation e interaction.
5. Ajustar escala em metros, orientação, collider e ponto de aproximação.
6. Verificar que a personagem não atravessa o móvel e que as ações contextuais correspondem ao objeto.
7. Não remover o fallback até o modelo convertido carregar corretamente e ser validado.