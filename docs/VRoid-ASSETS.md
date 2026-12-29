# Materiais VRoid — Pomodoro Pixel Life

**Pesquisa registrada em:** 28/12/2026  
**Estado:** biblioteca de referência e instalador preparados; runtime 3D ainda não implementado.

## 1. Primeiro modelo incluído na biblioteca

### HairSample_Female — VRoid Project

- Formato: VRM 0.x.
- Tipo: avatar humanoide com rig VRM.
- Conteúdo visual: modelo de demonstração feminina, twin-tails com elementos de orelhas de gato e vestido branco.
- Recursos técnicos relevantes: esqueleto humanoide, expressões faciais e movimento secundário configurado no próprio avatar.
- Tamanho: 17.518.216 bytes.
- Fonte imutável: [madjin/vrm-samples, commit e16eb187100149a315ad92c3c9968f1d5baa6c7d](https://github.com/madjin/vrm-samples/tree/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta).
- Arquivo de origem: `vroid/beta/HairSample_Female.vrm`.
- Git blob SHA-1 esperado: `0e5235f9a7972fbcbceb74960479b208c27a8707`.
- Licença: CC0 1.0, conforme a relação oficial da Pixiv que identifica HairSample_Female como modelo CC0.

Atribuição não é obrigatória para este modelo, mas o projeto registrará “VRoid Project (pixiv Inc.)” como crédito recomendado. A política de licenças deve permanecer junto de cada asset, mesmo quando a licença permite redistribuição.

### Instalação automatizada

Na raiz do repositório, execute:

```bash
node tools/install-vroid-assets.mjs
```

O instalador:
1. baixa a cópia fixada por commit;
2. verifica o tamanho esperado;
3. calcula o Git blob SHA-1 e compara com o identificador conhecido da origem;
4. grava o arquivo em `assets/characters/samples/HairSample_Female.vrm`;
5. preserva qualquer arquivo diferente já existente, a menos que seja passado `--force`.

Não requer pacote npm de terceiros nem serviço pago. O ambiente documentado do projeto usa Node.js 22.

## 2. Diferença entre os formatos VRoid

| Formato | Finalidade | Uso no Pomodoro Pixel Life |
|---|---|---|
| `.vroid` | Projeto-fonte editável no VRoid Studio | Preservar quando houver um projeto-fonte com permissão para ser redistribuído. |
| `.vroidcustomitem` | Item personalizado importável em projetos `.vroid` no VRoid Studio | Não é um formato de runtime genérico do jogo. |
| `.vrm` | Avatar 3D humanoide para aplicações compatíveis | Formato de intercâmbio escolhido para os primeiros testes de runtime. |
| XWear / XAvatar | Dados do fluxo Dress-up do ecossistema VRoid | Não presumir compatibilidade genérica; dependem das ferramentas e extensões suportadas pela documentação VRoid. |

A documentação da Pixiv informa que Custom Items podem conter texturas/parametrizações faciais, cabelo, ossos, roupas e acessórios, mas são importados em arquivos `.vroid` pelo VRoid Studio. Eles não entram diretamente num jogo próprio como roupas intercambiáveis sem uma etapa de conversão e um pipeline compatível.

## 3. Critérios para os próximos materiais

Só adicionar ao repositório materiais que cumpram todos estes pontos:

- download gratuito ou licença já disponível, mantendo o orçamento total de R$ 0;
- autorização explícita para redistribuir o arquivo no repositório e incorporá-lo ao software;
- registro do autor, fonte, licença, atribuição, formato e hash;
- compatibilidade com o pipeline que vier a ser escolhido;
- ausência de segredos, dados pessoais ou dependências pagas.

Um item ser gratuito ou permitir uso comercial **não** significa automaticamente que permite redistribuição do arquivo original. Por esse motivo, itens de lojas de assets com proibição de redistribuição não serão copiados para o repositório. Eles podem ser citados como referência externa, mas não empacotados no jogo.

## 4. Limite técnico atual

A branch `main` não contém engine, cena, carregador VRM nem aplicação executável. A seleção da engine continua em aberto. Unity + UniVRM é uma possibilidade já pesquisada, mas não uma decisão final.

Portanto, esta etapa prepara a biblioteca e o instalador do modelo. A integração visual do avatar numa cena jogável só pode ser feita depois de escolher a engine/runtime e implementar o carregamento de VRM 0.x/1.0.

## 5. Referências oficiais e de origem

- [VRoid Studio — condições dos modelos de amostra e relação dos modelos CC0](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use)
- [VRoid Studio — importar/exportar Custom Items](https://vroid.pixiv.help/hc/en-us/articles/7467455312409-How-to-import-and-export-custom-items)
- [VRoid Studio — o que são Custom Items e software compatível](https://vroid.pixiv.help/hc/en-us/articles/39513431300377-What-are-custom-items)
- [VRoid Studio Guidelines — direitos dos presets e conteúdo fornecido pela Pixiv](https://vroid.com/en/studio/guidelines)
- [VRM sample repository — arquivo e licença/origem](https://github.com/madjin/vrm-samples/tree/e16eb187100149a315ad92c3c9968f1d5baa6c7d/vroid/beta)
