# Biblioteca de CC — arquivos de teste

Esta pasta é reservada aos arquivos de conteúdo personalizado (CC) do The Sims 4 usados para testar a importação e a substituição dos móveis no Pomodoro Pixel Life.

## Como adicionar arquivos

1. Envie os arquivos `.package` para esta pasta pelo GitHub.
2. Para arquivos compactados, prefira enviar cada `.package` individualmente. ZIPs podem ser usados para testes do importador, mas não serão tratados como móveis instalados automaticamente.
3. Depois do envio, informe os nomes dos arquivos para que a integração com o catálogo seja configurada e testada.

## Manifesto

O arquivo `manifest.json` registra os arquivos que o aplicativo poderá carregar. Depois de adicionar um arquivo, inclua nele o caminho relativo correspondente, por exemplo:

```json
{
  "version": 1,
  "assets": [
    {
      "id": "nome-curto-do-movel",
      "file": "Nome do arquivo.package",
      "type": "package"
    }
  ]
}
```

Não invente IDs repetidos. Mantenha os nomes dos arquivos exatamente como aparecem nesta pasta.

## Atenção à privacidade e aos direitos de uso

O repositório Pomodoro Pixel Life é **público**. Qualquer arquivo enviado para esta pasta ficará acessível publicamente e poderá ser copiado por outras pessoas. Envie somente conteúdo que você criou ou cuja licença/permissão autorize redistribuição pública. Não envie arquivos pessoais, conteúdo pago ou CC cuja licença proíba redistribuição.

O GitHub também impõe limites de tamanho para arquivos comuns (100 MB por arquivo).