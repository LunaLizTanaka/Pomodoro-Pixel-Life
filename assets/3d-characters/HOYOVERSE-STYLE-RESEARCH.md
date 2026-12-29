# Pesquisa visual — Genshin Impact e modelos 3D de VTubers

Data da revisão: 28/12/2026

## Objetivo

Usar a qualidade visual de personagens de Genshin Impact e de modelos profissionais de VTubers 3D como referências para o Pomodoro Pixel Life. O objetivo é encontrar bases originais, modelos de demonstração e fluxos de criação com aparência anime 3D detalhada — rosto expressivo, olhos elaborados, cabelo em mechas, roupas com camadas e acessórios.

**Esta pesquisa substitui a seleção anterior de modelos.** Os pacotes e candidatos da pesquisa antiga foram retirados e não devem voltar a ser apresentados como opções.

## Referência visual: Genshin Impact

Genshin Impact é referência de acabamento e linguagem visual, não uma fonte de arquivos para incorporar. Observar:
- proporções anime estilizadas e silhuetas limpas;
- olhos com íris, gradientes, reflexos e contornos bem definidos;
- cabelo construído em grandes massas e mechas individuais;
- roupas em camadas, ornamentos, bordados, metais, fitas e acessórios;
- materiais distintos para pele, olhos, cabelo, tecido e metal;
- sombreamento toon/NPR com sombras controladas no rosto e highlights estilizados;
- rig corporal e expressões faciais adequados a animação em tempo real.

Não utilizar modelos oficiais extraídos, datamined ou redistribuídos por terceiros sem autorização. Um fan model de personagem protegido também não se torna automaticamente seguro para redistribuição em nosso jogo.

### Recursos de estudo de estilo

- [Genshin Style Anime Female Base Mesh — Sketchfab](https://sketchfab.com/3d-models/genshin-style-anime-female-base-mesh-for-blender-c2d6727e8c9742feb9a4a3bccac6e0e0) — base mesh anime para Blender com shape keys de proporções e shader anime; a página declara CC BY. É referência de estudo, sujeita a atribuição e conferência dos termos do arquivo.
- [Aura — Genshin Impact style concept character (rigged)](https://sketchfab.com/3d-models/aura-genshin-impact-character-concept-rigged-30e8c7f3d8144a35a9874e2eb649f3e4) — personagem-conceito original anunciado como inspirado no estilo Genshin, com rig, texturas e shader toon. A página consultada não mostrou licença clara no resultado; **não tratar como liberado para download/redistribuição até verificar a página e os termos do autor**.
- [Estudo de shader NPR de Genshin no Blender](https://bjayers.artstation.com/blog/9oOD/blender-npr-recreating-the-genshin-impact-shader) — referência técnica de iluminação/sombreamento, não asset.
- [Blender miHoYo Shaders](https://github.com/festivities/Blender-miHoYo-Shaders) — shader comunitário GPL-3.0; avaliar obrigações e compatibilidade antes de usar. Não é autorização para usar modelos proprietários.

## Referências VTuber 3D

Modelos VTuber são úteis porque normalmente já incluem rig, expressões faciais, visemas, física de cabelo/roupa e formatos VRM/FBX/Blend. Ainda assim, é preciso verificar a licença de cada modelo e a autorização de uso dentro de um jogo distribuído.

- [Witch Adventurer — anime-style 3D model](https://sketchfab.com/3d-models/anime-style-3d-model-witch-adventurer-ed950e2189894d1d99a67b98c7cad374) — página descreve personagem original para VTubing/jogos, rig completo, 52 ARKit blendshapes, visemas, cabelo com rig, opções de roupa/acessórios e materiais toon/flat. **Licença e disponibilidade precisam ser verificadas diretamente na página antes de qualquer uso.**
- [Leo — 3D Anime Character for VTubing](https://sketchfab.com/3d-models/leo-3d-anime-character-for-vtubing-animation-b2e77239e21b420dbac95782d616d5b8) — personagem original VTuber; a descrição informa VRM com rig/física/expressões e arquivo Blend com 52 ARKit shape keys. A página direciona à venda; não é candidato gratuito confirmado.
- [Aya — Anime Style (Game Ready + VRM)](https://sketchfab.com/3d-models/aya-anime-style-game-ready-vrm-2afe675638e0458fb82300a56a6849c5) — personagem rigado, VRM/FBX, animações, expressões e cabelo animado. A página precisa ser consultada para confirmar licença, disponibilidade e redistribuição.
- [Elle — Sci-Fi Anime Girl](https://sketchfab.com/3d-models/elle-sci-fi-anime-girl-e16bf07a62e54b8ea99ca2653675bb41) — personagem original baseado em fluxo VRoid + Blender, rigado e com texturas; a página declara CC BY. Confirmar permissões do arquivo, atribuição e adequação visual antes de aprovar.
- [Mint — 3D VTuber Model Maker](https://mint.gg/vtuber-model-maker) — ferramenta web que permite montar personagens anime e exportar VRM 1.0, VRM 0.x ou GLB. É uma ferramenta de criação e experimentação; não presumir que os personagens gerados ou as partes possam ser redistribuídos no jogo sem consultar seus termos.

## VRoid: base para criar personagens originais

- [VRoid Studio](https://vroid.com/en/studio) — ferramenta de criação de avatares anime.
- [Condições oficiais dos modelos de amostra](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use) — somente os modelos explicitamente identificados como CC0 são CC0; outros samples têm condições próprias.
- [Diretrizes oficiais do VRoid Studio](https://vroid.com/en/studio/guidelines) — conteúdo/presets fornecidos pela plataforma não são todos CC0.
- [Como usar modelos de amostra](https://vroid.pixiv.help/hc/en-us/articles/31627266179865-How-to-use-sample-models) — explica o fluxo de amostras e alerta que nem todos são CC0.

VRoid é uma referência de fluxo e formato, não garantia automática de que cada item de terceiros possa ser redistribuído.

## Ferramentas e formatos para o nosso editor

- [VRM](https://vrm.dev/en/) — formato de avatar humanoide com expressões e dados próprios para personagens.
- [three-vrm](https://github.com/pixiv/three-vrm) — integração de VRM com Three.js.
- [Three.js glTF/GLB guide](https://threejs.org/manual/pages/loading-3d-models.html) — GLB/glTF é uma boa opção para carregar modelos no navegador.
- Manter VRM para avatares completos e GLB/glTF para runtime/peças, desde que rig, materiais e animações sejam compatíveis.

## Política de direitos autorais e seleção

1. Genshin Impact é referência visual; não extrair nem empacotar arquivos oficiais, personagens, texturas ou rigs proprietários.
2. Fan models de personagens existentes exigem cautela: a licença indicada pelo uploader pode não cobrir direitos do personagem original.
3. Priorizar personagens originais criados pelo artista e com licença explícita que permita uso em jogo e redistribuição.
4. Separar licença para uso pessoal, uso comercial, modificação e redistribuição. Uma permissão não implica as outras.
5. Antes de apresentar um candidato, verificar que a imagem exibida corresponde ao modelo exato e que o link abre a página desse mesmo modelo.
6. Não apresentar links repetidos como modelos diferentes.
7. Não baixar nem adicionar modelos ao repositório sem aprovação explícita do usuário.
8. Registrar autor, link individual, licença, formato, rig, expressões, texturas, limitações e estado de aprovação.

## Decisão atual

A pesquisa antiga de pacotes Broadside/Quaternius/Blender-chan foi descartada como seleção visual. Nenhum desses modelos deve ser reapresentado como candidato. A nova pesquisa deve priorizar personagens originais com estética anime 3D de alta qualidade, especialmente modelos VTuber com VRM/Blend/GLB, rig e expressões — e usar Genshin Impact somente como referência de acabamento visual.

Nenhum modelo foi aprovado, baixado ou instalado nesta revisão.
