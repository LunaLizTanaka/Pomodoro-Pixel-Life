# Biblioteca de móveis 3D

> Este documento acompanha principalmente a biblioteca de móveis/CC do The Sims 4 usada pelo simulador. A coleção pública de conteúdo do The Sims 3 possui estrutura e política próprias em [cas-library/](../cas-library/README.md) e [docs/SIMS3-CC-PUBLIC-LIBRARY.md](./SIMS3-CC-PUBLIC-LIBRARY.md).

## Direção aprovada

A prioridade é usar os arquivos de CC do The Sims 4 enviados e escolhidos pela usuária, preservando a aparência real dos móveis e objetos. Não substituir esses CC por pacotes genéricos, packs low-poly aleatórios ou alternativas que a usuária não escolheu.

A usuária não selecionou o Furniture Asset Pack 3D — Aline como substituto. Ele não deve ser tratado como pacote preferido nem adicionado ao projeto.

## Estado atual do cenário

- A cena ainda contém móveis procedurais de fallback.
- `src/game/world.ts` ainda carrega modelos técnicos externos do pacote 3DAssets.dev para cama, escrivaninha, sofá e mesa/telefone.
- Esses modelos são provisórios e não atendem ao objetivo visual final. Ainda não foram substituídos pelos arquivos CC da usuária.
- `public/assets/furniture/maxis-match/catalog.json` continua sem modelos locais.
- Seis `.package` foram convertidos em teste local para GLB, mas nenhum GLB ou pacote original foi adicionado ao repositório ou ao cômodo.

A próxima integração deve ligar os GLBs selecionados da Biblioteca ao catálogo e à sala, após validar geometria, texturas, escala, orientação, posição, colisão, ponto de aproximação, interação e permissão de uso.

## CC recebidos e inventariados em 2026-12-29

Anexos originais:
- `LUCK.[OCT-102]locker.package`
- `LUCK.[OCT-101]door.package`
- `猫猫系列CC.zip`
- `三色堇 (1).zip`
- `三色堇.zip`
- `TERRY_towel basket_simri.package`
- `TERRY_cosmetics shelf_simri.package`

Os dois ZIPs `三色堇` têm SHA-256 idêntico. Contagem sem duplicar a coleção: quatro pacotes individuais + 17 pacotes em `猫猫系列CC.zip` + 8 em `三色堇.zip` = 29 pacotes.

A inspeção local identificou DBPF 2.1 nos 29 pacotes, 2.151 recursos no total, 29 MODL, 80 MLOD e 476 IMG.

## Conversões reais de teste

Seis pacotes foram convertidos com o WASM gerado pelo projeto, sem enviar os arquivos ao servidor e sem commitá-los:

| Pacote | Malhas GLB | Triângulos | GLB gerado |
|---|---:|---:|---:|
| `TERRY_cosmetics shelf_simri.package` | 1 | 946 | 1.123.920 bytes |
| `TERRY_towel basket_simri.package` | 1 | 597 | 1.313.732 bytes |
| `LUCK.[OCT-102]locker.package` | 1 | 55.664 | 3.356.684 bytes |
| `LUCK.[OCT-101]door.package` | 3 | 39.598 | 2.302.208 bytes |
| `LUCK.[WE-113]Two-color pillow.package` (ZIP `猫猫系列CC.zip`) | 1 | 5.280 | 243.768 bytes |
| `LUCK.[Jul-111]Bedside table with bow tie.package` (ZIP `三色堇.zip`) | 1 | 29.408 | 1.032.056 bytes |

Os seis GLBs passaram por uma verificação estrutural local de GLB 2.0, incluindo chunks, bufferViews, accessors, imagens, materiais e referências. Isso não substitui a validação visual no Chrome nem significa que já estejam integrados à sala.

## Biblioteca de CC no navegador

Implementado:
- Painel para importar `.package` e `.zip`.
- Leitor de índice DBPF v2 com validação de limites.
- ZIP stored/deflate, CRC32, limites contra conteúdo excessivo e decodificação de nomes UTF-8, GBK e Info-ZIP Unicode Path.
- Web Worker cancelável para inventário e conversão.
- Núcleo Rust/WebAssembly baseado em `sims-package2glb`, com saída GLB e limites de memória.
- Botão de conversão por pacote; cada instância de modelo distinta dentro do pacote é exportada como GLB separado e cada saída pode ser guardada individualmente em Dexie/IndexedDB.
- Prévia 3D independente da sala com rotação e zoom; cada modelo separado tem seu próprio botão de prévia e download.
- Nenhum upload automático de `.package` ou GLB; os arquivos originais e as seis saídas de teste permaneceram locais.

Ainda pendente:
- Validar visualmente o fluxo interativo e a prévia 3D no ChromeOS e Android.
- Exibir/selecionar recolorações e variantes de um mesmo objeto.
- Testar pacotes com dependências externas e ampliar recursos/formatos suportados.
- Exportar/importar backup portátil da biblioteca.
- A integração básica já permite colocar os GLBs salvos no cômodo, selecionar, mover, girar e remover, salvando as posições no IndexedDB. Categorias, ações contextuais, escala e collider manual por item e ponto de interação específico continuam pendentes.
- Substituir os móveis provisórios somente após validar cada item no cômodo.

## Licenças e atribuição

Conteúdo personalizado criado para The Sims 4 não é automaticamente liberado para uso em outro jogo ou site. A licença do criador continua sendo essencial para saber se uma malha pode ser convertida, modificada e redistribuída fora do jogo.

Regras:
- Os anexos podem ser usados para testes locais; não publicar os originais ou modelos convertidos no repositório por padrão.
- Não incluir arquivos `.package`, conteúdo extraído dos jogos ou meshes/texturas de CC sem permissão.
- Só redistribuir assets quando a licença individual autorizar expressamente esse uso ou houver autorização escrita do criador.
- Registrar autor, origem, URL, licença, atribuição e restrições de cada asset.
- Não sugerir afiliação ou aprovação pela EA, Maxis ou The Sims.
- A licença MIT do conversor cobre o código adaptado, não concede direitos sobre os assets que ele lê.

Referências:
- EA — Política de Modificações: https://help.ea.com/pt-br/articles/the-sims/the-sims-4/mods-policy/
- Creative Commons CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/
- Conversor de referência: https://github.com/infinition/sims-package2glb
- Avisos e licença do núcleo adaptado: `wasm-converter/THIRD_PARTY_NOTICES.md` e `wasm-converter/LICENSE.sims-package2glb`.

## Integração de um móvel convertido

1. Abrir a prévia e conferir a aparência, materiais e texturas.
2. Registrar origem, autor, licença e atribuição.
3. Associar o modelo convertido a uma categoria/tipo de móvel.
4. Definir posição, orientação, escala, collider e ponto de aproximação.
5. Associar ações contextuais que façam sentido para o móvel.
6. Verificar que a personagem não atravessa o móvel e consegue chegar ao ponto de interação.
7. Não remover o fallback até o modelo convertido carregar corretamente e ser validado visualmente no cômodo.

## Exportação multiobjeto (correção em 2026-12-29)

A primeira versão achatava todos os meshes escolhidos de um `.package` em um único GLB. Isso misturava objetos independentes. A correção atual agrupa por instance ID de MODL/MLOD e gera um GLB por instância, mantendo juntas as malhas que compõem o mesmo objeto. A biblioteca apresenta e armazena cada saída separadamente. A nova versão ainda precisa passar pelos checks do GitHub Actions e ser repetida com os pacotes reais para confirmar quantas saídas cada pacote produz.
