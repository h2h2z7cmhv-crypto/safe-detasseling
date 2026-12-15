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

- Distância medida no eixo de avanço da turma, da Puller até a **frente projetada**:
  a última frente confirmada mais o avanço máximo suposto da turma desde então
  (padrão 80 m/h). Esquecer de atualizar antecipa o alerta, nunca o atrasa.
- Distância conservadora = nominal − erro do GPS − margem técnica − alcance da máquina.
- Níveis: preventivo 300 m · intervenção 250 m · crítico 200 m (sugestões não validadas).
- Sem login, sem conexão, sem GPS, GPS impreciso, sem turma, configuração trocada ou
  turma vencida → **informação não confiável** (nunca é mostrado como seguro).

## Limitações conhecidas

- No iPhone, pelo navegador, GPS e som param com a tela apagada ou o app em segundo plano.
- Mapa real: só o contorno do pivô; a direção das linhas é informada à mão (graus do norte).
- Os relógios dos dois aparelhos são usados para "há quantos segundos"; diferenças de
  poucos segundos afetam a validade.
- Permissões do Supabase: qualquer usuário logado lê e escreve (perfil por usuário fica para depois).
