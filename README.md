# Projeto de Segurança · Safe Detasseling (PWA)

Protótipo experimental com dados fictícios. **Não é um sistema de segurança validado.**
Não autoriza trabalho e não substitui segregação, rádio e procedimentos EHS.

Aplicativo web instalável (PWA) com dois perfis:

- **Apontador** (ônibus da turma): configura o pivô, informa o bloco da frente da turma.
- **Puller** (cabine): GPS do aparelho, distância até a frente da turma e alertas.

## Estrutura

| Arquivo | O que faz |
| --- | --- |
| `index.html` | Tela inicial: escolha do perfil e instrução de instalação |
| `apontador.html`, `js/apontador.js` | Tela do apontador |
| `puller.html`, `js/puller.js` | Tela da Puller |
| `js/config.js` | **Único arquivo a editar**: Supabase, sessão e valores padrão |
| `js/geo.js` | Cálculos: pivô, blocos, turma, frente projetada, níveis de alerta |
| `js/link.js` | Comunicação entre aparelhos (local ou Supabase) |
| `js/mapfile.js` | Leitura de mapa real (KML, GeoJSON, Shapefile .zip) |
| `js/ui.js` | Mapa SVG e peças comuns das telas |
| `sw.js`, `manifest.webmanifest`, `icons/` | Instalação na tela inicial e uso sem internet |
| `supabase/schema.sql` | Tabela e permissões do banco |
| `tests/` | Testes automáticos dos cálculos |

## Rodar no computador (modo local, sem Supabase)

```bash
python3 -m http.server 8765
```

Abra `http://localhost:8765/apontador.html` e, em outra aba, `http://localhost:8765/puller.html?sim=1`
(`?sim=1` usa posição simulada em vez do GPS). As abas conversam entre si.

## Testes dos cálculos

```bash
node --test tests/geo.test.mjs
```

## Ligar ao Supabase (dois celulares)

1. No painel do Supabase, abra **SQL Editor** e rode `supabase/schema.sql`.
2. Em **Authentication > Users**, crie os usuários de teste (e-mail e senha).
3. Em **Project Settings > API**, copie a *Project URL* e a chave *anon* para `js/config.js`.
   Nunca use a chave `service_role` no app.
4. Publique a pasta (por exemplo, GitHub Pages) e abra o link no Safari de cada iPhone.

## Lógica de segurança (resumo)

Valores ajustados com as respostas do Vinicius (16/12/2026); todos editáveis no Apontador.

- Bloco 1 = primeiro bloco semeado; a numeração segue o sentido da plantadeira.
  O lado do bloco 1 é escolhido no Apontador e fica sempre à esquerda do mapa.
- A frente da turma só avança quando o apontador envia o bloco (projeção automática
  desligada por padrão). Lembrete aos 10 min; aos 15 min a posição vence.
- Distância medida no eixo de avanço da turma, da Puller até a frente.
  Distância conservadora = nominal − erro do GPS − margem − meia largura da Puller
  (3 blocos de fêmea).
- Níveis em escala: mínimo 100, 150 ou 200 m; intervenção = mínimo + 50; preventivo = mínimo + 100.
- Posição da Puller enviada a cada 1 s; vence em 5 s.
- Sem login, conexão, GPS, turma ou configuração → **sem dados = tratado como crítico**.
- Alertas por som (padrão por nível), voz em português e tela cheia; Puller e Apontador
  são avisados quando a Puller entra no pivô.

## Limitações conhecidas

- No iPhone, pelo navegador, GPS e som param com a tela apagada ou o app em segundo plano.
- Mapa real: só o contorno do pivô; a direção das linhas é informada à mão (graus do norte).
- Os relógios dos dois aparelhos são usados para "há quantos segundos"; diferenças de
  poucos segundos afetam a validade.
- Permissões do Supabase: qualquer usuário logado lê e escreve (perfil por usuário fica para depois).
