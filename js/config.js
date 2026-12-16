// =================== CONFIGURAÇÃO (edite somente aqui) ===================
// Supabase: deixe url e anonKey vazios para o modo LOCAL (duas abas do mesmo
// navegador, sem internet). Para ligar dois celulares, cole aqui a "Project URL"
// e a chave pública "anon" do painel do Supabase (Project Settings > API).
// NUNCA coloque aqui a chave "service_role": ela é secreta.
// Com ?local=1 no endereço, o app ignora o Supabase (teste de mesa em duas abas).
const LOCAL = typeof location !== 'undefined' && new URLSearchParams(location.search).has('local');
export const SUPABASE = LOCAL ? { url: '', anonKey: '' } : { url: 'https://fvonyxborzapzunupuxd.supabase.co', anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ2b255eGJvcnphcHp1bnVwdXhkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczNzU5NjIsImV4cCI6MjExMjk1MTk2Mn0.3FqVNAA1tHl2TF7wVrjSi73z2zlKjyKjEBAjdfOEw_o' };

// Os dois aparelhos precisam usar a mesma sessão.
export const SESSION_ID = 'teste-01';

// Valores padrão. São SUGESTÕES ainda não confirmadas pelo Vinicius
// (ver documento "Plano até o MVP e perguntas ao Vinicius").
export const DEFAULTS = {
  version: 1,
  area: 50,            // ha (pivô simulado)
  width: 3.27,         // m, largura do bloco
  crewBlocks: 20,      // blocos ocupados pela turma
  warning: 300,        // m, alerta preventivo
  intervention: 250,   // m, intervenção
  critical: 200,       // m, separação mínima
  margin: 0,           // m, margem técnica extra
  reach: 5,            // m, alcance da máquina além da antena GPS (dimensões)
  maxAcc: 10,          // m, pior precisão de GPS aceita
  gpsValidity: 10,     // s, idade máxima da posição da Puller
  crewValidity: 15,    // min, idade máxima da posição da turma
  crewRate: 80,        // m/h, avanço lateral máximo suposto da turma (frente projetada)
  ackTimeout: 10,      // s, prazo para a Puller confirmar o recebimento
  az: 0,               // graus, direção das linhas de plantio (0 = norte-sul)
  cf: '', cooperado: '', turma: '', operador: ''
};

// Centro padrão do pivô simulado (genérico). Use "Usar minha localização" no app.
export const DEFAULT_CENTER = { lat: -18.1700, lon: -47.9500 };
