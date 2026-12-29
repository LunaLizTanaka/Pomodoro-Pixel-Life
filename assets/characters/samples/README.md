# Amostras de personagens VRM

Esta pasta recebe modelos VRM redistribuíveis usados para prototipagem do Pomodoro Pixel Life.

## HairSample_Female.vrm

- **Criador original:** VRoid Project (pixiv Inc.).
- **Formato:** VRM 0.x, personagem humanoide rigado.
- **Descrição:** avatar feminino de demonstração do sistema de cabelo do VRoid; twin-tails com elementos de orelhas de gato e vestido branco.
- **Uso neste projeto:** primeiro avatar técnico para testar carregamento, rig humanoide, expressões faciais e movimento secundário.
- **Licença:** CC0 1.0, conforme a lista oficial de modelos CC0 da Pixiv.
- **Tamanho de origem:** 17.518.216 bytes.
- **Atribuição:** não obrigatória; crédito recomendado: “VRoid Project (pixiv Inc.)”.

O arquivo binário é baixado sob demanda pelo instalador porque é grande. Execute na raiz do repositório:

```bash
node tools/install-vroid-assets.mjs
```

O instalador grava o modelo em `assets/characters/samples/HairSample_Female.vrm` e valida o tamanho e o Git blob SHA-1 antes de concluir. Se já existir um arquivo diferente no destino, ele não o sobrescreve; use `--force` somente quando desejar substituir o arquivo.

**Observação:** este é um avatar de amostra para validar tecnologia, não a identidade visual definitiva dos personagens. O jogo ainda não tem engine/runtime 3D, portanto o arquivo fica preparado na biblioteca de assets e ainda não aparece numa cena jogável.
