# token-meter

Mod para o Claude Code: uma faixa pequena acima do chat que mostra o uso dos limites
de 5h e 7d (com cores verde/amarelo/vermelho), quanto falta para cada limite renovar,
quanto da janela de contexto está ocupado e o custo estimado da sessão.

```
⏱ 5h 73% ↻2h15m  7d 31% ↻3d4h  ctx 23% (45.0k)  $1.23
```

## Instalar

```
/plugin install token-meter --marketplace alinabz86/token-meter
```

Os limites só aparecem em assinaturas, depois da primeira resposta da sessão.
Recolha a faixa com `[-]` ou ctrl+x ctrl+a.
