# Direção de interface — modo Simulação

**Projeto:** Pomodoro Pixel Life  
**Estado:** primeira rodada aplicada ao protótipo browser  
**Referência de experiência:** organização visual e hierarquia do modo Simulação de The Sims 4  
**Identidade:** interface original do Pomodoro Pixel Life

## Objetivo

A interface deve comunicar imediatamente que o usuário está dentro de um jogo de simulação de vida, e não em um painel administrativo. A referência é a clareza do HUD do modo Simulação: mundo 3D como foco, relógio e velocidade acessíveis, informações do Sim agrupadas e ações contextuais próximas do cenário.

A implementação não utiliza logotipos, ícones, texturas, capturas de tela ou outros arquivos proprietários de The Sims 4. A inspiração é de organização e fluxo de interação; cores, componentes, tipografia e identidade permanecem próprios.

## Hierarquia do modo Simulação

1. **Mundo 3D:** maior área visual, com nome do lote, estado do mundo e dicas de câmera discretas.
2. **Barra superior:** identidade do jogo, dia/hora, entrada do Modo Construção, pausa e velocidades 1×/2×/4×.
3. **Necessidades:** painel prioritário, com valores legíveis e barras de progresso.
4. **Ações contextuais:** mostra interações do objeto selecionado ou o estado da atividade atual; não pressupõe móveis de demonstração.
5. **Habilidades:** progresso secundário, compacto e escaneável.
6. **Personagem:** seleção, nome e importação de arquivos VRM/VRoid.
7. **Estado local:** indicação de persistência no navegador e privacidade dos arquivos.

## Modo Construção

Ao entrar no Modo Construção, a simulação pausa e a Biblioteca de CC e a lista de móveis colocados tornam-se o foco. O catálogo mantém busca, filtros por cômodo, miniaturas, prévia 3D expandida, importação/conversão, colocação e controles de transformação.

O estado vazio do lote deve ser tratado como um estado intencional, não como erro: a mensagem orienta a escolher um modelo na biblioteca para começar a decorar.

## Linguagem visual

- Superfícies claras com transparência moderada, bordas suaves e sombras discretas.
- Verde-água e tons de natureza como acento principal, transmitindo calma e vida.
- Tipografia de interface sem serifa, hierarquia forte e números tabulares no relógio.
- Botões de ação com estados de hover, foco e desabilitado visíveis.
- Cartões compactos e consistentes, sem competir com o cenário 3D.

## Responsividade e acessibilidade

- Desktop: cenário e HUD lateral em duas colunas; painel lateral tem rolagem independente.
- Telas menores: controles de tempo passam para uma segunda linha e os painéis fluem abaixo do cenário.
- Alvos de toque devem ter altura confortável; foco de teclado precisa permanecer visível.
- Respeitar `prefers-reduced-motion`.
- Não adicionar controles visuais que aparentem funcionar sem possuir uma ação implementada.

## Próximas evoluções visuais

- Retrato real do personagem ativo, com fallback elegante quando nenhum VRM foi importado.
- Ícones vetoriais próprios para necessidades, habilidades e categorias de construção.
- Painéis de relações, inventário e objetivos quando esses sistemas existirem no runtime.
- Ferramentas de câmera e seleção com feedback visual consistente.
- Testes em viewport de celular e desktop com personagem VRM real e catálogo extenso.

## Arquivos desta rodada

- `index.html`: hierarquia e rótulos da interface.
- `src/ui/styles.css`: tema, componentes, HUD e breakpoints.
- `src/game/game-app.ts`: texto contextual atualizado para o cômodo inicialmente vazio.
