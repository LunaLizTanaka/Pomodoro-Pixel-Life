# Pomodoro Pixel Life

Projeto em fase de pesquisa e preparação de assets. A engine e o runtime 3D ainda não foram escolhidos/implementados.

## Materiais VRoid

A biblioteca de personagens contém um manifesto e um instalador para o primeiro avatar VRM de prototipagem.

Para baixar e verificar o arquivo na pasta do projeto:

```bash
node tools/install-vroid-assets.mjs
```

Documentação: [docs/VRoid-ASSETS.md](docs/VRoid-ASSETS.md). O arquivo será colocado em `assets/characters/samples/HairSample_Female.vrm`.

O avatar é um modelo de demonstração licenciado sob CC0. Ele serve para validar o pipeline VRM, não define o visual final dos personagens. A integração numa cena jogável depende da escolha e implementação da engine.

## Regras

- Manter o orçamento em R$ 0.
- Verificar licenças antes de copiar assets.
- Não incluir arquivos de terceiros cuja licença proíba redistribuição.
- Preservar os arquivos-fonte e registrar origem, licença e hash de cada recurso.
