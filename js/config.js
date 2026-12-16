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

// Valores padrão. Ajustados com as respostas do Vinicius em 16/12/2026.
export const DEFAULTS = {
  version: 1,
  area: 50,            // ha (pivô simulado)
  az: 0,               // graus, direção das linhas de plantio (0 = norte-sul)
  b1: 0,               // lado do bloco 1 (primeiro semeado): 0 ou 1, ver geo.effAz
  width: 3.27,         // m, largura do bloco (4 linhas de fêmea)
  crewBlocks: 20,      // blocos ocupados pela turma (2 pessoas por bloco)
  machineBlocks: 3,    // blocos de fêmea cobertos pela Puller (Hagie/Oxbo)
  critical: 200,       // m, separação mínima (nova safra; safra passada: 100)
  intervention: 250,   // m
  warning: 300,        // m, alerta preventivo
  margin: 0,           // m, margem técnica extra
  maxAcc: 10,          // m, pior precisão de GPS aceita
  gpsValidity: 5,      // s, idade máxima da posição da Puller (envio a cada 1 s)
  updateMin: 10,       // min, lembrete para o apontador reconfirmar o bloco
  crewValidity: 15,    // min, depois disso a posição da turma vence (= crítico)
  crewRate: 0,         // m/h, projeção automática da turma (0 = desligada; quem atualiza é o apontador)
  ackTimeout: 10,      // s, prazo para a Puller confirmar o recebimento
  cf: '', cooperado: '', turma: '', operador: ''
};

// Centro padrão do pivô simulado (genérico). Use "Usar minha localização" no app.
export const DEFAULT_CENTER = { lat: -18.1700, lon: -47.9500 };
