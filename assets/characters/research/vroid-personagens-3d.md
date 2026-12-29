# Pesquisa técnica — Personagens 3D com VRoid Studio e VRM

Data da pesquisa: 2026-12-28

## Decisão de direção

A preferência da usuária é por personagens 3D reais, não personagens 2D HD Pixel Art. O projeto Pomodoro Pixel Life deve investigar uma direção 3D, com câmera livre (rotação e zoom), personagens humanoides animados e personalização visual.

O VRoid Studio é uma ferramenta candidata para criação dos personagens-base e produção de modelos próprios. Não é necessário criar do zero um editor de personagens 3D.

## Fluxo técnico possível

1. Criar personagens no VRoid Studio e manter os arquivos-fonte .vroid para edição.
2. Exportar versões .vrm para integração no jogo.
3. Importar e renderizar os modelos no motor de jogo.
4. Implementar controle de personagem, câmera, interações e animações específicas do Pomodoro Pixel Life.
5. Avaliar movimento secundário de cabelos/roupas/acessórios usando recursos do VRM, como Spring Bones, e/ou simulação própria do motor.
6. Criar um sistema de importação de modelos VRM próprios, sujeito a compatibilidade, otimização e direitos de uso.

VRoid distingue .vroid (formato-fonte editável no VRoid Studio) de .vrm (formato de intercâmbio/exportação); VRM exportado não pode ser reaberto diretamente no editor VRoid. Portanto, preservar os .vroid originais é importante.

## Integração e ferramentas

- VRoid Studio exporta modelos humanoides como VRM.
- VRM é destinado a avatares 3D e pode ser usado em jogos e aplicações compatíveis.
- UniVRM é a implementação oficial/comunitária de referência para importar/exportar VRM no Unity; suporta VRM 1.0, VRM 0.x e glTF 2.0, inclusive importação em runtime.
- Unity + UniVRM é uma rota de protótipo concreta. A escolha final do motor ainda deve considerar desempenho, licença, pipeline de animação, plataforma-alvo e experiência de desenvolvimento.
- VRM pode incluir rig, expressões e dados de movimento secundário. Testar compatibilidade de cada recurso no motor escolhido.

## Limitações de licença — ponto crítico

As diretrizes da Pixiv permitem usos comerciais dos modelos criados no VRoid Studio e dos conteúdos padrão sem cláusulas especiais, mas itens com termos específicos seguem suas próprias licenças.

A Pixiv informa que aplicativos que gerem ou exportem modelos 3D/avatares/itens compostos por malhas e texturas deformadas ou combinadas a partir de conteúdo criado no VRoid Studio exigem licença separada. Isso pode afetar um editor de personagem embutido no jogo que recombine componentes nativos do VRoid. Não presumir que a permissão de uso comercial de um modelo exportado também autoriza distribuir um gerador de avatares.

Estratégia prudente:
- Usar VRoid para produzir personagens completos próprios, exportados como VRM, como conteúdo do jogo.
- Permitir importação de modelos VRM externos apenas quando o usuário tiver os direitos e a licença permitir o uso pretendido.
- Antes de implementar um editor interno que combine peças do VRoid, consultar a Pixiv sobre licença de aplicação/gerador.
- Para roupas, cabelos e acessórios de terceiros, verificar licença individual, atribuição, uso comercial, modificação e redistribuição.
- Preservar arquivos .vroid originais e metadados/licenças dos assets.

## Escopo de protótipo recomendado

Criar um protótipo mínimo com:
- um personagem VRoid próprio exportado em VRM;
- cenário 3D simples;
- câmera orbitável com zoom;
- animações idle, caminhar, sentar e uma atividade de foco;
- teste de expressões faciais e movimento secundário do cabelo;
- medição de desempenho e tamanho do modelo.

Depois comparar importação de VRM em Unity + UniVRM com outras opções de motor antes de fixar a arquitetura.

## Fontes oficiais consultadas

- VRoid — VRM export: https://vroid.pixiv.help/hc/en-us/articles/15760756822297-I-want-to-learn-more-about-the-VRM-export-feature
- VRoid — formatos .vroid e .vrm: https://vroid.pixiv.help/hc/en-us/articles/23731198070809-About-file-formats-used-by-VRoid-Studio
- VRoid Studio Guidelines: https://vroid.com/en/studio/guidelines
- VRoid — uso comercial de modelos criados: https://vroid.pixiv.help/hc/en-us/articles/4405813333657-Can-I-use-the-models-created-with-VRoid-Studio-Stable-Ver-for-commercial-purposes
- UniVRM (GitHub): https://github.com/vrm-c/UniVRM
- VRM — importação no Unity: https://vrm.dev/en/univrm/import/univrm_import/

## Estado

Esta pesquisa registra uma direção preferencial e uma rota de protótipo; não representa ainda uma decisão definitiva de motor, licença adicional obtida, nem implementação concluída. Nenhum modelo de terceiros foi baixado ou incorporado.
