/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Regras de cada esporte: como o placar é contado, quantos pontos vale cada resultado na tabela,
 * critérios de desempate, estatísticas individuais e prêmios (destaques) do campeonato.
 * Tudo aqui é configuração: para ajustar uma regra, mude este arquivo, não as telas.
 */
(function (root) {
  'use strict';

  // Pontos na tabela para placar de gols (futebol e futsal).
  function goalsPoints(result) {
    if (result.draw) return { home: 1, away: 1 };
    return result.winner === 'home' ? { home: 3, away: 0 } : { home: 0, away: 3 };
  }

  // Vôlei de quadra (padrão CBV/FIVB): vitória sem tie-break 3 x 0; vitória no tie-break 2 x 1.
  function volleyCourtPoints(result, settings) {
    const decidingSet = result.setsPlayed === settings.bestOf && !result.wo;
    const win = decidingSet ? 2 : 3;
    const lose = decidingSet ? 1 : 0;
    return result.winner === 'home' ? { home: win, away: lose } : { home: lose, away: win };
  }

  // Vôlei de praia (padrão FIVB): vitória 2, derrota 1, derrota por W.O. 0.
  function beachVolleyPoints(result) {
    const lose = result.wo ? 0 : 1;
    return result.winner === 'home' ? { home: 2, away: lose } : { home: lose, away: 2 };
  }

  // Vitória 3, derrota 0 (beach tennis, futevôlei e carimba).
  function winLossPoints(result) {
    return result.winner === 'home' ? { home: 3, away: 0 } : { home: 0, away: 3 };
  }

  // Basquete (padrão FIBA): vitória 2, derrota 1, derrota por W.O. 0. Não existe empate (prorrogação).
  function basketballPoints(result) {
    const lose = result.wo ? 0 : 1;
    return result.winner === 'home' ? { home: 2, away: lose } : { home: lose, away: 2 };
  }

  /*
   * Estatísticas de cada atleta. Na marcação ao vivo, uma estatística também mexe no placar:
   * countsAsPoint (e pointValue) ou livePoints somam para a própria equipe;
   * liveOpponentPoints soma para o adversário (o erro no vôlei vira ponto do outro lado).
   */
  const FOOTBALL_STATS = [
    { key: 'gols', label: 'Gols', short: 'G', weight: 3, livePoints: 1 },
    { key: 'assistencias', label: 'Assistências', short: 'A', weight: 2 },
    { key: 'defesas', label: 'Defesas difíceis (goleiro)', short: 'DEF', weight: 1.5 },
    { key: 'amarelos', label: 'Cartões amarelos', short: 'CA', weight: -1 },
    { key: 'vermelhos', label: 'Cartões vermelhos', short: 'CV', weight: -3 }
  ];

  const FOOTBALL_AWARDS = [
    { id: 'artilheiro', label: 'Artilheiro', stat: 'gols', icon: '⚽' },
    { id: 'garcom', label: 'Garçom (mais assistências)', stat: 'assistencias', icon: '🎯' },
    { id: 'goleiro', label: 'Melhor goleiro', stat: 'defesas', icon: '🧤' }
  ];

  const VOLLEY_STATS = [
    { key: 'ataques', label: 'Pontos de ataque', short: 'ATQ', weight: 1, countsAsPoint: true },
    { key: 'bloqueios', label: 'Pontos de bloqueio', short: 'BLQ', weight: 1.2, countsAsPoint: true },
    { key: 'aces', label: 'Aces (pontos de saque)', short: 'ACE', weight: 1.2, countsAsPoint: true },
    { key: 'defesas', label: 'Defesas', short: 'DEF', weight: 0.5 },
    { key: 'erros', label: 'Erros', short: 'ERR', weight: -0.5, liveOpponentPoints: 1 }
  ];

  const VOLLEY_AWARDS = [
    { id: 'pontuador', label: 'Maior pontuador', stat: 'pontos', icon: '🏐' },
    { id: 'atacante', label: 'Melhor atacante', stat: 'ataques', icon: '💥' },
    { id: 'bloqueador', label: 'Melhor bloqueador', stat: 'bloqueios', icon: '🧱' },
    { id: 'sacador', label: 'Melhor sacador', stat: 'aces', icon: '🚀' },
    { id: 'defensor', label: 'Melhor defensor', stat: 'defesas', icon: '🛡️' }
  ];

  const SPORTS = {
    futebol: {
      id: 'futebol', name: 'Futebol', emoji: '⚽', kind: 'coletivo',
      scoring: 'goals', scoreUnit: 'gols', teamLabel: 'Time',
      roster: { min: 7, max: 25 },
      positions: ['Goleiro', 'Zagueiro', 'Lateral', 'Volante', 'Meia', 'Atacante'],
      pointsFor: goalsPoints,
      tiebreakers: ['pontos', 'vitorias', 'saldo', 'pro', 'confronto'],
      playerStats: FOOTBALL_STATS,
      awards: FOOTBALL_AWARDS,
      woScore: { home: 3, away: 0 },
      formations: [{ id: 'campo', label: 'Campo (11 x 11)', size: 11 }, { id: 'society', label: 'Society (7 x 7)', size: 7 }, { id: 'fut5', label: 'Fut 5 / rachão (5 x 5)', size: 5 }],
      mvpLabel: 'Craque da partida', mvpAward: 'Craque do campeonato',
      rulesNote: 'Vitória 3 pontos, empate 1, derrota 0. Desempate: vitórias, saldo de gols, gols pró e confronto direto. No mata-mata, empate vai para os pênaltis.'
    },
    futsal: {
      id: 'futsal', name: 'Futsal (futebol de salão)', emoji: '🥅', kind: 'coletivo',
      scoring: 'goals', scoreUnit: 'gols', teamLabel: 'Time',
      roster: { min: 5, max: 15 },
      positions: ['Goleiro', 'Fixo', 'Ala', 'Pivô'],
      pointsFor: goalsPoints,
      tiebreakers: ['pontos', 'vitorias', 'saldo', 'pro', 'confronto'],
      playerStats: FOOTBALL_STATS,
      awards: FOOTBALL_AWARDS,
      woScore: { home: 3, away: 0 },
      formations: [{ id: '5x5', label: 'Quinteto (5 x 5)', size: 5 }],
      mvpLabel: 'Craque da partida', mvpAward: 'Craque do campeonato',
      rulesNote: 'Vitória 3 pontos, empate 1, derrota 0. Desempate: vitórias, saldo de gols, gols pró e confronto direto. No mata-mata, empate vai para os pênaltis.'
    },
    volei_quadra: {
      id: 'volei_quadra', name: 'Vôlei de quadra', emoji: '🏐', kind: 'coletivo',
      scoring: 'sets', scoreUnit: 'sets', teamLabel: 'Equipe',
      roster: { min: 6, max: 14 },
      positions: ['Levantador', 'Oposto', 'Ponteiro', 'Central', 'Líbero'],
      sets: { bestOf: 3, pointsPerSet: 25, tieBreakPoints: 15, minLead: 2, unit: 'pontos' },
      pointsFor: volleyCourtPoints,
      tiebreakers: ['pontos', 'vitorias', 'setAverage', 'pointAverage', 'confronto'],
      playerStats: VOLLEY_STATS,
      awards: VOLLEY_AWARDS,
      formations: [{ id: 'sexteto', label: 'Sexteto (6 x 6)', size: 6 }, { id: 'quarteto', label: 'Quarteto (4 x 4)', size: 4 }, { id: 'trio', label: 'Trio (3 x 3)', size: 3 }],
      setPresets: [
        { id: 'md3', label: 'Melhor de 3 sets de 25, tie-break de 15', bestOf: 3, pointsPerSet: 25, tieBreakPoints: 15 },
        { id: 'md5', label: 'Melhor de 5 sets de 25, tie-break de 15', bestOf: 5, pointsPerSet: 25, tieBreakPoints: 15 },
        { id: 'md3_21', label: 'Melhor de 3 sets de 21, tie-break de 15', bestOf: 3, pointsPerSet: 21, tieBreakPoints: 15 },
        { id: 'u25', label: 'Set único de 25', bestOf: 1, pointsPerSet: 25, tieBreakPoints: 15 },
        { id: 'u21', label: 'Set único de 21', bestOf: 1, pointsPerSet: 21, tieBreakPoints: 15 }
      ],
      mvpLabel: 'MVP da partida', mvpAward: 'MVP do campeonato',
      rulesNote: 'Vitória sem tie-break 3 pontos; vitória no tie-break 2 e derrota no tie-break 1. Desempate: vitórias, average de sets e average de pontos.'
    },
    volei_areia: {
      id: 'volei_areia', name: 'Vôlei de areia', emoji: '🏖️', kind: 'dupla',
      scoring: 'sets', scoreUnit: 'sets', teamLabel: 'Dupla',
      roster: { min: 2, max: 2 },
      positions: ['Bloqueador', 'Defensor'],
      sets: { bestOf: 3, pointsPerSet: 21, tieBreakPoints: 15, minLead: 2, unit: 'pontos' },
      pointsFor: beachVolleyPoints,
      tiebreakers: ['pontos', 'vitorias', 'pointAverage', 'setAverage', 'confronto'],
      playerStats: VOLLEY_STATS.filter((s) => s.key !== 'erros'),
      awards: VOLLEY_AWARDS.filter((a) => a.id !== 'atacante'),
      formations: [{ id: 'dupla', label: 'Dupla', size: 2 }, { id: 'trio', label: 'Trio', size: 3 }, { id: 'quarteto', label: 'Quarteto', size: 4 }],
      setPresets: [
        { id: 'md3', label: 'Melhor de 3 sets de 21, tie-break de 15', bestOf: 3, pointsPerSet: 21, tieBreakPoints: 15 },
        { id: 'u21', label: 'Set único de 21', bestOf: 1, pointsPerSet: 21, tieBreakPoints: 15 },
        { id: 'u18', label: 'Set único de 18', bestOf: 1, pointsPerSet: 18, tieBreakPoints: 15 },
        { id: 'md3_15', label: 'Melhor de 3 sets de 15', bestOf: 3, pointsPerSet: 15, tieBreakPoints: 15 }
      ],
      mvpLabel: 'MVP da partida', mvpAward: 'MVP do evento',
      rulesNote: 'Vitória 2 pontos, derrota 1, derrota por W.O. 0. Sets de 21 e tie-break de 15. Desempate: average de pontos e de sets.'
    },
    futevolei: {
      id: 'futevolei', name: 'Futevôlei', emoji: '🦶', kind: 'dupla',
      scoring: 'sets', scoreUnit: 'sets', teamLabel: 'Dupla',
      roster: { min: 2, max: 2 },
      positions: ['Atacante', 'Defensor'],
      sets: { bestOf: 1, pointsPerSet: 18, tieBreakPoints: 15, minLead: 2, unit: 'pontos' },
      pointsFor: winLossPoints,
      tiebreakers: ['pontos', 'vitorias', 'pointAverage', 'setAverage', 'confronto'],
      playerStats: [
        { key: 'ataques', label: 'Pontos de ataque', short: 'ATQ', weight: 1, countsAsPoint: true },
        { key: 'aces', label: 'Aces (pontos de saque)', short: 'ACE', weight: 1.2, countsAsPoint: true },
        { key: 'defesas', label: 'Defesas', short: 'DEF', weight: 0.5 }
      ],
      awards: [
        { id: 'pontuador', label: 'Maior pontuador', stat: 'pontos', icon: '🦶' },
        { id: 'sacador', label: 'Melhor sacador', stat: 'aces', icon: '🚀' },
        { id: 'defensor', label: 'Melhor defensor', stat: 'defesas', icon: '🛡️' }
      ],
      formations: [{ id: 'dupla', label: 'Dupla', size: 2 }, { id: 'trio', label: 'Trio', size: 3 }],
      setPresets: [
        { id: 'u18', label: 'Set único de 18', bestOf: 1, pointsPerSet: 18, tieBreakPoints: 15 },
        { id: 'u21', label: 'Set único de 21', bestOf: 1, pointsPerSet: 21, tieBreakPoints: 15 },
        { id: 'md3_18', label: 'Melhor de 3 sets de 18, tie-break de 15', bestOf: 3, pointsPerSet: 18, tieBreakPoints: 15 },
        { id: 'md3_12', label: 'Melhor de 3 sets de 12', bestOf: 3, pointsPerSet: 12, tieBreakPoints: 12 }
      ],
      mvpLabel: 'Destaque da partida', mvpAward: 'Destaque do evento',
      rulesNote: 'Padrão: set único de 18 pontos com 2 de vantagem (ajustável). Vitória 3 pontos, derrota 0. Desempate: average de pontos.'
    },
    beach_tennis: {
      id: 'beach_tennis', name: 'Beach tennis', emoji: '🎾', kind: 'dupla',
      scoring: 'sets', scoreUnit: 'sets', teamLabel: 'Dupla',
      roster: { min: 2, max: 2 },
      positions: ['Direita', 'Esquerda'],
      sets: { bestOf: 1, pointsPerSet: 6, tieBreakPoints: 7, minLead: 2, unit: 'games' },
      pointsFor: winLossPoints,
      tiebreakers: ['pontos', 'vitorias', 'pointAverage', 'setAverage', 'confronto'],
      playerStats: [
        { key: 'winners', label: 'Bolas vencedoras', short: 'WIN', weight: 1 },
        { key: 'aces', label: 'Aces', short: 'ACE', weight: 1.2 },
        { key: 'erros', label: 'Erros não forçados', short: 'ERR', weight: -0.5 }
      ],
      awards: [
        { id: 'winners', label: 'Mais bolas vencedoras', stat: 'winners', icon: '🎾' },
        { id: 'sacador', label: 'Melhor sacador', stat: 'aces', icon: '🚀' }
      ],
      formations: [{ id: 'dupla', label: 'Dupla', size: 2 }, { id: 'simples', label: 'Simples (1 atleta)', size: 1 }],
      setPresets: [
        { id: 'set6', label: 'Set único de 6 games, tie-break em 6 x 6', bestOf: 1, pointsPerSet: 6, tieBreakPoints: 7 },
        { id: 'pro8', label: 'Set único de 8 games (pro set)', bestOf: 1, pointsPerSet: 8, tieBreakPoints: 7 },
        { id: 'md3stb', label: 'Melhor de 3 sets de 6, 3º set no super tie-break de 10', bestOf: 3, pointsPerSet: 6, tieBreakPoints: 7, superTieBreak: true }
      ],
      mvpLabel: 'Destaque da partida', mvpAward: 'Destaque do evento',
      rulesNote: 'Padrão: set único de 6 games, com tie-break em 6 x 6 (placar 7 x 6). Vitória 3 pontos, derrota 0. Desempate: saldo e average de games.'
    },
    basquete: {
      id: 'basquete', name: 'Basquete', emoji: '🏀', kind: 'coletivo',
      scoring: 'goals', scoreUnit: 'pontos', teamLabel: 'Equipe', noDraw: true,
      roster: { min: 5, max: 15 },
      positions: ['Armador', 'Ala-armador', 'Ala', 'Ala-pivô', 'Pivô'],
      pointsFor: basketballPoints,
      tiebreakers: ['pontos', 'vitorias', 'confronto', 'saldo', 'pro'],
      playerStats: [
        { key: 'lances', label: 'Lances livres convertidos (1 ponto)', short: 'LL', weight: 1, countsAsPoint: true, pointValue: 1 },
        { key: 'cestas2', label: 'Cestas de 2 pontos', short: '2PT', weight: 2, countsAsPoint: true, pointValue: 2 },
        { key: 'cestas3', label: 'Cestas de 3 pontos', short: '3PT', weight: 3, countsAsPoint: true, pointValue: 3 },
        { key: 'rebotes', label: 'Rebotes', short: 'REB', weight: 1.2 },
        { key: 'assistencias', label: 'Assistências', short: 'AST', weight: 1.5 },
        { key: 'roubos', label: 'Roubos de bola', short: 'ROB', weight: 1.5 },
        { key: 'tocos', label: 'Tocos', short: 'TOC', weight: 1.5 },
        { key: 'faltas', label: 'Faltas', short: 'FLT', weight: -0.5 }
      ],
      awards: [
        { id: 'cestinha', label: 'Cestinha', stat: 'pontos', icon: '🏀' },
        { id: 'tres', label: 'Rei dos 3 pontos', stat: 'cestas3', icon: '🎯' },
        { id: 'reboteiro', label: 'Melhor reboteiro', stat: 'rebotes', icon: '🙌' },
        { id: 'garcom', label: 'Garçom (mais assistências)', stat: 'assistencias', icon: '🤝' },
        { id: 'toco', label: 'Rei dos tocos', stat: 'tocos', icon: '🧱' }
      ],
      formations: [
        { id: '5x5', label: 'Quinteto (5x5)', size: 5 },
        { id: '3x3', label: 'Trio (3x3)', size: 3 }
      ],
      mvpLabel: 'MVP da partida', mvpAward: 'MVP do campeonato',
      woScore: { home: 20, away: 0 },
      rulesNote: 'Vitória 2 pontos, derrota 1, derrota por W.O. 0 (placar 20 x 0). Não há empate: empatou, tem prorrogação. Desempate: vitórias, confronto direto e saldo de cestas. No 3x3, o jogo costuma ir até 21 pontos ou 10 minutos.'
    },
    tenis: {
      id: 'tenis', name: 'Tênis', emoji: '🎾', kind: 'dupla',
      scoring: 'sets', scoreUnit: 'sets', teamLabel: 'Atleta',
      roster: { min: 1, max: 2 },
      positions: ['Simples', 'Dupla'],
      sets: { bestOf: 3, pointsPerSet: 6, tieBreakPoints: 7, minLead: 2, unit: 'games' },
      pointsFor: winLossPoints,
      tiebreakers: ['pontos', 'vitorias', 'setAverage', 'pointAverage', 'confronto'],
      playerStats: [
        { key: 'aces', label: 'Aces', short: 'ACE', weight: 1.2 },
        { key: 'winners', label: 'Bolas vencedoras', short: 'WIN', weight: 1 },
        { key: 'duplas', label: 'Duplas faltas', short: 'DF', weight: -0.5 },
        { key: 'erros', label: 'Erros não forçados', short: 'ERR', weight: -0.5 }
      ],
      awards: [
        { id: 'sacador', label: 'Melhor sacador', stat: 'aces', icon: '🚀' },
        { id: 'winners', label: 'Mais bolas vencedoras', stat: 'winners', icon: '🎾' }
      ],
      formations: [
        { id: 'simples', label: 'Simples (1 atleta)', size: 1 },
        { id: 'dupla', label: 'Dupla', size: 2 }
      ],
      setPresets: [
        { id: 'md3', label: 'Melhor de 3 sets de 6 games, tie-break em 6 x 6', bestOf: 3, pointsPerSet: 6, tieBreakPoints: 7 },
        { id: 'md3stb', label: 'Melhor de 3 sets, 3º set no super tie-break de 10', bestOf: 3, pointsPerSet: 6, tieBreakPoints: 7, superTieBreak: true },
        { id: 'pro8', label: 'Set único de 8 games (pro set)', bestOf: 1, pointsPerSet: 8, tieBreakPoints: 7 },
        { id: 'set6', label: 'Set único de 6 games', bestOf: 1, pointsPerSet: 6, tieBreakPoints: 7 }
      ],
      mvpLabel: 'Destaque da partida', mvpAward: 'Destaque do evento',
      rulesNote: 'Padrão: melhor de 3 sets de 6 games, com tie-break em 6 x 6. O 3º set pode ser um super tie-break de 10 pontos. Vitória 3 pontos, derrota 0. Desempate: saldo de sets e de games.'
    },
    carimba: {
      id: 'carimba', name: 'Carimba (queimada)', emoji: '🔴', kind: 'coletivo',
      scoring: 'sets', scoreUnit: 'partidas', teamLabel: 'Equipe',
      roster: { min: 6, max: 15 },
      positions: ['Campo', 'Cemitério'],
      sets: { bestOf: 3, pointsPerSet: 0, tieBreakPoints: 0, minLead: 1, unit: 'atletas restantes' },
      pointsFor: winLossPoints,
      tiebreakers: ['pontos', 'vitorias', 'setAverage', 'pointAverage', 'confronto'],
      playerStats: [
        { key: 'queimadas', label: 'Queimadas (eliminações)', short: 'QMD', weight: 1 },
        { key: 'pegadas', label: 'Bolas agarradas', short: 'PEG', weight: 1.2 },
        { key: 'resgates', label: 'Resgates (voltou do cemitério)', short: 'RES', weight: 0.8 }
      ],
      awards: [
        { id: 'queimador', label: 'Maior queimador', stat: 'queimadas', icon: '🔥' },
        { id: 'pegador', label: 'Mais bolas agarradas', stat: 'pegadas', icon: '🧤' }
      ],
      formations: [{ id: 'equipe', label: 'Equipe', size: 8 }],
      setPresets: [
        { id: 'md3', label: 'Melhor de 3 partidas', bestOf: 3, pointsPerSet: 0, tieBreakPoints: 0 },
        { id: 'u1', label: 'Partida única', bestOf: 1, pointsPerSet: 0, tieBreakPoints: 0 },
        { id: 'md5', label: 'Melhor de 5 partidas', bestOf: 5, pointsPerSet: 0, tieBreakPoints: 0 }
      ],
      mvpLabel: 'Craque da partida', mvpAward: 'Craque do campeonato',
      rulesNote: 'Cada partida (set) termina quando um lado fica sem atletas; anote quantos atletas sobraram de cada lado. Melhor de 3. Vitória 3 pontos, derrota 0.'
    }
  };

  const FORMATS = {
    liga: { id: 'liga', name: 'Pontos corridos', description: 'Todos jogam contra todos. Campeão é quem soma mais pontos.' },
    grupos: { id: 'grupos', name: 'Grupos + mata-mata', description: 'Sorteio dos grupos, os melhores de cada grupo seguem para a chave eliminatória.' },
    mata: { id: 'mata', name: 'Mata-mata', description: 'Chave eliminatória direta. Quem perde sai. Byes automáticos quando o número não fecha.' }
  };

  // Categorias: naipe + faixa de idade, iguais para todos os esportes.
  const GENDERS = ['Masculino', 'Feminino', 'Misto'];
  const AGE_GROUPS = ['Sub-10', 'Sub-13', 'Sub-15', 'Sub-17', 'Sub-19', 'Sub-21', 'Adulto', 'Master 40+', 'Master 45+', 'Master 50+', 'Master 55+'];
  const LEGACY_AGE = { 'Sub-11': 'Sub-10', 'Sub-20': 'Sub-21', 'Master 35+': 'Master 40+' };
  const CATEGORIES = GENDERS.concat(AGE_GROUPS);

  function categoryLabel(gender, ageGroup) {
    return [gender, ageGroup].filter(Boolean).join(' · ') || 'Livre';
  }

  // Lê naipe e idade de um torneio (também dos torneios antigos, que tinham só o texto da categoria).
  function categoryOf(t) {
    const out = { gender: (t && t.gender) || '', ageGroup: (t && t.ageGroup) || '' };
    if (out.gender || out.ageGroup) return out;
    String((t && t.category) || '').split(/\s*·\s*/).forEach((part) => {
      if (GENDERS.indexOf(part) >= 0) out.gender = part;
      else if (AGE_GROUPS.indexOf(part) >= 0) out.ageGroup = part;
      else if (LEGACY_AGE[part]) out.ageGroup = LEGACY_AGE[part];
    });
    return out;
  }

  // Idade que o atleta completa no ano de referência (é a regra comum das federações).
  function ageInYear(birthDate, year) {
    const m = String(birthDate || '').match(/^(\d{4})-\d{2}-\d{2}$/);
    return m ? Number(year) - Number(m[1]) : null;
  }

  // Sub-15: até 14 anos no ano. Master 40+: 40 anos ou mais no ano. Adulto: sem limite.
  // Devolve null quando não dá para conferir (sem data de nascimento ou sem faixa de idade).
  function fitsAgeGroup(birthDate, ageGroup, year) {
    const age = ageInYear(birthDate, year);
    if (age === null || !ageGroup) return null;
    const sub = ageGroup.match(/^Sub-(\d+)$/);
    if (sub) return age < Number(sub[1]);
    const master = ageGroup.match(/^Master (\d+)\+$/);
    if (master) return age >= Number(master[1]);
    return true;
  }

  // Prêmios que todo esporte tem, além dos prêmios por estatística.
  const COMMON_AWARDS = [
    { id: 'mvp', label: 'Craque/MVP do campeonato (mais vezes eleito na partida)', icon: '⭐' }
  ];

  const TEAM_WORDS = { 1: 'Atleta', 2: 'Dupla', 3: 'Trio', 4: 'Quarteto', 5: 'Equipe', 6: 'Sexteto' };

  function getSport(id) {
    return SPORTS[id] || SPORTS.futebol;
  }

  // Formação escolhida no torneio (dupla, trio, quarteto, sexteto...). Sem escolha, vale a primeira do esporte.
  function formationOf(t) {
    const sport = getSport(t && t.sport);
    const list = sport.formations || [];
    return list.find((f) => f.id === (t && t.formation)) || list[0] || null;
  }

  /*
   * O esporte "visto pelo torneio": mesmas regras, mas com o tipo (individual/dupla ou equipe),
   * o nome do participante e o tamanho do elenco ajustados à formação escolhida.
   */
  function forTournament(t) {
    const sport = getSport(t && t.sport);
    const f = formationOf(t);
    if (!f) return sport;
    const size = f.size;
    const kind = size <= 2 ? 'dupla' : 'coletivo';
    let teamLabel = sport.teamLabel;
    if (size <= 4) teamLabel = TEAM_WORDS[size];
    else if (size === 6 && sport.id === 'volei_quadra') teamLabel = 'Equipe';
    const roster = size <= 4 ? { min: size, max: size + (size >= 3 ? 2 : 0) } : sport.roster;
    return Object.assign({}, sport, { kind, teamLabel, roster, formation: f, teamSize: size });
  }

  // Artigos que concordam com o nome do participante: "do time", "pelo quarteto", "da equipe", "pela dupla".
  const MASCULINOS = ['time', 'trio', 'quarteto', 'sexteto', 'atleta'];
  function teamArticles(label) {
    const m = MASCULINOS.indexOf(String(label || '').toLowerCase()) >= 0;
    return m ? { o: 'o', do: 'do', pelo: 'pelo', dele: 'dele' } : { o: 'a', do: 'da', pelo: 'pela', dele: 'dela' };
  }

  // Minúsculas para usar no meio da frase, sem estragar siglas: "MVP da partida" continua "MVP da partida".
  function softLower(text) {
    return String(text || '').replace(/\S+/g, (w) => (/^[A-ZÀ-Ý]{2,}$/.test(w) ? w : w.toLowerCase()));
  }

  function mvpLabel(sport) {
    return sport.mvpLabel || 'Craque da partida';
  }

  // Estatísticas mostradas para o atleta. No vôlei e no futevôlei, "pontos" é a soma de ataque, bloqueio e ace;
  // no basquete, soma lances livres (1), cestas de 2 e de 3.
  function displayStats(sport) {
    const list = sport.playerStats.slice();
    if (list.some((s) => s.countsAsPoint)) list.unshift({ key: 'pontos', label: 'Pontos', short: 'PTS', derived: true });
    return list;
  }

  const api = { SPORTS, FORMATS, CATEGORIES, GENDERS, AGE_GROUPS, categoryLabel, categoryOf, ageInYear, fitsAgeGroup, COMMON_AWARDS, getSport, formationOf, forTournament, mvpLabel, displayStats, teamArticles, softLower };
  root.SportsRules = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
