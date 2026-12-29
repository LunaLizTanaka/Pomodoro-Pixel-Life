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


## Pesquisa complementar — Recursos do VRoid para um criador dentro do jogo

Pesquisa complementar em 2026-12-28, baseada na documentação oficial atual do VRoid.

### Recursos que podemos aproveitar como referência ou em pipeline de produção

- Editor de rosto: parâmetros e texturas para olhos, sobrancelhas, boca, maquiagem/face paint e aparência facial.
- Editor de cabelo: criação de penteados por mechas, texturas e configurações de ossos para movimento.
- Editor de roupas: peças predefinidas e roupas personalizadas por parâmetros e texturas.
- Acessórios: itens próprios; importação/exportação de acessórios como Custom Items está disponível a partir da versão 2.10.0.
- Custom Items: podem representar texturas/parâmetros de olhos e rosto, cabelo e configurações de ossos, roupas e acessórios. São arquivos .vroidcustomitem que podem ser importados em outros projetos .vroid.
- Dress-up: o ecossistema atual inclui XAvatar, XWear e XRoid para o fluxo de vestir avatares. A documentação informa que XWear/XAvatar são utilizados no recurso Dress-up e que o pacote XWear para Unity é voltado ao fluxo VRChat/VCC; não assumir que isso seja um SDK genérico para jogos independentes.
- Exportação VRM: personagens podem ser exportados como VRM 1.0 ou VRM 0.x conforme compatibilidade do destino; otimização permite reduzir polígonos, materiais e ossos.
- VRM é o formato adequado para carregar o avatar final em software compatível; .vroid permanece como arquivo-fonte do editor.

### O que pode entrar no Pomodoro Pixel Life

1. **Criador de personagem integrado com interface própria:** menus de rosto, cabelo, roupas, acessórios, cores e expressões; pré-visualização 3D com câmera giratória e zoom.
2. **Importação de avatar completo:** permitir que a pessoa carregue um VRM próprio, com validação, limites de tamanho e verificação de compatibilidade.
3. **Biblioteca de conteúdo:** personagens-base, roupas, penteados e acessórios criados especificamente para o jogo, com metadados, versões e licenças.
4. **Conteúdo 2D e 3D combinado:** retratos 2D, ícones, ilustrações, stickers e interface 2D; personagem jogável e cenário em 3D. Elementos 2D podem ser associados às expressões/estados do avatar.
5. **Sistema de animação do jogo:** idle, caminhada, corrida, sentar, dormir, estudar, escrever, usar computador, cozinhar e outras ações; animações devem ser mapeadas para o rig compatível.
6. **Movimento secundário:** testar cabelo e acessórios com bones/spring bones importados do VRM; roupas podem precisar de simulação ou animações específicas no motor.
7. **Preservação do projeto editável:** guardar .vroid e arquivos originais dos itens quando forem nossos e quando a licença permitir, além de exportar VRM otimizado para o jogo.

### Limite essencial: não embutir o editor VRoid sem autorização

A documentação oficial da Pixiv proíbe criar um aplicativo que gere ou exporte modelos/avatares/itens a partir de malhas e texturas VRoid deformadas ou combinadas sem uma licença separada da Pixiv. Portanto, não podemos simplesmente copiar a interface, o código ou a lógica interna do VRoid Studio para dentro do jogo, nem presumir que os arquivos .vroidcustomitem possam ser carregados diretamente em runtime.

O caminho seguro é criar um **editor próprio do Pomodoro Pixel Life**, com experiência de uso inspirada no fluxo de criação do VRoid, usando:
- modelos completos VRM como avatares importáveis;
- peças 3D originais criadas/licenciadas especificamente para o jogo;
- sistema modular próprio de encaixe, materiais, rig e compatibilidade;
- itens VRoid somente nos usos permitidos pela licença, e após esclarecimento com a Pixiv quando o recurso de geração dentro do jogo puder cair na restrição.

Não reutilizar a marca, interface, código ou assets do VRoid como se fossem parte licenciada do jogo. “Inspirado na experiência do VRoid” não significa copiar o software.

### Separação de funcionalidades

| Recurso | Viabilidade inicial |
|---|---|
| Importar personagem completo VRM | Sim, com runtime compatível e direitos de uso |
| Usar personagem VRoid criado pela equipe | Sim, respeitando as diretrizes e licenças dos itens |
| Criar roupas/acessórios originais para o jogo | Sim, com pipeline próprio |
| Importar .vroidcustomitem diretamente no jogo | Não presumir; formato voltado ao VRoid Studio |
| Usar XWear/XAvatar como sistema geral de mods do jogo | Não presumir; documentado para fluxo Dress-up/VRChat |
| Recriar um editor combinando malhas/texturas VRoid no jogo | Exige autorização/licença separada da Pixiv |
| Usar UI 2D junto com personagem 3D | Sim, arquitetura recomendada |

### Fontes oficiais adicionais

- Custom Items: https://vroid.pixiv.help/hc/en-us/articles/900005583186-How-to-Use-Custom-Items
- Importar/exportar Custom Items: https://vroid.pixiv.help/hc/en-us/articles/7467455312409-How-to-import-and-export-custom-items
- O que são Custom Items e formatos relacionados: https://vroid.pixiv.help/hc/en-us/articles/39513431300377-What-are-custom-items
- Dress-up sem Unity: https://vroid.pixiv.help/hc/en-us/articles/39513595775897-Q-Can-I-use-the-dress-up-feature-without-Unity
- Exportar VRM: https://vroid.pixiv.help/hc/en-us/articles/38726063278233-How-do-I-export-a-model-as-VRM
- Diretrizes VRoid Studio: https://vroid.com/en/studio/guidelines

### Conclusão e decisão de planejamento

A meta do projeto é oferecer um criador de personagens 3D dentro do próprio Pomodoro Pixel Life, com uma experiência de personalização próxima à facilidade do VRoid Studio. A implementação deverá ser um sistema próprio, não a incorporação integral do VRoid Studio. O VRoid será utilizado como ferramenta de autoria e como fonte de avatares VRM compatíveis, respeitando as licenças e buscando autorização da Pixiv antes de qualquer uso que se enquadre como gerador de modelos com componentes VRoid.

A interface do jogo poderá combinar 2D e 3D: menus e retratos 2D com personagens e mundo jogável 3D. A direção não é retornar a personagens 2D como padrão.
