/**
 * ============================================================================
 * EL REPARTIDOR EXPRÉS — Juego 3D de Parkour Urbano en Azoteas (Three.js + PWA)
 * ============================================================================
 * Arquitectura modular en JavaScript vanilla:
 *  1. Configuración PWA (Service Worker, botón Instalar, estado offline)
 *  2. Sintetizador de audio procedural (Web Audio API)
 *  3. Generador de texturas procedurales (Canvas 2D) y entorno PBR
 *  4. Modelo 3D articulado del repartidor (THREE.Group compuesto)
 *  5. Pool de edificios/azoteas, obstáculos, relojes y zonas de entrega
 *  6. Pool de partículas y retroalimentación visual
 *  7. Motor de físicas, carriles, entradas (Teclado + Gestos Touch) y bucle 60fps
 */

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { RoomEnvironment } from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/environments/RoomEnvironment.js';

const obtenerPeerCtor = () => globalThis.Peer || (typeof window !== 'undefined' ? window.Peer : null);

// ============================================================================
// 1. CONSTANTES DEL JUEGO Y REFERENCIAS DEL DOM
// ============================================================================

const STORAGE_HIGHSCORE_KEY = 'repartidor_expres_highscore';
const STORAGE_MUTE_KEY = 'repartidor_expres_muted';
const STORAGE_PLAYER_KEY = 'repartidor_expres_player';
const STORAGE_AVATAR_KEY = 'repartidor_expres_avatar';
const STORAGE_RANKING_KEY = 'repartidor_expres_ranking';
const STORAGE_WORLD_KEY = 'repartidor_expres_world';
const STORAGE_DIFFICULTY_KEY = 'repartidor_expres_difficulty';

const ORDEN_MUNDOS = ['ciudad', 'desierto', 'trenes', 'autopista', 'aeropuerto', 'puerto', 'nieve', 'neon'];
const DELIVERIES_PER_LEVEL = 3;
const MAX_TEAMS = 2;
const MAX_PLAYERS_PER_TEAM = 8;
const PEER_ROOM_PREFIX = 'repartidor-expres-sala-';
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PEER_ICE_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

const DIFICULTADES = {
  facil: {
    id: 'facil',
    nombre: 'Fácil',
    etiqueta: 'FÁCIL',
    baseSpeed: 13.8,
    maxSpeed: 24.5,
    speedInc: 0.45,
    obstacleChance: 0.44,
    doubleObstacleChance: 0.22,
    stepSpacingBase: 10.6,
  },
  normal: {
    id: 'normal',
    nombre: 'Normal',
    etiqueta: 'NORMAL',
    baseSpeed: 16.5,
    maxSpeed: 29.0,
    speedInc: 0.65,
    obstacleChance: 0.62,
    doubleObstacleChance: 0.42,
    stepSpacingBase: 9.0,
  },
  experto: {
    id: 'experto',
    nombre: 'Experto',
    etiqueta: 'EXPERTO',
    baseSpeed: 20.5,
    maxSpeed: 33.5,
    speedInc: 0.85,
    obstacleChance: 0.78,
    doubleObstacleChance: 0.64,
    stepSpacingBase: 7.4,
  },
};

const MUNDOS = {
  ciudad: {
    id: 'ciudad',
    nombre: 'AZOTEAS',
    titulo: 'Azoteas Urbanas',
    sky: ['#0f2347', '#1e4b85', '#4ea3d8', '#f6a87b', '#fbbf85'],
    fog: 0xf29f79,
    hemiSky: 0x93c5fd,
    hemiGround: 0x3b2f4a,
    sunColor: 0xfff1d6,
    sunIntensity: 1.85,
    parapet: 0x64748b,
    coping: 0x94a3b8,
    warn: 0xfacc15,
    streetColor: 0x1e293b,
    streetY: -36,
    platformHeight: 42,
  },
  desierto: {
    id: 'desierto',
    nombre: 'DESIERTO',
    titulo: 'Cañón del Desierto',
    sky: ['#1e3a8a', '#2563eb', '#f59e0b', '#fb923c', '#fde68a'],
    fog: 0xf5b971,
    hemiSky: 0xfef3c7,
    hemiGround: 0x92400e,
    sunColor: 0xfffbeb,
    sunIntensity: 2.05,
    parapet: 0x9a3412,
    coping: 0xd97706,
    warn: 0xfef08a,
    streetColor: 0xd9a066,
    streetY: -12.5,
    platformHeight: 13.5,
  },
  trenes: {
    id: 'trenes',
    nombre: 'TRENES',
    titulo: 'Expreso Ferroviario',
    sky: ['#0f172a', '#1e293b', '#334155', '#64748b', '#94a3b8'],
    fog: 0x7b96b4,
    hemiSky: 0xbae6fd,
    hemiGround: 0x1e293b,
    sunColor: 0xe0f2fe,
    sunIntensity: 1.8,
    parapet: 0x334155,
    coping: 0xeab308,
    warn: 0xfacc15,
    streetColor: 0x3f3f46,
    streetY: -7.2,
    platformHeight: 3.6,
  },
  autopista: {
    id: 'autopista',
    nombre: 'BUSES/AUTOS',
    titulo: 'Autopista Exprés',
    sky: ['#0369a1', '#0284c7', '#38bdf8', '#fdba74', '#fed7aa'],
    fog: 0xe7ad82,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x475569,
    sunColor: 0xfff7ed,
    sunIntensity: 1.9,
    parapet: 0x475569,
    coping: 0xfacc15,
    warn: 0xf97316,
    streetColor: 0x1f2937,
    streetY: -10.5,
    platformHeight: 2.4,
  },
  aeropuerto: {
    id: 'aeropuerto',
    nombre: 'AEROPUERTO',
    titulo: 'Terminal Aérea',
    sky: ['#0c4a6e', '#0369a1', '#38bdf8', '#bae6fd', '#f0f9ff'],
    fog: 0xa8d8ff,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x334155,
    sunColor: 0xffffff,
    sunIntensity: 1.95,
    parapet: 0x475569,
    coping: 0x38bdf8,
    warn: 0xfacc15,
    streetColor: 0x1e293b,
    streetY: -7.6,
    platformHeight: 3.0,
  },
  puerto: {
    id: 'puerto',
    nombre: 'PUERTO',
    titulo: 'Puerto Marítimo',
    sky: ['#0c4a6e', '#0284c7', '#38bdf8', '#99f6e4', '#fef08a'],
    fog: 0x7dd3fc,
    hemiSky: 0xe0f2fe,
    hemiGround: 0x0f766e,
    sunColor: 0xfffbeb,
    sunIntensity: 1.95,
    parapet: 0x0e7490,
    coping: 0xfacc15,
    warn: 0xf97316,
    streetColor: 0x0c4a6e,
    streetY: -6.8,
    platformHeight: 4.5,
  },
  nieve: {
    id: 'nieve',
    nombre: 'GLACIAR',
    titulo: 'Cumbre Nevada',
    sky: ['#1e1b4b', '#3b82f6', '#93c5fd', '#e0f2fe', '#fce7f3'],
    fog: 0xdbeafe,
    hemiSky: 0xf8fafc,
    hemiGround: 0x60a5fa,
    sunColor: 0xfff1f2,
    sunIntensity: 1.9,
    parapet: 0x60a5fa,
    coping: 0xf8fafc,
    warn: 0x38bdf8,
    streetColor: 0xe0f2fe,
    streetY: -10.5,
    platformHeight: 11.5,
  },
  neon: {
    id: 'neon',
    nombre: 'CYBER NEÓN',
    titulo: 'Metrópoli Cyber',
    sky: ['#090418', '#1e1b4b', '#4c1d95', '#be185d', '#22d3ee'],
    fog: 0x2e1065,
    hemiSky: 0x22d3ee,
    hemiGround: 0x831843,
    sunColor: 0xf0abfc,
    sunIntensity: 1.65,
    parapet: 0x1e1b4b,
    coping: 0x22d3ee,
    warn: 0xe879f9,
    streetColor: 0x090d16,
    streetY: -24.0,
    platformHeight: 26.0,
  },
};

const AVATARES = {
  rayo: {
    id: 'rayo',
    nombre: 'Rayo',
    c1: '#0284c7',
    c2: '#facc15',
    piel: 0xf1c27d,
    pelo: 0x292524,
    chaqueta: 0x0284c7,
    pantalon: 0x1e293b,
    mochila: 0xfacc15,
    tapa: 0xeab308,
    gorra: 0xf97316,
    franja: 0x38bdf8,
    tenis: 0xf97316,
  },
  neon: {
    id: 'neon',
    nombre: 'Neón',
    c1: '#6d28d9',
    c2: '#22d3ee',
    piel: 0xfad4c0,
    pelo: 0xa855f7,
    chaqueta: 0x6d28d9,
    pantalon: 0x0f172a,
    mochila: 0x22d3ee,
    tapa: 0x06b6d4,
    gorra: 0xe879f9,
    franja: 0x22d3ee,
    tenis: 0xe879f9,
  },
  eco: {
    id: 'eco',
    nombre: 'Eco',
    c1: '#059669',
    c2: '#a3e635',
    piel: 0xd69662,
    pelo: 0x1c1917,
    chaqueta: 0x059669,
    pantalon: 0x334155,
    mochila: 0xa3e635,
    tapa: 0x65a30d,
    gorra: 0xfacc15,
    franja: 0x6ee7b7,
    tenis: 0x84cc16,
  },
  fuego: {
    id: 'fuego',
    nombre: 'Turbo',
    c1: '#dc2626',
    c2: '#fbbf24',
    piel: 0xe0a97d,
    pelo: 0x18181b,
    chaqueta: 0xdc2626,
    pantalon: 0x18181b,
    mochila: 0xfbbf24,
    tapa: 0xd97706,
    gorra: 0x1e293b,
    franja: 0xfb923c,
    tenis: 0xef4444,
  },
};

const LANES = [-2.5, 0, 2.5];
const ROOFTOP_WIDTH = 9.4;
const INITIAL_TIME = 30.0;
const BASE_SPEED = 16.5;
const MAX_SPEED = 29.0;
const SPEED_INCREMENT_PER_DELIVERY = 0.65;
const JUMP_VELOCITY = 14.6;
const GRAVITY = 38.0;
const SLIDE_DURATION = 0.62;
const COYOTE_TIME = 0.1;
const INPUT_BUFFER_TIME = 0.13;
const SHIELD_DURATION = 7.0;
const MAGNET_DURATION = 8.5;
const MAGNET_RADIUS = 22.0;

const CLIMAS = {
  despejado: {
    id: 'despejado',
    nombre: 'DESPEJADO',
    fogNear: 44,
    fogFar: 132,
    fogTint: 0xffffff,
    fogBlend: 0,
    sunMult: 1.0,
    hemiMult: 1.0,
    rainOpacity: 0,
    mistAlpha: 0,
  },
  lluvia: {
    id: 'lluvia',
    nombre: 'LLUVIA SUAVE',
    fogNear: 22,
    fogFar: 78,
    fogTint: 0x64748b,
    fogBlend: 0.42,
    sunMult: 0.68,
    hemiMult: 0.82,
    rainOpacity: 0.56,
    mistAlpha: 0.16,
  },
  niebla: {
    id: 'niebla',
    nombre: 'NIEBLA DENSA',
    fogNear: 12,
    fogFar: 52,
    fogTint: 0xcbd5e1,
    fogBlend: 0.64,
    sunMult: 0.72,
    hemiMult: 0.94,
    rainOpacity: 0.12,
    mistAlpha: 0.25,
  },
  tormenta: {
    id: 'tormenta',
    nombre: 'TORMENTA',
    fogNear: 14,
    fogFar: 56,
    fogTint: 0x334155,
    fogBlend: 0.7,
    sunMult: 0.5,
    hemiMult: 0.68,
    rainOpacity: 0.85,
    mistAlpha: 0.34,
  },
};

const ESTADOS = {
  INICIO: 'inicio',
  JUGANDO: 'jugando',
  PAUSA: 'pausa',
  FIN: 'fin',
};

const dom = {
  canvas: document.getElementById('game-canvas'),
  weatherOverlay: document.getElementById('weather-overlay'),
  hud: document.getElementById('hud'),
  timerCard: document.getElementById('timer-card'),
  hudTime: document.getElementById('hud-time'),
  hudDeliveries: document.getElementById('hud-deliveries'),
  comboCard: document.getElementById('combo-card'),
  hudCombo: document.getElementById('hud-combo'),
  hudLevel: document.getElementById('hud-level'),
  worldCard: document.getElementById('world-card'),
  hudWorld: document.getElementById('hud-world'),
  hudWeather: document.getElementById('hud-weather'),
  hudAvatarDot: document.getElementById('hud-avatar-dot'),
  hudPlayerName: document.getElementById('hud-player-name'),
  hudScore: document.getElementById('hud-score'),
  powerupHud: document.getElementById('powerup-hud'),
  pwShield: document.getElementById('pw-shield'),
  pwShieldTime: document.getElementById('pw-shield-time'),
  pwShieldBar: document.getElementById('pw-shield-bar'),
  pwMagnet: document.getElementById('pw-magnet'),
  pwMagnetTime: document.getElementById('pw-magnet-time'),
  pwMagnetBar: document.getElementById('pw-magnet-bar'),
  toastLayer: document.getElementById('toast-layer'),
  onlineElimLayer: document.getElementById('online-elim-layer'),
  onlineCountdown: document.getElementById('online-countdown'),
  onlineCountdownNum: document.getElementById('online-countdown-num'),
  onlineHud: document.getElementById('online-hud'),
  onlineHudT1: document.getElementById('online-hud-t1'),
  onlineHudT1Alive: document.getElementById('online-hud-t1-alive'),
  onlineHudT1Pts: document.getElementById('online-hud-t1-pts'),
  onlineHudT2: document.getElementById('online-hud-t2'),
  onlineHudT2Alive: document.getElementById('online-hud-t2-alive'),
  onlineHudT2Pts: document.getElementById('online-hud-t2-pts'),
  badgeLayer: document.getElementById('badge-layer'),
  offlineBanner: document.getElementById('offline-banner'),

  screenStart: document.getElementById('screen-start'),
  inputPlayerName: document.getElementById('input-player-name'),
  avatarSelector: document.getElementById('avatar-selector'),
  worldSelector: document.getElementById('world-selector'),
  difficultySelector: document.getElementById('difficulty-selector'),
  startHighscore: document.getElementById('start-highscore'),
  btnStart: document.getElementById('btn-start'),
  btnOnlineHost: document.getElementById('btn-online-host'),
  btnOnlineJoin: document.getElementById('btn-online-join'),
  btnRules: document.getElementById('btn-rules'),
  btnRanking: document.getElementById('btn-ranking'),
  btnInstall: document.getElementById('btn-install'),
  btnInstallLabel: document.getElementById('btn-install-label'),

  screenPause: document.getElementById('screen-pause'),
  btnResume: document.getElementById('btn-resume'),
  btnRulesPause: document.getElementById('btn-rules-pause'),
  btnRestartPause: document.getElementById('btn-restart-pause'),
  btnLeavePause: document.getElementById('btn-leave-pause'),

  screenGameOver: document.getElementById('screen-gameover'),
  gameoverReason: document.getElementById('gameover-reason'),
  overAvatarDot: document.getElementById('over-avatar-dot'),
  overPlayerName: document.getElementById('over-player-name'),
  overWorldBadge: document.getElementById('over-world-badge'),
  newRecordBadge: document.getElementById('new-record-badge'),
  overScore: document.getElementById('over-score'),
  overDeliveries: document.getElementById('over-deliveries'),
  overMaxCombo: document.getElementById('over-max-combo'),
  overHighscore: document.getElementById('over-highscore'),
  btnRestart: document.getElementById('btn-restart'),
  btnRankingOver: document.getElementById('btn-ranking-over'),
  btnMenu: document.getElementById('btn-menu'),

  modalRanking: document.getElementById('modal-ranking'),
  rankingList: document.getElementById('ranking-list'),
  btnCloseRanking: document.getElementById('btn-close-ranking'),

  modalRules: document.getElementById('modal-rules'),
  btnCloseRules: document.getElementById('btn-close-rules'),

  modalIos: document.getElementById('modal-ios'),
  btnCloseIos: document.getElementById('btn-close-ios'),

  modalOnlineHost: document.getElementById('modal-online-host'),
  hostStatusText: document.getElementById('host-status-text'),
  hostRoomCode: document.getElementById('host-room-code'),
  btnCopyCode: document.getElementById('btn-copy-code'),
  btnCopyLink: document.getElementById('btn-copy-link'),
  hostSettingsRow: document.getElementById('host-settings-row'),
  hostWorldSelect: document.getElementById('host-world-select'),
  hostDiffSelect: document.getElementById('host-diff-select'),
  hostWinnerBanner: document.getElementById('host-winner-banner'),
  hostT1Count: document.getElementById('host-t1-count'),
  hostT1Meta: document.getElementById('host-t1-meta'),
  hostT1List: document.getElementById('host-t1-list'),
  hostT2Count: document.getElementById('host-t2-count'),
  hostT2Meta: document.getElementById('host-t2-meta'),
  hostT2List: document.getElementById('host-t2-list'),
  hostElimFeed: document.getElementById('host-elim-feed'),
  hostScreenGrid: document.getElementById('host-screen-grid'),
  hostScreenCount: document.getElementById('host-screen-count'),
  btnHostStart: document.getElementById('btn-host-start'),
  btnHostFinish: document.getElementById('btn-host-finish'),
  btnHostRematch: document.getElementById('btn-host-rematch'),
  btnHostClose: document.getElementById('btn-host-close'),

  modalOnlineJoin: document.getElementById('modal-online-join'),
  inputRoomCode: document.getElementById('input-room-code'),
  joinTeamSelector: document.getElementById('join-team-selector'),
  joinError: document.getElementById('join-error'),
  btnJoinConfirm: document.getElementById('btn-join-confirm'),
  btnJoinCancel: document.getElementById('btn-join-cancel'),

  modalOnlineRoom: document.getElementById('modal-online-room'),
  playerRoomEyebrow: document.getElementById('player-room-eyebrow'),
  playerRoomTitle: document.getElementById('player-room-title'),
  playerRoomMeta: document.getElementById('player-room-meta'),
  playerOnlineBanner: document.getElementById('player-online-banner'),
  playerPersonalStats: document.getElementById('player-personal-stats'),
  onlineOverScore: document.getElementById('online-over-score'),
  onlineOverDeliveries: document.getElementById('online-over-deliveries'),
  onlineOverCombo: document.getElementById('online-over-combo'),
  onlineOverTeam: document.getElementById('online-over-team'),
  playerT1Count: document.getElementById('player-t1-count'),
  playerT1Meta: document.getElementById('player-t1-meta'),
  playerT1List: document.getElementById('player-t1-list'),
  playerT2Count: document.getElementById('player-t2-count'),
  playerT2Meta: document.getElementById('player-t2-meta'),
  playerT2List: document.getElementById('player-t2-list'),
  playerElimFeed: document.getElementById('player-elim-feed'),
  playerChatList: document.getElementById('player-chat-list'),
  playerChatForm: document.getElementById('player-chat-form'),
  inputRoomChat: document.getElementById('input-room-chat'),
  btnChatSend: document.getElementById('btn-chat-send'),
  btnSwitchTeam: document.getElementById('btn-switch-team'),
  btnPlayerLeave: document.getElementById('btn-player-leave'),
  btnShareScreen: document.getElementById('btn-share-screen'),
  playerScreenShareStatus: document.getElementById('player-screen-share-status'),

  btnMute: document.getElementById('btn-mute'),
  iconSoundOn: document.getElementById('icon-sound-on'),
  iconSoundOff: document.getElementById('icon-sound-off'),
  btnPause: document.getElementById('btn-pause'),
};

const HITOS_CONFIG = {
  first_delivery: {
    eyebrow: 'Primer Envío',
    titulo: '¡Primer Paquete!',
    sub: 'Completaste tu primera entrega',
    tema: 'badge-gold',
    icono: 'trophy',
    bonus: 50,
  },
  streak_5: {
    eyebrow: 'Racha Imparable',
    titulo: 'Racha de 5 entregas',
    sub: '5 paquetes entregados · +150 PTS',
    tema: 'badge-gold',
    icono: 'flame',
    bonus: 150,
  },
  streak_10: {
    eyebrow: 'Repartidor Élite',
    titulo: 'Racha de 10 entregas',
    sub: '10 entregas en ruta · +300 PTS',
    tema: 'badge-rose',
    icono: 'flame',
    bonus: 300,
  },
  streak_15: {
    eyebrow: 'Leyenda Exprés',
    titulo: 'Racha de 15 entregas',
    sub: '15 entregas completadas · +500 PTS',
    tema: 'badge-gold',
    icono: 'trophy',
    bonus: 500,
  },
  max_speed: {
    eyebrow: 'A Toda Máquina',
    titulo: 'Velocidad máxima alcanzada',
    sub: 'Ritmo tope de 29 m/s · +200 PTS',
    tema: 'badge-rose',
    icono: 'bolt',
    bonus: 200,
  },
  acrobat_15: {
    eyebrow: 'Parkour Pro',
    titulo: 'Acróbata Urbano',
    sub: '15 saltos y deslizamientos · +120 PTS',
    tema: 'badge-cyan',
    icono: 'bolt',
    bonus: 120,
  },
  time_hunter_5: {
    eyebrow: 'Contra el Reloj',
    titulo: 'Maestro del Tiempo',
    sub: '5 relojes verdes recogidos · +120 PTS',
    tema: 'badge-emerald',
    icono: 'clock',
    bonus: 120,
  },
  survivor_ciudad: {
    eyebrow: 'Dominio de Mundo',
    titulo: 'Superviviente urbano',
    sub: '14s corriendo sobre las azoteas · +100 PTS',
    tema: 'badge-cyan',
    icono: 'compass',
    bonus: 100,
  },
  survivor_desierto: {
    eyebrow: 'Dominio de Mundo',
    titulo: 'Superviviente del desierto',
    sub: '14s cruzando el cañón arenoso · +150 PTS',
    tema: 'badge-amber',
    icono: 'compass',
    bonus: 150,
  },
  survivor_trenes: {
    eyebrow: 'Dominio de Mundo',
    titulo: 'Piloto ferroviario',
    sub: '14s sobre el Expreso de Trenes · +150 PTS',
    tema: 'badge-cyan',
    icono: 'compass',
    bonus: 150,
  },
  survivor_autopista: {
    eyebrow: 'Dominio de Mundo',
    titulo: 'As de la autopista',
    sub: '14s entre buses y autos · +150 PTS',
    tema: 'badge-amber',
    icono: 'compass',
    bonus: 150,
  },
  survivor_aeropuerto: {
    eyebrow: 'Dominio de Mundo',
    titulo: 'Comandante de pista',
    sub: '14s en la Terminal Aérea · +200 PTS',
    tema: 'badge-emerald',
    icono: 'compass',
    bonus: 200,
  },
  combo_3: {
    eyebrow: 'Combo Dorado',
    titulo: '¡Combo ×3!',
    sub: '3 aros dorados seguidos sin fallar · +150 PTS',
    tema: 'badge-amber',
    icono: 'flame',
    bonus: 150,
  },
  combo_5: {
    eyebrow: 'Precisión Absoluta',
    titulo: 'Maestro de los Aros ×5',
    sub: '5 aros dorados consecutivos · +350 PTS',
    tema: 'badge-rose',
    icono: 'trophy',
    bonus: 350,
  },
  powerup_collector: {
    eyebrow: 'Equipamiento Pro',
    titulo: 'Energía Pura',
    sub: '3 power-ups activados en ruta · +150 PTS',
    tema: 'badge-cyan',
    icono: 'bolt',
    bonus: 150,
  },
  weather_survivor: {
    eyebrow: 'Clima Extremo',
    titulo: 'Contra viento y niebla',
    sub: '8s corriendo bajo visibilidad reducida · +150 PTS',
    tema: 'badge-cyan',
    icono: 'compass',
    bonus: 150,
  },
};

// ============================================================================
// 2. UTILIDADES SEGURAS DE ALMACENAMIENTO Y PWA
// ============================================================================

function leerStorage(clave, defecto) {
  try {
    const val = localStorage.getItem(clave);
    return val !== null ? val : defecto;
  } catch {
    return defecto;
  }
}

function guardarStorage(clave, valor) {
  try {
    localStorage.setItem(clave, String(valor));
  } catch {
    // Ignorar en contextos donde localStorage esté restringido
  }
}

function inicializarPWA() {
  // Registrar Service Worker para funcionamiento offline
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Silencioso si el entorno bloquea SW
      });
    });
  }

  // Indicador de estado sin conexión
  const actualizarEstadoRed = () => {
    dom.offlineBanner.classList.toggle('hidden', navigator.onLine);
  };
  window.addEventListener('online', actualizarEstadoRed);
  window.addEventListener('offline', actualizarEstadoRed);
  actualizarEstadoRed();

  // Control del botón de instalación en el menú principal
  let deferredPrompt = null;
  const esStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  const esIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

  if (esStandalone) {
    dom.btnInstall.classList.add('hidden');
    return;
  }

  if (esIOS) {
    dom.btnInstallLabel.textContent = 'INSTALAR EN IPHONE / IPAD';
    dom.btnInstall.classList.remove('hidden');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    dom.btnInstallLabel.textContent = 'INSTALAR APP (PWA)';
    dom.btnInstall.classList.remove('hidden');
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    dom.btnInstall.classList.add('hidden');
  });

  dom.btnInstall.addEventListener('click', async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        deferredPrompt = null;
        dom.btnInstall.classList.add('hidden');
      }
    } else if (esIOS) {
      dom.modalIos.classList.remove('hidden');
    }
  });

  dom.btnCloseIos.addEventListener('click', () => {
    dom.modalIos.classList.add('hidden');
  });
}

// ============================================================================
// 3. SINTETIZADOR DE AUDIO PROCEDURAL (WEB AUDIO API)
// ============================================================================

class AudioFX {
  constructor() {
    this.ctx = null;
    this.muted = leerStorage(STORAGE_MUTE_KEY, '0') === '1';
    this.ambReady = false;
    this.ambBuffer = null;
    this.ambMasterGain = null;
    this.windFilter = null;
    this.windGain = null;
    this.gritFilter = null;
    this.gritGain = null;
    this.droneOscA = null;
    this.droneOscB = null;
    this.droneFilter = null;
    this.droneGain = null;
    this.lfoOsc = null;
    this.lfoWindGain = null;
    this.ambCurrentBiome = '';
    this.ambCurrentActive = false;
    this.ambEventTimer = 0;
    this.ambHornTimer = 3.5;
    this.ambUpdateAccum = 0;
    this.actualizarIcono();
  }

  desbloquear() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.ambReady) {
      this.iniciarGrafoAmbiente();
    }
  }

  iniciarGrafoAmbiente() {
    if (!this.ctx || this.ambReady) return;
    const ctx = this.ctx;
    this.ambReady = true;

    // Buffer de ruido rosa/blanco de 3 segundos para vientos, arena, vías, asfalto y turbinas
    const len = Math.floor(ctx.sampleRate * 3);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, b0 + b1 + b2 + white * 0.22));
    }
    this.ambBuffer = buffer;

    this.ambMasterGain = ctx.createGain();
    this.ambMasterGain.gain.value = 0.0001;
    this.ambMasterGain.connect(ctx.destination);

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = buffer;
    noiseSrc.loop = true;

    // Canal 1: Viento / flujo de aire / rugido grave de carretera
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 460;
    this.windFilter.Q.value = 1.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.0001;
    noiseSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.ambMasterGain);

    // Canal 2: Grano agudo (arena del desierto, vapor férreo, fricción de llantas, chorro de aire)
    this.gritFilter = ctx.createBiquadFilter();
    this.gritFilter.type = 'bandpass';
    this.gritFilter.frequency.value = 2800;
    this.gritFilter.Q.value = 1.1;
    this.gritGain = ctx.createGain();
    this.gritGain.gain.value = 0.0001;
    noiseSrc.connect(this.gritFilter);
    this.gritFilter.connect(this.gritGain);
    this.gritGain.connect(this.ambMasterGain);

    // Canal 3: Motores / rodamiento continuo / turbina de avión
    this.droneOscA = ctx.createOscillator();
    this.droneOscA.type = 'sawtooth';
    this.droneOscA.frequency.value = 60;

    this.droneOscB = ctx.createOscillator();
    this.droneOscB.type = 'triangle';
    this.droneOscB.frequency.value = 120;

    this.droneFilter = ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 220;
    this.droneFilter.Q.value = 1.2;

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.0001;

    this.droneOscA.connect(this.droneFilter);
    this.droneOscB.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.ambMasterGain);

    // Canal 4: Capa atmosférica de lluvia suave / tormenta
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 1850;
    this.rainFilter.Q.value = 0.65;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.0001;
    noiseSrc.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambMasterGain);

    // LFO orgánico para simular ráfagas de viento y fluctuación de aire
    this.lfoOsc = ctx.createOscillator();
    this.lfoOsc.type = 'sine';
    this.lfoOsc.frequency.value = 0.24;
    this.lfoWindGain = ctx.createGain();
    this.lfoWindGain.gain.value = 180;
    this.lfoOsc.connect(this.lfoWindGain);
    this.lfoWindGain.connect(this.windFilter.frequency);

    noiseSrc.start();
    this.droneOscA.start();
    this.droneOscB.start();
    this.lfoOsc.start();
  }

  alternarMute() {
    this.muted = !this.muted;
    guardarStorage(STORAGE_MUTE_KEY, this.muted ? '1' : '0');
    this.actualizarIcono();
    if (this.muted && this.ambReady && this.ctx && this.ambMasterGain) {
      this.ambMasterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
    }
  }

  actualizarIcono() {
    dom.iconSoundOn.classList.toggle('hidden', this.muted);
    dom.iconSoundOff.classList.toggle('hidden', !this.muted);
  }

  dispararRuidoEvento(freqStart, freqEnd, q, duracion, ganancia, delay = 0) {
    if (this.muted || !this.ctx || !this.ambBuffer || !this.ambMasterGain) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.ambBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqStart, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duracion);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(ganancia, t0 + duracion * 0.32);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duracion);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambMasterGain);
    src.start(t0, Math.random() * 1.5, duracion + 0.05);
  }

  actualizarAmbiente(worldId, activo, speed, dt, weatherId = 'despejado') {
    if (!this.ambReady || !this.ctx || !this.ambMasterGain) return;
    const now = this.ctx.currentTime;
    const debeSonar = activo && !this.muted && this.ctx.state === 'running';
    const normSpeed = Math.max(0, Math.min(1, (speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)));

    // Ajustar mezcla base al cambiar de bioma, clima, velocidad o estado de reproducción
    this.ambUpdateAccum += dt;
    if (
      worldId !== this.ambCurrentBiome ||
      weatherId !== this.ambCurrentWeather ||
      debeSonar !== this.ambCurrentActive ||
      this.ambUpdateAccum >= 0.14
    ) {
      this.ambUpdateAccum = 0;
      const cambioBioma = worldId !== this.ambCurrentBiome;
      this.ambCurrentBiome = worldId;
      this.ambCurrentWeather = weatherId;
      this.ambCurrentActive = debeSonar;

      if (cambioBioma) {
        this.ambEventTimer = 0.35;
        this.ambHornTimer = 2.6;
      }

      if (!debeSonar) {
        this.ambMasterGain.gain.setTargetAtTime(0.0001, now, 0.12);
        if (this.rainGain) this.rainGain.gain.setTargetAtTime(0.0001, now, 0.12);
      } else {
        this.ambMasterGain.gain.setTargetAtTime(0.24 + normSpeed * 0.08, now, 0.25);

        if (this.rainGain && this.rainFilter) {
          const esDesierto = worldId === 'desierto';
          const rainLevel = esDesierto
            ? (weatherId === 'tormenta' ? 0.18 : weatherId === 'niebla' ? 0.08 : 0.0001)
            : (weatherId === 'tormenta' ? 0.32 : weatherId === 'lluvia' ? 0.2 : weatherId === 'niebla' ? 0.05 : 0.0001);
          this.rainFilter.frequency.setTargetAtTime(esDesierto ? 1200 : 1950, now, 0.25);
          this.rainGain.gain.setTargetAtTime(rainLevel, now, 0.35);
        }

        if (worldId === 'desierto') {
          // Viento cálido constante + siseo fino de arena en suspensión
          this.windFilter.frequency.setTargetAtTime(480 + normSpeed * 180, now, 0.25);
          this.windFilter.Q.setTargetAtTime(2.6, now, 0.25);
          this.windGain.gain.setTargetAtTime(0.42, now, 0.25);
          this.gritFilter.frequency.setTargetAtTime(3600 + normSpeed * 800, now, 0.25);
          this.gritFilter.Q.setTargetAtTime(0.9, now, 0.25);
          this.gritGain.gain.setTargetAtTime(0.2, now, 0.25);
          this.droneGain.gain.setTargetAtTime(0.0001, now, 0.2);
          this.lfoOsc.frequency.setTargetAtTime(0.32, now, 0.3);
          this.lfoWindGain.gain.setTargetAtTime(260, now, 0.3);
        } else if (worldId === 'trenes') {
          // Zumbido eléctrico/diésel de tren expreso + aire a presión
          this.windFilter.frequency.setTargetAtTime(640 + normSpeed * 160, now, 0.25);
          this.windFilter.Q.setTargetAtTime(1.2, now, 0.25);
          this.windGain.gain.setTargetAtTime(0.24, now, 0.25);
          this.gritFilter.frequency.setTargetAtTime(2400, now, 0.25);
          this.gritFilter.Q.setTargetAtTime(1.4, now, 0.25);
          this.gritGain.gain.setTargetAtTime(0.11, now, 0.25);
          this.droneOscA.frequency.setTargetAtTime(52 + normSpeed * 14, now, 0.25);
          this.droneOscB.frequency.setTargetAtTime(104 + normSpeed * 28, now, 0.25);
          this.droneFilter.frequency.setTargetAtTime(200 + normSpeed * 90, now, 0.25);
          this.droneGain.gain.setTargetAtTime(0.16, now, 0.25);
          this.lfoOsc.frequency.setTargetAtTime(0.45, now, 0.3);
          this.lfoWindGain.gain.setTargetAtTime(110, now, 0.3);
        } else if (worldId === 'autopista') {
          // Rugido grave de tráfico continuo + fricción de neumáticos
          this.windFilter.frequency.setTargetAtTime(310 + normSpeed * 100, now, 0.25);
          this.windFilter.Q.setTargetAtTime(0.75, now, 0.25);
          this.windGain.gain.setTargetAtTime(0.34, now, 0.25);
          this.gritFilter.frequency.setTargetAtTime(1500 + normSpeed * 350, now, 0.25);
          this.gritFilter.Q.setTargetAtTime(0.8, now, 0.25);
          this.gritGain.gain.setTargetAtTime(0.14, now, 0.25);
          this.droneOscA.frequency.setTargetAtTime(72 + normSpeed * 16, now, 0.25);
          this.droneOscB.frequency.setTargetAtTime(108 + normSpeed * 24, now, 0.25);
          this.droneFilter.frequency.setTargetAtTime(250 + normSpeed * 80, now, 0.25);
          this.droneGain.gain.setTargetAtTime(0.14, now, 0.25);
          this.lfoOsc.frequency.setTargetAtTime(0.28, now, 0.3);
          this.lfoWindGain.gain.setTargetAtTime(90, now, 0.3);
        } else if (worldId === 'aeropuerto') {
          // Turbina de avión grave + silbido agudo de reactor
          this.windFilter.frequency.setTargetAtTime(420 + normSpeed * 140, now, 0.25);
          this.windFilter.Q.setTargetAtTime(1.1, now, 0.25);
          this.windGain.gain.setTargetAtTime(0.28, now, 0.25);
          this.gritFilter.frequency.setTargetAtTime(2800 + normSpeed * 600, now, 0.25);
          this.gritFilter.Q.setTargetAtTime(1.8, now, 0.25);
          this.gritGain.gain.setTargetAtTime(0.15, now, 0.25);
          this.droneOscA.frequency.setTargetAtTime(86 + normSpeed * 18, now, 0.25);
          this.droneOscB.frequency.setTargetAtTime(295 + normSpeed * 75, now, 0.25);
          this.droneFilter.frequency.setTargetAtTime(640 + normSpeed * 220, now, 0.25);
          this.droneGain.gain.setTargetAtTime(0.16, now, 0.25);
          this.lfoOsc.frequency.setTargetAtTime(0.2, now, 0.3);
          this.lfoWindGain.gain.setTargetAtTime(130, now, 0.3);
        } else {
          // Azoteas Urbanas: brisa en altura + murmullo lejano de ciudad
          this.windFilter.frequency.setTargetAtTime(520 + normSpeed * 160, now, 0.25);
          this.windFilter.Q.setTargetAtTime(1.5, now, 0.25);
          this.windGain.gain.setTargetAtTime(0.26, now, 0.25);
          this.gritFilter.frequency.setTargetAtTime(2100, now, 0.25);
          this.gritFilter.Q.setTargetAtTime(1.0, now, 0.25);
          this.gritGain.gain.setTargetAtTime(0.06, now, 0.25);
          this.droneOscA.frequency.setTargetAtTime(62, now, 0.25);
          this.droneOscB.frequency.setTargetAtTime(93, now, 0.25);
          this.droneFilter.frequency.setTargetAtTime(150, now, 0.25);
          this.droneGain.gain.setTargetAtTime(0.05, now, 0.25);
          this.lfoOsc.frequency.setTargetAtTime(0.22, now, 0.3);
          this.lfoWindGain.gain.setTargetAtTime(150, now, 0.3);
        }
      }
    }

    if (!debeSonar) return;

    // Eventos ambientales periódicos únicos de cada bioma
    this.ambEventTimer -= dt;
    this.ambHornTimer -= dt;

    if (worldId === 'desierto') {
      if (this.ambEventTimer <= 0) {
        // Ráfaga repentina de arena contra la roca
        this.ambEventTimer = 1.6 + Math.random() * 1.8;
        this.dispararRuidoEvento(950, 2900, 1.9, 1.05, 0.22);
      }
    } else if (worldId === 'trenes') {
      if (this.ambEventTimer <= 0) {
        // Cadencia clásica de rieles: "clack-clack"
        this.ambEventTimer = Math.max(0.28, 0.56 - normSpeed * 0.22);
        this.tono(155, 65, 0.055, 'triangle', 0.065, 0);
        this.tono(140, 58, 0.055, 'triangle', 0.055, 0.1);
      }
      if (this.ambHornTimer <= 0) {
        // Silbato/bocina lejana de locomotora
        this.ambHornTimer = 6.2 + Math.random() * 4.5;
        this.tono(277.18, 274, 0.65, 'triangle', 0.045, 0);
        this.tono(349.23, 345, 0.65, 'triangle', 0.04, 0.02);
      }
    } else if (worldId === 'autopista') {
      if (this.ambEventTimer <= 0) {
        // Efecto Doppler de vehículos pasando a gran velocidad abajo
        this.ambEventTimer = 1.3 + Math.random() * 1.4;
        this.dispararRuidoEvento(1150, 230, 1.6, 0.68, 0.26);
      }
      if (this.ambHornTimer <= 0) {
        // Claxon breve lejano en la autopista
        this.ambHornTimer = 5.0 + Math.random() * 4.5;
        this.tono(415.3, 415.3, 0.12, 'sawtooth', 0.022, 0);
        this.tono(523.25, 523.25, 0.16, 'sawtooth', 0.022, 0.14);
      }
    } else if (worldId === 'aeropuerto') {
      if (this.ambEventTimer <= 0) {
        // Sobrevuelo / despegue de avión cercano con barrido de turbina
        this.ambEventTimer = 4.5 + Math.random() * 3.5;
        this.dispararRuidoEvento(1450, 210, 1.3, 2.1, 0.3);
        this.tono(440, 230, 1.9, 'sine', 0.032, 0.05);
      }
    } else {
      if (this.ambEventTimer <= 0) {
        // Ráfaga de viento entre rascacielos
        this.ambEventTimer = 2.4 + Math.random() * 2.2;
        this.dispararRuidoEvento(420, 780, 2.2, 1.1, 0.14);
      }
    }
  }

  tono(freqStart, freqEnd, duracion, tipo = 'sine', ganancia = 0.14, delay = 0) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = tipo;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duracion);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(ganancia, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duracion);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duracion + 0.02);
  }

  paso() {
    this.tono(130, 80, 0.045, 'triangle', 0.045);
  }

  cambioCarril() {
    this.tono(240, 380, 0.075, 'sine', 0.08);
  }

  salto() {
    this.tono(210, 520, 0.16, 'triangle', 0.14);
  }

  aterrizaje() {
    this.tono(140, 65, 0.09, 'sine', 0.11);
  }

  deslizar() {
    this.tono(320, 110, 0.18, 'sawtooth', 0.06);
  }

  reloj() {
    this.tono(587.33, 659.25, 0.09, 'triangle', 0.15, 0);
    this.tono(880, 1046.5, 0.16, 'triangle', 0.15, 0.07);
  }

  entrega(combo = 1) {
    const pitch = Math.min(1.48, 1 + Math.max(0, combo - 1) * 0.065);
    this.tono(523.25 * pitch, 523.25 * pitch, 0.1, 'triangle', 0.15, 0);
    this.tono(659.25 * pitch, 659.25 * pitch, 0.1, 'triangle', 0.15, 0.07);
    this.tono(783.99 * pitch, 1046.5 * pitch, 0.22, 'triangle', 0.17, 0.14);
  }

  comboRoto() {
    this.tono(330, 196, 0.16, 'triangle', 0.1, 0);
    this.tono(220, 140, 0.18, 'sine', 0.09, 0.09);
  }

  powerup(tipo) {
    if (tipo === 'shield') {
      this.tono(392, 587.33, 0.1, 'sine', 0.15, 0);
      this.tono(587.33, 880, 0.14, 'triangle', 0.15, 0.06);
      this.tono(1046.5, 1318.51, 0.22, 'sine', 0.14, 0.12);
    } else {
      this.tono(440, 659.25, 0.1, 'triangle', 0.15, 0);
      this.tono(659.25, 987.77, 0.14, 'sine', 0.15, 0.06);
      this.tono(880, 1174.66, 0.22, 'triangle', 0.14, 0.12);
    }
  }

  escudoImpacto() {
    this.tono(220, 95, 0.14, 'triangle', 0.18, 0);
    this.tono(660, 1180, 0.16, 'sine', 0.14, 0.03);
  }

  trueno() {
    this.tono(88, 34, 0.85, 'sine', 0.14, 0);
    this.dispararRuidoEvento(260, 75, 0.9, 0.95, 0.2, 0.04);
  }

  nivelSubido() {
    this.tono(523.25, 523.25, 0.1, 'triangle', 0.16, 0);
    this.tono(659.25, 659.25, 0.1, 'triangle', 0.16, 0.08);
    this.tono(783.99, 783.99, 0.11, 'triangle', 0.16, 0.16);
    this.tono(1046.5, 1174.66, 0.28, 'triangle', 0.18, 0.24);
  }

  hito() {
    this.tono(659.25, 659.25, 0.08, 'sine', 0.14, 0);
    this.tono(987.77, 987.77, 0.09, 'sine', 0.15, 0.06);
    this.tono(1318.51, 1396.91, 0.22, 'triangle', 0.16, 0.12);
  }

  choque() {
    this.tono(160, 42, 0.28, 'sawtooth', 0.22);
    this.tono(95, 38, 0.3, 'square', 0.14, 0.02);
  }

  caida() {
    this.tono(420, 120, 0.42, 'sine', 0.15);
  }

  cuentaRegresiva(esInicio = false) {
    if (esInicio) {
      this.tono(880, 1174.66, 0.24, 'triangle', 0.18, 0);
    } else {
      this.tono(523.25, 493.88, 0.12, 'triangle', 0.14, 0);
    }
  }

  eliminacionCompetidor() {
    this.tono(523.25, 392, 0.11, 'triangle', 0.12, 0);
    this.tono(349.23, 246.94, 0.18, 'sine', 0.13, 0.09);
  }

  chatMensaje() {
    this.tono(740, 987.77, 0.065, 'sine', 0.055, 0);
  }
}

// ============================================================================
// 4. DETECCIÓN DE WEBGL POR SOFTWARE Y TEXTURAS PROCEDURALES
// ============================================================================

const isSoftwareGl = (() => {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
})();

function crearTexturaCieloDegradado(stops) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, stops[0]);
  grad.addColorStop(0.32, stops[1]);
  grad.addColorStop(0.62, stops[2]);
  grad.addColorStop(0.84, stops[3]);
  grad.addColorStop(1.0, stops[4]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function crearTexturasMundoLateralYSuelo(worldId, maxAniso) {
  // Generador procedural de fachadas laterales, superficies de pista y suelos del mundo
  const W = 512;
  const H = 512;

  const sideCanvas = document.createElement('canvas');
  sideCanvas.width = W;
  sideCanvas.height = H;
  const sCtx = sideCanvas.getContext('2d');

  const topCanvas = document.createElement('canvas');
  topCanvas.width = W;
  topCanvas.height = H;
  const tCtx = topCanvas.getContext('2d');

  const groundCanvas = document.createElement('canvas');
  groundCanvas.width = W;
  groundCanvas.height = H;
  const gCtx = groundCanvas.getContext('2d');

  if (worldId === 'desierto') {
    // Cañón de arenisca con estratos rojizos y dorados
    sCtx.fillStyle = '#b45309';
    sCtx.fillRect(0, 0, W, H);
    const bandas = ['#9a3412', '#c2410c', '#d97706', '#7c2d12', '#b45309'];
    for (let y = 0; y < H; y += 24) {
      sCtx.fillStyle = bandas[(y / 24) % bandas.length];
      sCtx.fillRect(0, y, W, 24);
      sCtx.fillStyle = 'rgba(0,0,0,0.12)';
      sCtx.fillRect(0, y, W, 3);
    }
    for (let i = 0; i < 2400; i++) {
      sCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      sCtx.fillRect((i * 83) % W, (i * 151) % H, 5, 3);
    }

    // Superficie superior del cañón (sendero de arena compactada + huellas)
    tCtx.fillStyle = '#d99b52';
    tCtx.fillRect(0, 0, W, H);
    tCtx.fillStyle = '#c4833f';
    tCtx.fillRect(68, 0, 376, H);
    for (let i = 0; i < 3200; i++) {
      tCtx.fillStyle = i % 2 === 0 ? 'rgba(255,245,220,0.08)' : 'rgba(120,53,15,0.09)';
      tCtx.fillRect((i * 73) % W, (i * 137) % H, 4, 4);
    }
    tCtx.fillStyle = 'rgba(120, 53, 15, 0.25)';
    for (const gx of [186, 326]) {
      for (let y = 16; y < H; y += 64) tCtx.fillRect(gx - 3, y, 6, 34);
    }
    tCtx.fillStyle = 'rgba(254, 240, 138, 0.45)';
    tCtx.fillRect(24, 0, 10, H);
    tCtx.fillRect(478, 0, 10, H);

    // Suelo de dunas abajo
    gCtx.fillStyle = '#d9a066';
    gCtx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 32) {
      gCtx.fillStyle = y % 64 === 0 ? 'rgba(180,83,9,0.12)' : 'rgba(254,243,199,0.1)';
      gCtx.fillRect(0, y, W, 14);
    }
  } else if (worldId === 'trenes') {
    // Lateral de vagón ferroviario expreso (franja amarilla + ventanas iluminadas)
    sCtx.fillStyle = '#1e3a5f';
    sCtx.fillRect(0, 0, W, H);
    sCtx.fillStyle = '#eab308';
    sCtx.fillRect(0, 20, W, 18);
    sCtx.fillStyle = '#0f172a';
    sCtx.fillRect(0, 175, W, H - 175);
    for (let x = 22; x < W; x += 64) {
      sCtx.fillStyle = '#0f172a';
      sCtx.fillRect(x - 4, 58, 48, 56);
      sCtx.fillStyle = x % 128 === 22 ? '#fde68a' : '#7dd3fc';
      sCtx.fillRect(x, 62, 40, 48);
    }

    // Techo metálico acanalado del tren
    tCtx.fillStyle = '#64748b';
    tCtx.fillRect(0, 0, W, H);
    for (let x = 32; x < W; x += 24) {
      tCtx.fillStyle = x % 48 === 32 ? '#475569' : '#94a3b8';
      tCtx.fillRect(x, 0, 6, H);
    }
    tCtx.fillStyle = '#334155';
    for (let y = 0; y < H; y += 128) tCtx.fillRect(0, y, W, 6);
    tCtx.fillStyle = 'rgba(250, 204, 21, 0.72)';
    tCtx.fillRect(22, 0, 12, H);
    tCtx.fillRect(478, 0, 12, H);
    tCtx.fillStyle = 'rgba(226, 232, 240, 0.28)';
    for (const gx of [186, 326]) {
      for (let y = 16; y < H; y += 64) tCtx.fillRect(gx - 3, y, 6, 34);
    }

    // Vías férreas con durmientes y balasto en el suelo
    gCtx.fillStyle = '#3f3f46';
    gCtx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 28) {
      gCtx.fillStyle = '#78350f';
      gCtx.fillRect(140, y, 232, 10);
    }
    gCtx.fillStyle = '#cbd5e1';
    gCtx.fillRect(190, 0, 10, H);
    gCtx.fillRect(312, 0, 10, H);
  } else if (worldId === 'autopista') {
    // Lateral de viaducto de autopista + convoy de buses azules/amarillos
    sCtx.fillStyle = '#475569';
    sCtx.fillRect(0, 0, W, H);
    sCtx.fillStyle = '#facc15';
    sCtx.fillRect(0, 18, W, 16);
    sCtx.fillStyle = '#0284c7';
    sCtx.fillRect(0, 34, W, 130);
    for (let x = 20; x < W; x += 62) {
      sCtx.fillStyle = '#bae6fd';
      sCtx.fillRect(x, 54, 46, 52);
    }
    sCtx.fillStyle = '#334155';
    sCtx.fillRect(0, 164, W, H - 164);

    // Calzada de autopista con 3 carriles marcados
    tCtx.fillStyle = '#27303f';
    tCtx.fillRect(0, 0, W, H);
    for (let i = 0; i < 3200; i++) {
      tCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      tCtx.fillRect((i * 89) % W, (i * 131) % H, 3, 3);
    }
    tCtx.fillStyle = '#facc15';
    tCtx.fillRect(26, 0, 10, H);
    tCtx.fillRect(476, 0, 10, H);
    tCtx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    for (const gx of [186, 326]) {
      for (let y = 16; y < H; y += 64) tCtx.fillRect(gx - 4, y, 8, 36);
    }

    // Autopista inferior multi-carril
    gCtx.fillStyle = '#1f2937';
    gCtx.fillRect(0, 0, W, H);
    gCtx.fillStyle = '#f8fafc';
    for (let y = 0; y < H; y += 48) {
      gCtx.fillRect(252, y, 8, 28);
      gCtx.fillRect(140, y, 6, 28);
      gCtx.fillRect(366, y, 6, 28);
    }
  } else if (worldId === 'aeropuerto') {
    // Aeropuerto: fachada de terminal acristalada y pista de aterrizaje
    sCtx.fillStyle = '#334155';
    sCtx.fillRect(0, 0, W, H);
    sCtx.fillStyle = '#0ea5e9';
    sCtx.fillRect(0, 18, W, 14);
    for (let x = 14; x < W; x += 48) {
      sCtx.fillStyle = '#38bdf8';
      sCtx.fillRect(x, 46, 36, 95);
      sCtx.fillStyle = 'rgba(255,255,255,0.22)';
      sCtx.fillRect(x, 46, 12, 95);
    }
    sCtx.fillStyle = '#1e293b';
    sCtx.fillRect(0, 160, W, H - 160);

    // Pista de aterrizaje asfaltada con líneas blancas y bordes amarillos
    tCtx.fillStyle = '#1e293b';
    tCtx.fillRect(0, 0, W, H);
    tCtx.fillStyle = '#facc15';
    tCtx.fillRect(22, 0, 12, H);
    tCtx.fillRect(478, 0, 12, H);
    tCtx.fillStyle = '#f8fafc';
    for (let y = 18; y < H; y += 72) {
      tCtx.fillRect(250, y, 12, 42);
    }
    tCtx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    for (const gx of [186, 326]) {
      for (let y = 18; y < H; y += 64) tCtx.fillRect(gx - 2, y, 4, 30);
    }

    // Plataforma inferior del aeropuerto
    gCtx.fillStyle = '#0f172a';
    gCtx.fillRect(0, 0, W, H);
    gCtx.fillStyle = '#eab308';
    gCtx.fillRect(100, 0, 8, H);
    gCtx.fillRect(404, 0, 8, H);
  } else if (worldId === 'puerto') {
    // Puerto Marítimo: contenedores apilados corrugados y pilotes de madera
    sCtx.fillStyle = '#0f766e';
    sCtx.fillRect(0, 0, W, H);
    const contColors = ['#ea580c', '#0284c7', '#eab308', '#dc2626'];
    for (let x = 0; x < W; x += 128) {
      sCtx.fillStyle = contColors[(x / 128) % contColors.length];
      sCtx.fillRect(x + 4, 18, 120, 145);
      sCtx.fillStyle = 'rgba(15,23,42,0.22)';
      for (let rx = x + 14; rx < x + 120; rx += 14) {
        sCtx.fillRect(rx, 24, 5, 132);
      }
    }
    sCtx.fillStyle = '#78350f';
    sCtx.fillRect(0, 168, W, H - 168);
    for (let x = 22; x < W; x += 64) {
      sCtx.fillStyle = '#451a03';
      sCtx.fillRect(x, 168, 22, H - 168);
    }

    // Cubierta de muelle de tablones marítimos + franjas amarillas de carga
    tCtx.fillStyle = '#92582c';
    tCtx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 26) {
      tCtx.fillStyle = y % 52 === 0 ? '#7c4720' : '#a16232';
      tCtx.fillRect(0, y, W, 23);
      tCtx.fillStyle = 'rgba(30, 15, 5, 0.35)';
      tCtx.fillRect(0, y + 23, W, 3);
    }
    tCtx.fillStyle = '#facc15';
    tCtx.fillRect(22, 0, 12, H);
    tCtx.fillRect(478, 0, 12, H);
    tCtx.fillStyle = 'rgba(254, 249, 195, 0.42)';
    for (const gx of [186, 326]) {
      for (let y = 16; y < H; y += 64) tCtx.fillRect(gx - 3, y, 6, 32);
    }

    // Océano turquesa brillante con olas y espuma blanca
    gCtx.fillStyle = '#0369a1';
    gCtx.fillRect(0, 0, W, H);
    for (let i = 0; i < 650; i++) {
      gCtx.fillStyle = i % 3 === 0 ? 'rgba(125, 211, 252, 0.25)' : 'rgba(14, 116, 144, 0.35)';
      gCtx.fillRect((i * 71) % W, (i * 113) % H, 42, 6);
    }
    for (let i = 0; i < 180; i++) {
      gCtx.fillStyle = 'rgba(240, 253, 250, 0.26)';
      gCtx.fillRect((i * 109) % W, (i * 149) % H, 22, 3);
    }
  } else if (worldId === 'nieve') {
    // Glaciar: estratos de hielo cristalino azulado y cornisa de nieve
    sCtx.fillStyle = '#60a5fa';
    sCtx.fillRect(0, 0, W, H);
    sCtx.fillStyle = '#f8fafc';
    sCtx.fillRect(0, 0, W, 38);
    const iceBands = ['#93c5fd', '#3b82f6', '#bfdbfe', '#2563eb'];
    for (let y = 38; y < H; y += 36) {
      sCtx.fillStyle = iceBands[((y - 38) / 36) % iceBands.length];
      sCtx.fillRect(0, y, W, 36);
      sCtx.fillStyle = 'rgba(255,255,255,0.22)';
      sCtx.fillRect(0, y, W, 4);
    }

    // Pista de nieve compactada y hielo azulado en los carriles
    tCtx.fillStyle = '#e0f2fe';
    tCtx.fillRect(0, 0, W, H);
    tCtx.fillStyle = '#f8fafc';
    tCtx.fillRect(58, 0, 396, H);
    for (let i = 0; i < 2400; i++) {
      tCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(147,197,253,0.22)';
      tCtx.fillRect((i * 79) % W, (i * 139) % H, 5, 4);
    }
    tCtx.fillStyle = '#38bdf8';
    tCtx.fillRect(24, 0, 10, H);
    tCtx.fillRect(478, 0, 10, H);
    tCtx.fillStyle = 'rgba(56, 189, 248, 0.36)';
    for (const gx of [186, 326]) {
      for (let y = 16; y < H; y += 64) tCtx.fillRect(gx - 3, y, 6, 34);
    }

    // Valle alpino nevado con sombras azuladas
    gCtx.fillStyle = '#dbeafe';
    gCtx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 40) {
      gCtx.fillStyle = y % 80 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(147,197,253,0.25)';
      gCtx.fillRect(0, y, W, 18);
    }
  } else {
    // Metrópoli Cyber Neón: paneles oscuros con circuitos cian/magenta
    sCtx.fillStyle = '#090418';
    sCtx.fillRect(0, 0, W, H);
    for (let x = 24; x < W; x += 64) {
      sCtx.fillStyle = x % 128 === 24 ? '#22d3ee' : '#e879f9';
      sCtx.fillRect(x, 14, 6, H - 28);
    }
    for (let y = 32; y < H; y += 56) {
      sCtx.fillStyle = y % 112 === 32 ? 'rgba(34,211,238,0.45)' : 'rgba(232,121,249,0.4)';
      sCtx.fillRect(0, y, W, 4);
    }

    // Autopista cyber de carbono oscuro con líneas láser cian y magenta
    tCtx.fillStyle = '#0f172a';
    tCtx.fillRect(0, 0, W, H);
    tCtx.fillStyle = '#1e1b4b';
    tCtx.fillRect(68, 0, 376, H);
    tCtx.fillStyle = '#e879f9';
    tCtx.fillRect(22, 0, 10, H);
    tCtx.fillRect(480, 0, 10, H);
    tCtx.fillStyle = '#22d3ee';
    for (const gx of [186, 326]) {
      for (let y = 12; y < H; y += 56) tCtx.fillRect(gx - 3, y, 6, 32);
    }

    // Retícula cyber inferior
    gCtx.fillStyle = '#050814';
    gCtx.fillRect(0, 0, W, H);
    gCtx.fillStyle = 'rgba(34, 211, 238, 0.25)';
    for (let x = 0; x < W; x += 64) gCtx.fillRect(x, 0, 3, H);
    gCtx.fillStyle = 'rgba(232, 121, 249, 0.22)';
    for (let y = 0; y < H; y += 64) gCtx.fillRect(0, y, W, 3);
  }

  const sideMap = new THREE.CanvasTexture(sideCanvas);
  sideMap.colorSpace = THREE.SRGBColorSpace;
  sideMap.wrapS = THREE.RepeatWrapping;
  sideMap.wrapT = THREE.RepeatWrapping;
  sideMap.anisotropy = maxAniso;

  const topMap = new THREE.CanvasTexture(topCanvas);
  topMap.colorSpace = THREE.SRGBColorSpace;
  topMap.wrapS = THREE.RepeatWrapping;
  topMap.wrapT = THREE.RepeatWrapping;
  topMap.anisotropy = maxAniso;

  const groundMap = new THREE.CanvasTexture(groundCanvas);
  groundMap.colorSpace = THREE.SRGBColorSpace;
  groundMap.wrapS = THREE.RepeatWrapping;
  groundMap.wrapT = THREE.RepeatWrapping;
  groundMap.repeat.set(3, 6);
  groundMap.anisotropy = maxAniso;

  return { sideMap, topMap, groundMap };
}

function crearTexturaFachadaRealista(estilo, maxAniso) {
  const W = 512;
  const H = 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d');

  // 1) Base del revestimiento arquitectónico (ladrillo, concreto o muro cortina)
  ctx.fillStyle = estilo.pared;
  ctx.fillRect(0, 0, W, H);
  rCtx.fillStyle = estilo.cristalDominante ? '#9a9a9a' : '#e0e0e0';
  rCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, W, H);

  // Textura de paneles / ladrillos y sutil desgaste vertical
  for (let y = 0; y < H; y += 16) {
    ctx.fillStyle = y % 64 === 0 ? 'rgba(0,0,0,0.18)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(0, y, W, 2);
    bCtx.fillStyle = y % 64 === 0 ? '#707070' : '#a8a8a8';
    bCtx.fillRect(0, y, W, 2);
  }
  for (let x = 0; x < W; x += 64) {
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, 0, 2, H);
    bCtx.fillStyle = '#909090';
    bCtx.fillRect(x, 0, 2, H);
  }

  // Ruido sutil de concreto / ladrillo
  for (let i = 0; i < 3200; i++) {
    const nx = (i * 97) % W;
    const ny = (i * 193) % H;
    const claro = i % 2 === 0;
    ctx.fillStyle = claro ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(nx, ny, 4, 3);
  }

  // 2) Pisos, cornisas y ventanas empotradas con marcos, persianas y reflejos
  const pisos = 14;
  const cols = 8;
  const margenX = 16;
  const margenY = 18;
  const pasoX = (W - margenX * 2) / cols;
  const pasoY = (H - margenY * 2) / pisos;

  for (let r = 0; r < pisos; r++) {
    const pisoY = margenY + r * pasoY;

    // Losa o cornisa entre pisos
    ctx.fillStyle = estilo.losa;
    ctx.fillRect(0, pisoY - 8, W, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, pisoY - 8, W, 2);
    bCtx.fillStyle = '#efefef';
    bCtx.fillRect(0, pisoY - 8, W, 9);

    for (let c = 0; c < cols; c++) {
      const wx = margenX + c * pasoX + 6;
      const wy = pisoY + 6;
      const ww = pasoX - 12;
      const wh = pasoY - 19;

      // Sombra de alféizar y hueco empotrado
      ctx.fillStyle = 'rgba(10, 15, 28, 0.72)';
      ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      bCtx.fillStyle = '#383838';
      bCtx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);

      // Alféizar inferior iluminado
      ctx.fillStyle = estilo.losa;
      ctx.fillRect(wx - 4, wy + wh + 2, ww + 8, 4);
      bCtx.fillStyle = '#ffffff';
      bCtx.fillRect(wx - 4, wy + wh + 2, ww + 8, 4);

      // Cristal interior: mezcla de oficinas encendidas cálidas, cian y oscuras
      const hash = (r * 17 + c * 31 + estilo.semilla) % 11;
      let vidrioColor = estilo.vidrioOscuro;
      if (hash === 0 || hash === 4) vidrioColor = '#fde68a';
      else if (hash === 7) vidrioColor = '#fed7aa';
      else if (hash === 2 || hash === 9) vidrioColor = estilo.vidrioTinte;

      ctx.fillStyle = vidrioColor;
      ctx.fillRect(wx, wy, ww, wh);

      // Persianas / interior en parte superior de algunas ventanas
      if (hash !== 0 && hash !== 4) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.fillRect(wx, wy, ww, wh * ((hash % 3) * 0.16 + 0.14));
      }

      // Reflejo diagonal del cielo en el cristal
      const gradRef = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      gradRef.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      gradRef.addColorStop(0.55, 'rgba(255, 255, 255, 0.04)');
      gradRef.addColorStop(1, 'rgba(15, 23, 42, 0.12)');
      ctx.fillStyle = gradRef;
      ctx.fillRect(wx, wy, ww, wh);

      // Parteluz central de ventana
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(wx + ww * 0.5 - 1.5, wy, 3, wh);
      ctx.fillRect(wx, wy + wh * 0.52, ww, 2);

      // Mapa de rugosidad: cristal muy liso y brillante (negro = ~0.12)
      rCtx.fillStyle = '#242424';
      rCtx.fillRect(wx, wy, ww, wh);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, roughnessMap, bumpMap };
}

function crearTexturaHorizonte(maxAniso) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const emCanvas = document.createElement('canvas');
  emCanvas.width = 256;
  emCanvas.height = 512;
  const eCtx = emCanvas.getContext('2d');

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 256, 512);

  for (let r = 0; r < 24; r++) {
    for (let c = 0; c < 10; c++) {
      const wx = 10 + c * 24;
      const wy = 10 + r * 20;
      const h = (r * 19 + c * 7) % 10;
      ctx.fillStyle = h < 3 ? '#fde68a' : h < 5 ? '#7dd3fc' : '#0f172a';
      ctx.fillRect(wx, wy, 14, 12);

      if (h < 3) {
        eCtx.fillStyle = '#f59e0b';
        eCtx.fillRect(wx, wy, 14, 12);
      } else if (h === 3) {
        eCtx.fillStyle = '#38bdf8';
        eCtx.fillRect(wx, wy, 14, 12);
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;

  return { map, emissiveMap };
}

function crearTexturaAzotea(maxAniso) {
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d');

  // Membrana bituminosa / grava gris pizarra
  ctx.fillStyle = '#384354';
  ctx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  // Grano realista de grava en la azotea
  for (let i = 0; i < 4200; i++) {
    const gx = (i * 73) % W;
    const gy = (i * 137) % H;
    const claro = i % 2 === 0;
    ctx.fillStyle = claro ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(gx, gy, 3, 3);
    bCtx.fillStyle = claro ? '#989898' : '#656565';
    bCtx.fillRect(gx, gy, 3, 3);
  }

  // Juntas de losas de concreto centrales (zona de carrera)
  ctx.fillStyle = '#475569';
  ctx.fillRect(68, 0, 376, H);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  for (let y = 0; y < H; y += 64) {
    ctx.fillRect(68, y, 376, 3);
    bCtx.fillStyle = '#454545';
    bCtx.fillRect(68, y, 376, 3);
  }
  for (const jx of [186, 326]) {
    ctx.fillRect(jx - 1, 0, 2, H);
    bCtx.fillStyle = '#505050';
    bCtx.fillRect(jx - 1, 0, 2, H);
  }

  // Líneas discontinuas sutiles para guiar los 3 carriles
  ctx.fillStyle = 'rgba(241, 245, 249, 0.24)';
  for (const gx of [186, 326]) {
    for (let y = 16; y < H; y += 64) {
      ctx.fillRect(gx - 3, y, 6, 34);
    }
  }

  // Franjas laterales de seguridad
  ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
  ctx.fillRect(24, 0, 10, H);
  ctx.fillRect(478, 0, 10, H);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function crearDecoracionAzoteaLateral(tipo, materiales) {
  const group = new THREE.Group();
  if (tipo === 0) {
    // Torre de agua clásica de madera y acero sobre 4 patas
    const plataforma = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.7), materiales.concretoClaro);
    plataforma.position.y = 0.07;
    group.add(plataforma);

    for (const sx of [-0.52, 0.52]) {
      for (const sz of [-0.52, 0.52]) {
        const pata = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.15, 0.11), materiales.metalOscuro);
        pata.position.set(sx, 0.65, sz);
        pata.castShadow = true;
        group.add(pata);
      }
    }

    const tanque = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.35, 14), materiales.maderaTanque);
    tanque.position.y = 1.85;
    tanque.castShadow = true;
    tanque.receiveShadow = true;
    group.add(tanque);

    for (const bandY of [1.45, 1.85, 2.25]) {
      const aro = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 14), materiales.metalOscuro);
      aro.position.y = bandY;
      group.add(aro);
    }

    const techo = new THREE.Mesh(new THREE.ConeGeometry(0.76, 0.52, 14), materiales.metalOscuro);
    techo.position.y = 2.78;
    techo.castShadow = true;
    group.add(techo);
  } else if (tipo === 1) {
    // Caseta de ascensor / acceso a azotea + antena con baliza roja
    const caseta = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.75, 2.2), materiales.concretoClaro);
    caseta.position.y = 0.875;
    caseta.castShadow = true;
    caseta.receiveShadow = true;

    const techo = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 2.36), materiales.metalOscuro);
    techo.position.y = 1.82;

    const puerta = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.75), materiales.metalOscuro);
    puerta.position.set(-0.83, 0.65, 0);

    const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 2.4, 8), materiales.acTapa);
    mastil.position.set(0.25, 3.0, -0.5);

    const baliza = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), materiales.balizaRoja);
    baliza.position.set(0.25, 4.22, -0.5);

    group.add(caseta, techo, puerta, mastil, baliza);
  } else {
    // Batería industrial de climatización con chimenea de extracción
    const bloque = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 2.4), materiales.acGris);
    bloque.position.y = 0.525;
    bloque.castShadow = true;
    bloque.receiveShadow = true;

    const rejilla = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 1.7), materiales.metalOscuro);
    rejilla.position.set(-0.76, 0.55, 0);

    const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 12), materiales.acTapa);
    tubo.position.set(0.15, 1.5, 0.55);

    group.add(bloque, rejilla, tubo);
  }
  return group;
}

// Modelos compuestos 3D para los mundos (Desierto, Trenes, Buses/Autos, Aeropuerto)
function crearCactus3D(materiales, escala = 1) {
  const group = new THREE.Group();
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.35, 10), materiales.cactusVerde);
  tronco.position.y = 0.68;
  tronco.castShadow = true;
  const copa = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), materiales.cactusVerde);
  copa.position.y = 1.36;

  const brazoIzqH = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.18), materiales.cactusVerde);
  brazoIzqH.position.set(-0.26, 0.72, 0);
  const brazoIzqV = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.52, 8), materiales.cactusVerde);
  brazoIzqV.position.set(-0.42, 0.94, 0);
  brazoIzqV.castShadow = true;

  const brazoDerH = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.17, 0.17), materiales.cactusVerde);
  brazoDerH.position.set(0.24, 0.56, 0);
  const brazoDerV = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.45, 8), materiales.cactusVerde);
  brazoDerV.position.set(0.39, 0.76, 0);
  brazoDerV.castShadow = true;

  const baseArena = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.12, 10), materiales.rocaDesierto);
  baseArena.position.y = 0.06;

  group.add(baseArena, tronco, copa, brazoIzqH, brazoIzqV, brazoDerH, brazoDerV);
  group.scale.setScalar(escala);
  return group;
}

function crearRocasDesierto3D(materiales) {
  const group = new THREE.Group();
  const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.54, 0), materiales.rocaDesierto);
  r1.position.set(-0.22, 0.42, 0);
  r1.scale.set(1.25, 0.9, 1.0);
  r1.castShadow = true;
  const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), materiales.maderaTanque);
  r2.position.set(0.35, 0.34, 0.1);
  r2.scale.set(1.1, 0.85, 1.05);
  r2.castShadow = true;
  const r3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), materiales.rocaDesierto);
  r3.position.set(0.05, 0.65, -0.1);
  group.add(r1, r2, r3);
  return group;
}

function crearAuto3D(materiales, colorHex) {
  const group = new THREE.Group();
  const matCarroceria = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.25,
    metalness: 0.45,
  });

  // 1) Chasis bajo y parachoques
  const chasis = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.42, 1.18), matCarroceria);
  chasis.position.y = 0.36;
  chasis.castShadow = true;
  chasis.receiveShadow = true;

  // 2) Cabina + parabrisas tintado
  const cabina = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.36, 0.72), matCarroceria);
  cabina.position.set(0, 0.72, 0.04);
  cabina.castShadow = true;

  const cristal = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.26, 0.75), materiales.vidrioVehiculo);
  cristal.position.set(0, 0.72, 0.04);

  // 3) Faros delanteros y luces traseras
  const faroL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.06), materiales.faroLuz);
  faroL.position.set(-0.48, 0.38, 0.59);
  const faroR = faroL.clone();
  faroR.position.x = 0.48;

  // 4) Señal luminosa de taxi/exprés en el techo
  const letrero = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.2), materiales.alertaAmarillo);
  letrero.position.set(0, 0.94, 0.04);

  // 5) Cuatro ruedas con rines metálicos
  const wheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 12);
  const rimGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.16, 10);
  for (const wx of [-0.68, 0.68]) {
    for (const wz of [-0.36, 0.36]) {
      const rueda = new THREE.Mesh(wheelGeo, materiales.llantaNegra);
      rueda.rotation.z = Math.PI / 2;
      rueda.position.set(wx, 0.2, wz);
      const rin = new THREE.Mesh(rimGeo, materiales.acTapa);
      rin.rotation.z = Math.PI / 2;
      rin.position.set(wx, 0.2, wz);
      group.add(rueda, rin);
    }
  }

  group.add(chasis, cabina, cristal, faroL, faroR, letrero);
  return group;
}

function crearBus3D(materiales, colorHex = 0x0284c7) {
  const group = new THREE.Group();
  const matBus = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.34,
    metalness: 0.3,
  });

  // Carrocería principal del autobús
  const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.55, 4.4), matBus);
  cuerpo.position.y = 1.05;
  cuerpo.castShadow = true;
  cuerpo.receiveShadow = true;

  // Franja de ventanas panorámicas y parabrisas
  const ventanas = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.52, 4.15), materiales.vidrioVehiculo);
  ventanas.position.y = 1.32;

  // Techo blanco + 2 módulos de aire acondicionado
  const techo = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 4.3), materiales.acTapa);
  techo.position.y = 1.86;
  for (const az of [-1.0, 0.9]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.85), materiales.acGris);
    pod.position.set(0, 1.98, az);
    group.add(pod);
  }

  // Letrero LED frontal y faros
  const led = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.06), materiales.alertaAmarillo);
  led.position.set(0, 1.68, 2.21);
  for (const fx of [-0.55, 0.55]) {
    const faro = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.06), materiales.faroLuz);
    faro.position.set(fx, 0.52, 2.21);
    group.add(faro);
  }

  // 6 llantas con rines
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12);
  for (const wx of [-0.82, 0.82]) {
    for (const wz of [-1.4, 0.3, 1.45]) {
      const llanta = new THREE.Mesh(wheelGeo, materiales.llantaNegra);
      llanta.rotation.z = Math.PI / 2;
      llanta.position.set(wx, 0.32, wz);
      group.add(llanta);
    }
  }

  group.add(cuerpo, ventanas, techo, led);
  return group;
}

function crearAvion3D(materiales) {
  const group = new THREE.Group();
  // Fuselaje blanco + franja azul aérea
  const fuselaje = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 3.8, 14), materiales.avionBlanco);
  fuselaje.rotation.x = Math.PI / 2;
  fuselaje.position.y = 0.88;
  fuselaje.castShadow = true;

  const nariz = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.95, 14), materiales.avionBlanco);
  nariz.rotation.x = Math.PI / 2;
  nariz.position.set(0, 0.88, 2.35);

  const cabina = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.46), materiales.vidrioVehiculo);
  cabina.position.set(0, 1.06, 1.98);

  // Alas principales barridas + alerón de cola
  const alaPrincipal = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.09, 0.95), materiales.acTapa);
  alaPrincipal.position.set(0, 0.78, 0.15);
  alaPrincipal.castShadow = true;

  const colaVertical = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 0.75), materiales.avionAzul);
  colaVertical.position.set(0, 1.48, -1.65);
  colaVertical.castShadow = true;

  const colaHoriz = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.45), materiales.avionAzul);
  colaHoriz.position.set(0, 1.0, -1.72);

  // Turbinas gemelas bajo las alas
  const engineGeo = new THREE.CylinderGeometry(0.19, 0.17, 0.68, 12);
  for (const ex of [-1.05, 1.05]) {
    const turbina = new THREE.Mesh(engineGeo, materiales.metalOscuro);
    turbina.rotation.x = Math.PI / 2;
    turbina.position.set(ex, 0.58, 0.3);
    group.add(turbina);
  }

  // Tren de aterrizaje
  for (const [gx, gz] of [[0, 1.65], [-0.65, -0.1], [0.65, -0.1]]) {
    const pata = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.48, 8), materiales.metalOscuro);
    pata.position.set(gx, 0.36, gz);
    const rueda = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10), materiales.llantaNegra);
    rueda.rotation.z = Math.PI / 2;
    rueda.position.set(gx, 0.14, gz);
    group.add(pata, rueda);
  }

  group.add(fuselaje, nariz, cabina, alaPrincipal, colaVertical, colaHoriz);
  return group;
}

function crearDecoracionMundo(worldId, variantIdx, materiales) {
  if (worldId === 'ciudad') {
    return crearDecoracionAzoteaLateral(variantIdx % 3, materiales);
  }
  const group = new THREE.Group();
  if (worldId === 'desierto') {
    if (variantIdx % 2 === 0) {
      const colina = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 6.2, 7), materiales.rocaDesierto);
      colina.position.y = 3.1;
      const c = crearCactus3D(materiales, 2.3);
      c.position.y = 6.2;
      group.add(colina, c);
    } else {
      const mesa = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.3, 10.2, 7), materiales.rocaDesierto);
      mesa.position.y = 5.1;
      mesa.castShadow = true;
      const c2 = crearCactus3D(materiales, 1.55);
      c2.position.set(0.35, 10.2, 0);
      group.add(mesa, c2);
    }
  } else if (worldId === 'trenes') {
    const poste = new THREE.Mesh(new THREE.BoxGeometry(0.22, 10.6, 0.22), materiales.metalOscuro);
    poste.position.y = 5.3;
    poste.castShadow = true;
    const brazo = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.16), materiales.acTapa);
    brazo.position.set(0.8, 10.2, 0);
    const semaforo = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.3), materiales.metalOscuro);
    semaforo.position.set(0, 7.6, 0.28);
    const luzVerde = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), materiales.relojBorde);
    luzVerde.position.set(0, 7.82, 0.44);
    group.add(poste, brazo, semaforo, luzVerde);
  } else if (worldId === 'autopista') {
    if (variantIdx % 2 === 0) {
      const bus = crearBus3D(materiales, variantIdx % 3 === 0 ? 0xf59e0b : 0x0284c7);
      bus.scale.setScalar(1.48);
      group.add(bus);
    } else {
      const farola = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 13.4, 8), materiales.acTapa);
      farola.position.y = 6.7;
      const brazo = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 0.14), materiales.acTapa);
      brazo.position.set(0.65, 13.2, 0);
      const foco = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.32), materiales.faroLuz);
      foco.position.set(1.2, 13.06, 0);
      group.add(farola, brazo, foco);
    }
  } else if (worldId === 'aeropuerto') {
    // Aeropuerto: avión estacionado en plataforma o torre de control con radar
    if (variantIdx % 2 === 0) {
      const avion = crearAvion3D(materiales);
      avion.scale.setScalar(1.38);
      avion.rotation.y = variantIdx === 0 ? 0.35 : -0.35;
      group.add(avion);
    } else {
      const fuste = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 7.4, 10), materiales.avionBlanco);
      fuste.position.y = 3.7;
      fuste.castShadow = true;
      const cabina = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 0.78, 1.05, 10), materiales.vidrioVehiculo);
      cabina.position.y = 7.9;
      const techo = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.2, 10), materiales.avionAzul);
      techo.position.y = 8.52;
      const radar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.34, 0.16), materiales.alertaAmarillo);
      radar.position.y = 8.98;
      group.userData.radar = radar;
      group.add(fuste, cabina, techo, radar);
    }
  } else if (worldId === 'puerto') {
    // Puerto Marítimo: grúa portuaria naranja o faro costero con contenedores
    if (variantIdx % 2 === 0) {
      const torre = new THREE.Mesh(new THREE.BoxGeometry(1.1, 11.2, 1.1), materiales.tuboNaranja);
      torre.position.y = 5.6;
      torre.castShadow = true;
      const cabina = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.2, 1.7), materiales.alertaAmarillo);
      cabina.position.set(0, 10.6, 0);
      const pluma = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 0.55), materiales.tuboNaranja);
      pluma.position.set(1.3, 11.45, 0);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), materiales.metalOscuro);
      cable.position.set(3.1, 9.65, 0);
      const cont = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 2.4), materiales.contenedorAzul);
      cont.position.set(3.1, 7.4, 0);
      group.add(torre, cabina, pluma, cable, cont);
    } else {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.65, 3.4, 12), materiales.avionBlanco);
      base.position.y = 1.7;
      const franja1 = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.28, 3.0, 12), materiales.contenedorRojo);
      franja1.position.y = 4.9;
      const tope = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.05, 2.6, 12), materiales.avionBlanco);
      tope.position.y = 7.7;
      const linterna = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 12), materiales.faroLuz);
      linterna.position.y = 9.55;
      const cupula = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.9, 12), materiales.contenedorRojo);
      cupula.position.y = 10.55;
      group.add(base, franja1, tope, linterna, cupula);
    }
  } else if (worldId === 'nieve') {
    // Glaciar: pinos alpinos nevados o torre de teleférico con foco
    if (variantIdx % 2 === 0) {
      for (let k = 0; k < 2; k++) {
        const sub = new THREE.Group();
        const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 3.2, 8), materiales.maderaTanque);
        tronco.position.y = 1.6;
        const copa1 = new THREE.Mesh(new THREE.ConeGeometry(2.0, 3.8, 9), materiales.pinoVerde);
        copa1.position.y = 4.2;
        const copa2 = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.4, 9), materiales.pinoVerde);
        copa2.position.y = 6.4;
        const nieveTop = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.5, 9), materiales.nieveBlanca);
        nieveTop.position.y = 8.4;
        sub.add(tronco, copa1, copa2, nieveTop);
        sub.position.set(k === 0 ? -0.4 : 1.1, 0, k === 0 ? -0.9 : 1.1);
        sub.scale.setScalar(k === 0 ? 1.2 : 0.95);
        group.add(sub);
      }
    } else {
      const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 12.6, 8), materiales.metalOscuro);
      mastil.position.y = 6.3;
      mastil.castShadow = true;
      const viga = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.28, 0.35), materiales.hieloClaro);
      viga.position.set(0.4, 12.2, 0);
      const cabina = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.85, 1.9), materiales.contenedorRojo);
      cabina.position.set(1.6, 10.2, 0);
      const cristal = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.85, 1.55), materiales.vidrioVehiculo);
      cristal.position.set(1.6, 10.45, 0);
      group.add(mastil, viga, cabina, cristal);
    }
  } else {
    // Cyber Neón: obelisco holográfico con anillos luminosos o arco publicitario
    if (variantIdx % 2 === 0) {
      const pilar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 24.0, 1.15), materiales.cyberOscuro);
      pilar.position.y = 12.0;
      const bandaCian = new THREE.Mesh(new THREE.BoxGeometry(1.24, 22.0, 0.25), materiales.neonCian);
      bandaCian.position.y = 12.0;
      const aro1 = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.12, 8, 22), materiales.neonMagenta);
      aro1.rotation.x = Math.PI / 2;
      aro1.position.y = 21.5;
      const aro2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.1, 8, 20), materiales.neonCian);
      aro2.rotation.x = Math.PI / 2;
      aro2.position.y = 23.6;
      group.add(pilar, bandaCian, aro1, aro2);
    } else {
      const fuste = new THREE.Mesh(new THREE.BoxGeometry(0.95, 25.0, 0.95), materiales.cyberOscuro);
      fuste.position.y = 12.5;
      const pantalla = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 5.2), materiales.neonMagenta);
      pantalla.position.set(0, 24.8, 0);
      const marco = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.1, 5.5), materiales.neonCian);
      marco.position.set(0, 24.8, 0);
      marco.scale.set(0.65, 1, 1);
      group.add(fuste, marco, pantalla);
    }
  }
  return group;
}

function crearTexturaSombraContacto() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.65)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.25)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// 5. MODELO 3D COMPUESTO DEL REPARTIDOR (THREE.Group ARTICULADO)
// ============================================================================

function crearRepartidor() {
  const root = new THREE.Group(); // Pivote en la base (y = 0)
  const bodyPivot = new THREE.Group(); // Para inclinación, agachado y squash-stretch
  root.add(bodyPivot);

  // Materiales PBR diferenciados por rugosidad y metalicidad
  const matChaqueta = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.62,
    metalness: 0.06,
  });
  const matFranja = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.22,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.28,
  });
  const matPantalon = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.0,
  });
  const matPiel = new THREE.MeshStandardMaterial({
    color: 0xf1c27d,
    roughness: 0.68,
    metalness: 0.0,
  });
  const matPelo = new THREE.MeshStandardMaterial({
    color: 0x292524,
    roughness: 0.82,
    metalness: 0.04,
  });
  const matMochila = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.36,
    metalness: 0.12,
  });
  const matMochilaTapa = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.42,
    metalness: 0.14,
  });
  const matGorra = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.46,
    metalness: 0.1,
  });
  const matVisor = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.85,
    clearcoat: 1.0,
  });
  const matTenis = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.56,
    metalness: 0.08,
  });
  const matSuela = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.78,
    metalness: 0.0,
  });
  const matCinturon = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.25,
  });
  const matMetal = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.88,
  });
  const matOjoBlanco = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
  });
  const matPupila = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.18,
  });
  const matBoca = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    roughness: 0.65,
  });

  // 1) Torso anatómico esculpido (y = 0.98)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.98, 0);
  bodyPivot.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.195, 0.54, 14), matChaqueta);
  torsoMesh.scale.set(1.06, 1, 0.78);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Hombros atléticos redondeados
  const hombrosMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.36, 6, 10), matChaqueta);
  hombrosMesh.rotation.z = Math.PI / 2;
  hombrosMesh.position.set(0, 0.21, 0);
  hombrosMesh.scale.set(1, 1, 0.84);
  hombrosMesh.castShadow = true;
  torsoGroup.add(hombrosMesh);

  // Cuello alto de chaqueta deportiva
  const cuelloChaqueta = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.09, 12), matChaqueta);
  cuelloChaqueta.position.set(0, 0.29, 0);
  torsoGroup.add(cuelloChaqueta);

  // Franja reflectante en pecho + arnés de mochila sobre hombros
  const franjaPecho = new THREE.Mesh(new THREE.CylinderGeometry(0.236, 0.226, 0.08, 14), matFranja);
  franjaPecho.scale.set(1.07, 1, 0.8);
  franjaPecho.position.set(0, 0.06, 0);
  torsoGroup.add(franjaPecho);

  for (const sx of [-0.125, 0.125]) {
    const correa = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.44, 0.33), matCinturon);
    correa.position.set(sx, 0.06, 0.02);
    torsoGroup.add(correa);
  }

  // Cinturón con hebilla metálica y cadera
  const cinturon = new THREE.Mesh(new THREE.CylinderGeometry(0.208, 0.212, 0.075, 14), matCinturon);
  cinturon.scale.set(1.06, 1, 0.8);
  cinturon.position.set(0, -0.24, 0);
  torsoGroup.add(cinturon);

  const hebilla = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.045), matMetal);
  hebilla.position.set(0, -0.24, -0.175);
  torsoGroup.add(hebilla);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.195, 12, 10), matPantalon);
  pelvis.scale.set(1.1, 0.55, 0.82);
  pelvis.position.set(0, -0.3, 0);
  torsoGroup.add(pelvis);

  // Bufanda aerodinámica (personaje Turbo)
  const scarfGroup = new THREE.Group();
  scarfGroup.position.set(0, 0.28, 0.13);
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.038, 8, 16), matGorra);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.set(0, 0, -0.13);
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.38), matFranja);
  scarfTail.position.set(0.04, -0.02, 0.2);
  scarfGroup.add(scarfCollar, scarfTail);
  torsoGroup.add(scarfGroup);

  // 2) Mochila de repartidor esculpida + variantes por personaje
  const backpackGroup = new THREE.Group();
  backpackGroup.position.set(0, 0.04, 0.31);
  torsoGroup.add(backpackGroup);

  const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.32), matMochila);
  packBody.castShadow = true;
  packBody.receiveShadow = true;
  backpackGroup.add(packBody);

  const packTopRoll = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.2, 6, 10), matMochilaTapa);
  packTopRoll.rotation.z = Math.PI / 2;
  packTopRoll.position.set(0, 0.23, 0);
  packTopRoll.castShadow = true;
  backpackGroup.add(packTopRoll);

  const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), matMochilaTapa);
  packPocket.position.set(0, -0.1, 0.17);
  backpackGroup.add(packPocket);

  const packStripe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.075, 0.04), matFranja);
  packStripe.position.set(0, 0.07, 0.17);
  backpackGroup.add(packStripe);

  // Accesorios específicos de mochila por personaje
  const packRayo = new THREE.Group();
  const rayoEmblema = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), matFranja);
  rayoEmblema.scale.set(0.75, 1.25, 0.45);
  rayoEmblema.position.set(0, -0.09, 0.22);
  packRayo.add(rayoEmblema);
  backpackGroup.add(packRayo);

  const packNeon = new THREE.Group();
  const neonAntena = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.28, 8), matMetal);
  neonAntena.position.set(0.16, 0.4, -0.04);
  const neonTip = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), matFranja);
  neonTip.position.set(0.16, 0.54, -0.04);
  packNeon.add(neonAntena, neonTip);
  backpackGroup.add(packNeon);

  const packEco = new THREE.Group();
  const ecoCantimplora = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10), matMetal);
  ecoCantimplora.position.set(-0.26, -0.06, 0.02);
  const ecoTapa = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 8), matFranja);
  ecoTapa.position.set(-0.26, 0.07, 0.02);
  packEco.add(ecoCantimplora, ecoTapa);
  backpackGroup.add(packEco);

  const packTurbo = new THREE.Group();
  for (const tx of [-0.13, 0.13]) {
    const tobera = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.18, 10), matMetal);
    tobera.rotation.x = 0.25;
    tobera.position.set(tx, -0.22, 0.16);
    const nucleo = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), matFranja);
    nucleo.position.set(tx, -0.29, 0.18);
    packTurbo.add(tobera, nucleo);
  }
  backpackGroup.add(packTurbo);

  // 3) Cabeza humana estilizada, cuello, rostro expresivo y variantes por personaje
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.34, 0);
  torsoGroup.add(headGroup);

  const cuello = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.098, 0.14, 12), matPiel);
  cuello.position.set(0, 0.05, 0);
  headGroup.add(cuello);

  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 14), matPiel);
  cabeza.scale.set(0.95, 1.08, 0.98);
  cabeza.position.set(0, 0.22, 0);
  cabeza.castShadow = true;
  headGroup.add(cabeza);

  // Orejas y nariz
  for (const ex of [-0.19, 0.19]) {
    const oreja = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), matPiel);
    oreja.scale.set(0.65, 1.0, 0.8);
    oreja.position.set(ex, 0.21, 0.01);
    headGroup.add(oreja);
  }
  const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), matPiel);
  nariz.position.set(0, 0.2, -0.205);
  headGroup.add(nariz);

  // Ojos expresivos, cejas y sonrisa (frente hacia -Z)
  for (const ex of [-0.072, 0.072]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), matOjoBlanco);
    sclera.scale.set(1, 1.15, 0.65);
    sclera.position.set(ex, 0.24, -0.184);
    const pupila = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), matPupila);
    pupila.position.set(ex, 0.24, -0.198);
    const ceja = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.017, 0.022), matPelo);
    ceja.position.set(ex, 0.295, -0.188);
    ceja.rotation.z = ex < 0 ? 0.08 : -0.08;
    headGroup.add(sclera, pupila, ceja);
  }
  const sonrisa = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.011, 6, 12, Math.PI), matBoca);
  sonrisa.position.set(0, 0.155, -0.19);
  sonrisa.rotation.z = Math.PI;
  headGroup.add(sonrisa);

  // Variante A: Rayo (pelo corto + gorra deportiva con visera + gafas de sol)
  const headRayo = new THREE.Group();
  const rayoPeloBack = new THREE.Mesh(new THREE.SphereGeometry(0.206, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), matPelo);
  rayoPeloBack.position.set(0, 0.23, 0.02);
  rayoPeloBack.rotation.x = 0.28;
  const gorraCopa = new THREE.Mesh(new THREE.SphereGeometry(0.218, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), matGorra);
  gorraCopa.position.set(0, 0.24, 0);
  gorraCopa.castShadow = true;
  const gorraVisera = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.21, 0.034, 14, 1, false, Math.PI * 0.58, Math.PI * 0.84),
    matGorra
  );
  gorraVisera.position.set(0, 0.255, -0.1);
  gorraVisera.rotation.x = -0.14;
  gorraVisera.castShadow = true;
  const rayoGafas = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.05), matVisor);
  rayoGafas.position.set(0, 0.24, -0.195);
  headRayo.add(rayoPeloBack, gorraCopa, gorraVisera, rayoGafas);
  headGroup.add(headRayo);

  // Variante B: Neón (cabello bob violeta + coleta dinámica + visor cyber + auriculares)
  const headNeon = new THREE.Group();
  const neonHairTop = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), matPelo);
  neonHairTop.position.set(0, 0.235, 0.01);
  neonHairTop.rotation.x = 0.22;
  const ponytailGroup = new THREE.Group();
  ponytailGroup.position.set(0, 0.26, 0.2);
  const ponytailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.2, 6, 10), matPelo);
  ponytailMesh.position.set(0, -0.12, 0.06);
  ponytailMesh.rotation.x = 0.42;
  const hairBand = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 6, 12), matFranja);
  ponytailGroup.add(ponytailMesh, hairBand);
  const neonDiadema = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 8, 16, Math.PI), matGorra);
  neonDiadema.position.set(0, 0.23, 0);
  const neonVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.218, 0.218, 0.095, 16, 1, true, Math.PI * 0.65, Math.PI * 0.7), matVisor);
  neonVisor.position.set(0, 0.24, 0);
  headNeon.add(neonHairTop, ponytailGroup, neonDiadema, neonVisor);
  for (const ax of [-0.215, 0.215]) {
    const auricular = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.045, 12), matGorra);
    auricular.rotation.z = Math.PI / 2;
    auricular.position.set(ax, 0.22, 0.01);
    const aroLuz = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), matFranja);
    aroLuz.rotation.y = Math.PI / 2;
    aroLuz.position.set(ax + (ax < 0 ? -0.025 : 0.025), 0.22, 0.01);
    headNeon.add(auricular, aroLuz);
  }
  headGroup.add(headNeon);

  // Variante C: Eco (pelo rizado + bandana con cintas flotantes + gafas en la frente)
  const headEco = new THREE.Group();
  const ecoHairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.222, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), matPelo);
  ecoHairCrown.position.set(0, 0.245, 0.015);
  ecoHairCrown.rotation.x = 0.15;
  const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.072, 16), matMochila);
  bandana.position.set(0, 0.305, 0);
  const bandanaTailL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.18), matMochila);
  bandanaTailL.position.set(-0.04, 0.29, 0.25);
  bandanaTailL.rotation.y = -0.25;
  const bandanaTailR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.18), matMochila);
  bandanaTailR.position.set(0.04, 0.29, 0.25);
  bandanaTailR.rotation.y = 0.25;
  headEco.add(ecoHairCrown, bandana, bandanaTailL, bandanaTailR);
  for (const gx of [-0.065, 0.065]) {
    const lente = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.032, 12), matGorra);
    lente.rotation.x = Math.PI / 2;
    lente.position.set(gx, 0.335, -0.185);
    headEco.add(lente);
  }
  headGroup.add(headEco);

  // Variante D: Turbo (casco integral aerodinámico con alerón y visera deportiva)
  const headTurbo = new THREE.Group();
  const casco = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), matGorra);
  casco.scale.set(0.98, 1.04, 1.05);
  casco.position.set(0, 0.23, 0.01);
  casco.castShadow = true;
  const cascoFranja = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.42), matMochila);
  cascoFranja.position.set(0, 0.37, 0.02);
  const cascoAleron = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.16), matChaqueta);
  cascoAleron.position.set(0, 0.36, 0.23);
  cascoAleron.rotation.x = 0.35;
  const cascoVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.236, 0.236, 0.115, 16, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    matVisor
  );
  cascoVisor.position.set(0, 0.22, -0.01);
  headTurbo.add(casco, cascoFranja, cascoAleron, cascoVisor);
  headGroup.add(headTurbo);

  // 4) Brazos articulados de 2 segmentos (hombro -> codo -> antebrazo + guante)
  const crearBrazo = (lado) => {
    const hombro = new THREE.Group();
    hombro.position.set(lado * 0.315, 0.21, 0);

    const brazoSup = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.16, 6, 10), matChaqueta);
    brazoSup.position.set(0, -0.12, 0);
    brazoSup.castShadow = true;
    hombro.add(brazoSup);

    const codo = new THREE.Group();
    codo.position.set(0, -0.25, 0);
    hombro.add(codo);

    const antebrazo = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.15, 6, 10), matChaqueta);
    antebrazo.position.set(0, -0.11, 0);
    antebrazo.castShadow = true;

    const munequera = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.045, 10), matFranja);
    munequera.position.set(0, -0.19, 0);

    const mano = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), matPiel);
    mano.position.set(0, -0.245, 0);

    codo.add(antebrazo, munequera, mano);
    torsoGroup.add(hombro);
    return { hombro, codo };
  };
  const brazoL = crearBrazo(-1);
  const brazoR = crearBrazo(1);

  // 5) Piernas articuladas de 2 segmentos (cadera -> muslo -> rodilla -> pantorrilla -> tenis)
  const crearPierna = (lado) => {
    const cadera = new THREE.Group();
    cadera.position.set(lado * 0.145, 0.66, 0);

    const muslo = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.18, 6, 10), matPantalon);
    muslo.position.set(0, -0.14, 0);
    muslo.castShadow = true;
    cadera.add(muslo);

    const rodilla = new THREE.Group();
    rodilla.position.set(0, -0.3, 0);
    cadera.add(rodilla);

    const rodillera = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), matCinturon);
    rodillera.position.set(0, 0, -0.015);

    const pantorrilla = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.18, 6, 10), matPantalon);
    pantorrilla.position.set(0, -0.14, 0);
    pantorrilla.castShadow = true;

    // Tenis deportivo esculpido (suela al nivel y = -0.36 => total 0.66 - 0.30 - 0.36 = 0.00)
    const tenisUpper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.25), matTenis);
    tenisUpper.position.set(0, -0.285, -0.035);
    tenisUpper.castShadow = true;

    const tenisPunta = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), matTenis);
    tenisPunta.scale.set(1.0, 0.56, 1.0);
    tenisPunta.position.set(0, -0.295, -0.145);

    const suela = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.048, 0.32), matSuela);
    suela.position.set(0, -0.336, -0.055);

    rodilla.add(rodillera, pantorrilla, tenisUpper, tenisPunta, suela);
    bodyPivot.add(cadera);
    return { cadera, rodilla };
  };
  const piernaL = crearPierna(-1);
  const piernaR = crearPierna(1);

  return {
    root,
    bodyPivot,
    torsoGroup,
    headGroup,
    armL: brazoL.hombro,
    armR: brazoR.hombro,
    elbowL: brazoL.codo,
    elbowR: brazoR.codo,
    legL: piernaL.cadera,
    legR: piernaR.cadera,
    kneeL: piernaL.rodilla,
    kneeR: piernaR.rodilla,
    ponytailGroup,
    scarfGroup,
    bandanaTailL,
    bandanaTailR,
    headVariants: {
      rayo: headRayo,
      neon: headNeon,
      eco: headEco,
      fuego: headTurbo,
    },
    packVariants: {
      rayo: packRayo,
      neon: packNeon,
      eco: packEco,
      fuego: packTurbo,
    },
    mats: {
      matChaqueta,
      matPantalon,
      matPiel,
      matPelo,
      matFranja,
      matMochila,
      matMochilaTapa,
      matGorra,
      matTenis,
    },
  };
}

// ============================================================================
// 6. CONSTRUCTORES DE OBSTÁCULOS Y COLECCIONABLES COMPUESTOS
// ============================================================================

function crearObstaculoBajo(variantIdx, materiales) {
  const group = new THREE.Group();
  const variants = {};

  // 1) Ciudad: Aire acondicionado o muro de concreto
  const ciudadG = new THREE.Group();
  if (variantIdx % 2 === 0) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.15), materiales.metalOscuro);
    base.position.y = 0.06;
    const carcasa = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.84, 1.04), materiales.acGris);
    carcasa.position.y = 0.54;
    carcasa.castShadow = true;
    carcasa.receiveShadow = true;
    const rejilla = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), materiales.metalOscuro);
    rejilla.rotation.x = Math.PI / 2;
    rejilla.position.set(0, 0.54, 0.52);
    const aspa = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.04), materiales.alertaNaranja);
    aspa.position.set(0, 0.54, 0.56);
    group.userData.fan = aspa;
    const tapaSup = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 1.1), materiales.acTapa);
    tapaSup.position.y = 0.98;
    ciudadG.add(base, carcasa, rejilla, aspa, tapaSup);
  } else {
    const muro = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 0.85), materiales.muroConcreto);
    muro.position.y = 0.425;
    muro.castShadow = true;
    muro.receiveShadow = true;
    const remate = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.16, 0.92), materiales.alertaAmarillo);
    remate.position.y = 0.92;
    remate.castShadow = true;
    ciudadG.add(muro, remate);
  }
  variants.ciudad = ciudadG;

  // 2) Desierto: Cactus saguaro o rocas de cañón
  const desiertoG = variantIdx % 2 === 0
    ? crearCactus3D(materiales, 0.72)
    : crearRocasDesierto3D(materiales);
  desiertoG.visible = false;
  variants.desierto = desiertoG;

  // 3) Trenes: Unidad HVAC ferroviaria o cajas de carga sujetadas
  const trenesG = new THREE.Group();
  if (variantIdx % 2 === 0) {
    const cuerpo = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.68, 1.05), materiales.acTapa);
    cuerpo.position.y = 0.4;
    cuerpo.castShadow = true;
    const cubierta = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.2, 0.88), materiales.metalOscuro);
    cubierta.position.y = 0.84;
    trenesG.add(cuerpo, cubierta);
  } else {
    const caja1 = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.78, 0.95), materiales.maderaTanque);
    caja1.position.y = 0.39;
    caja1.castShadow = true;
    const cinta = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 0.98), materiales.alertaAmarillo);
    cinta.position.y = 0.78;
    trenesG.add(caja1, cinta);
  }
  trenesG.visible = false;
  variants.trenes = trenesG;

  // 4) Autopista (Buses y Autos): Auto deportivo / taxi o barrera vial
  const autopistaG = variantIdx % 3 === 2
    ? (() => {
        const g = new THREE.Group();
        const barrera = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.78, 0.56), materiales.tuboNaranja);
        barrera.position.y = 0.39;
        barrera.castShadow = true;
        const franja = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.18, 0.58), materiales.alertaAmarillo);
        franja.position.y = 0.58;
        g.add(barrera, franja);
        return g;
      })()
    : crearAuto3D(materiales, variantIdx % 2 === 0 ? 0xfacc15 : 0xef4444);
  autopistaG.visible = false;
  variants.autopista = autopistaG;

  // 5) Aeropuerto: Carro de equipaje con maletas coloridas
  const aeropuertoG = new THREE.Group();
  const plataforma = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 1.02), materiales.acGris);
  plataforma.position.y = 0.24;
  plataforma.castShadow = true;
  const maleta1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.78), materiales.avionAzul);
  maleta1.position.set(-0.32, 0.54, 0);
  maleta1.castShadow = true;
  const maleta2 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.58, 0.72), materiales.tuboNaranja);
  maleta2.position.set(0.36, 0.59, 0);
  maleta2.castShadow = true;
  const barra = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.35), materiales.alertaAmarillo);
  barra.position.set(0, 0.22, 0.62);
  for (const wx of [-0.62, 0.62]) {
    for (const wz of [-0.36, 0.36]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 10), materiales.llantaNegra);
      r.rotation.z = Math.PI / 2;
      r.position.set(wx, 0.14, wz);
      aeropuertoG.add(r);
    }
  }
  aeropuertoG.add(plataforma, maleta1, maleta2, barra);
  aeropuertoG.visible = false;
  variants.aeropuerto = aeropuertoG;

  // 6) Puerto Marítimo: Cajas de carga naviera o bolardo portuario con salvavidas
  const puertoG = new THREE.Group();
  if (variantIdx % 2 === 0) {
    const cajaBase = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.74, 1.0), materiales.maderaMuelle);
    cajaBase.position.y = 0.37;
    cajaBase.castShadow = true;
    const fleje = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 1.04), materiales.alertaAmarillo);
    fleje.position.y = 0.56;
    const tapa = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 0.86), materiales.contenedorRojo);
    tapa.position.y = 0.83;
    puertoG.add(cajaBase, fleje, tapa);
  } else {
    const bolardo = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.86, 12), materiales.metalOscuro);
    bolardo.position.y = 0.43;
    bolardo.castShadow = true;
    const corona = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.36, 0.18, 12), materiales.alertaAmarillo);
    corona.position.y = 0.88;
    const salvavidas = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.11, 10, 18), materiales.tuboNaranja);
    salvavidas.position.set(0, 0.48, 0.36);
    puertoG.add(bolardo, corona, salvavidas);
  }
  puertoG.visible = false;
  variants.puerto = puertoG;

  // 7) Glaciar: Cristales de hielo azules o barrera alpina de esquí
  const nieveG = new THREE.Group();
  if (variantIdx % 2 === 0) {
    const cristal1 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.02, 6), materiales.hieloClaro);
    cristal1.position.set(0, 0.51, 0);
    cristal1.castShadow = true;
    const cristal2 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.78, 6), materiales.hieloClaro);
    cristal2.position.set(-0.42, 0.39, 0.12);
    cristal2.rotation.z = 0.28;
    const cristal3 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.72, 6), materiales.nieveBlanca);
    cristal3.position.set(0.42, 0.36, -0.08);
    cristal3.rotation.z = -0.24;
    nieveG.add(cristal1, cristal2, cristal3);
  } else {
    const posteL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.88, 8), materiales.contenedorRojo);
    posteL.position.set(-0.68, 0.44, 0);
    const posteR = posteL.clone();
    posteR.position.x = 0.68;
    const tabla = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.38, 0.24), materiales.nieveBlanca);
    tabla.position.y = 0.64;
    tabla.castShadow = true;
    const franja = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 0.26), materiales.tuboNaranja);
    franja.position.y = 0.66;
    nieveG.add(posteL, posteR, tabla, franja);
  }
  nieveG.visible = false;
  variants.nieve = nieveG;

  // 8) Cyber Neón: Barrera de plasma magenta o dron interceptor cian
  const neonG = new THREE.Group();
  if (variantIdx % 2 === 0) {
    const baseCyber = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.26, 0.68), materiales.cyberOscuro);
    baseCyber.position.y = 0.13;
    const nucleo = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.52, 0.28), materiales.neonMagenta);
    nucleo.position.y = 0.56;
    const remate = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.12, 0.36), materiales.neonCian);
    remate.position.y = 0.88;
    neonG.add(baseCyber, nucleo, remate);
  } else {
    const cuerpo = new THREE.Mesh(new THREE.OctahedronGeometry(0.46, 0), materiales.cyberOscuro);
    cuerpo.position.y = 0.54;
    const anillo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 8, 20), materiales.neonCian);
    anillo.rotation.x = Math.PI / 2;
    anillo.position.y = 0.54;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.34), materiales.neonMagenta);
    visor.position.set(0, 0.56, 0.26);
    neonG.add(cuerpo, anillo, visor);
  }
  neonG.visible = false;
  variants.neon = neonG;

  group.add(ciudadG, desiertoG, trenesG, autopistaG, aeropuertoG, puertoG, nieveG, neonG);
  group.userData.variants = variants;
  group.userData.kind = 'low';
  group.userData.halfW = 0.78;
  group.userData.halfD = 0.52;
  group.userData.minY = 0;
  group.userData.maxY = 1.0;
  return group;
}

function crearObstaculoAlto(materiales) {
  // Pórtico aéreo temático por mundo (el jugador pasa deslizándose por debajo)
  const group = new THREE.Group();
  const variants = {};

  const crearMarcoBase = (matPoste, matViga, matAviso) => {
    const g = new THREE.Group();
    const pL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.24), matPoste);
    pL.position.set(-1.02, 1.175, 0);
    pL.castShadow = true;
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.24), matPoste);
    pR.position.set(1.02, 1.175, 0);
    pR.castShadow = true;
    const viga = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.56, 0.42), matViga);
    viga.position.set(0, 1.65, 0);
    viga.castShadow = true;
    const aviso = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.3, 0.12), matAviso);
    aviso.position.set(0, 1.28, 0.24);
    g.add(pL, pR, viga, aviso);
    return g;
  };

  // 1) Ciudad: Tubería naranja con bridas
  const ciudadG = new THREE.Group();
  const posteIzq = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.24), materiales.metalOscuro);
  posteIzq.position.set(-1.02, 1.175, 0);
  posteIzq.castShadow = true;
  const posteDer = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.24), materiales.metalOscuro);
  posteDer.position.set(1.02, 1.175, 0);
  posteDer.castShadow = true;
  const tuberia = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 2.25, 14), materiales.tuboNaranja);
  tuberia.rotation.z = Math.PI / 2;
  tuberia.position.set(0, 1.62, 0);
  tuberia.castShadow = true;
  const brida1 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14), materiales.metalOscuro);
  brida1.rotation.z = Math.PI / 2;
  brida1.position.set(-0.55, 1.62, 0);
  const brida2 = brida1.clone();
  brida2.position.set(0.55, 1.62, 0);
  const panelAviso = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 0.1), materiales.alertaAmarillo);
  panelAviso.position.set(0, 1.25, 0.38);
  ciudadG.add(posteIzq, posteDer, tuberia, brida1, brida2, panelAviso);
  variants.ciudad = ciudadG;

  // 2) Desierto: Arco de madera y letrero de ruta
  const desiertoG = crearMarcoBase(materiales.maderaTanque, materiales.maderaTanque, materiales.rocaDesierto);
  desiertoG.visible = false;
  variants.desierto = desiertoG;

  // 3) Trenes: Pórtico de catenaria eléctrica
  const trenesG = crearMarcoBase(materiales.acTapa, materiales.metalOscuro, materiales.alertaAmarillo);
  trenesG.visible = false;
  variants.trenes = trenesG;

  // 4) Autopista: Pórtico verde de peaje / autopista
  const autopistaG = crearMarcoBase(materiales.acTapa, materiales.cactusVerde, materiales.alertaAmarillo);
  autopistaG.visible = false;
  variants.autopista = autopistaG;

  // 5) Aeropuerto: Puente luminoso de embarque
  const aeropuertoG = crearMarcoBase(materiales.avionBlanco, materiales.avionAzul, materiales.entregaCian);
  aeropuertoG.visible = false;
  variants.aeropuerto = aeropuertoG;

  // 6) Puerto Marítimo: Viga de grúa de contenedores
  const puertoG = crearMarcoBase(materiales.metalOscuro, materiales.tuboNaranja, materiales.alertaAmarillo);
  puertoG.visible = false;
  variants.puerto = puertoG;

  // 7) Glaciar: Arco alpino de madera y hielo
  const nieveG = crearMarcoBase(materiales.maderaMuelle, materiales.hieloClaro, materiales.nieveBlanca);
  nieveG.visible = false;
  variants.nieve = nieveG;

  // 8) Cyber Neón: Portal láser holográfico
  const neonG = crearMarcoBase(materiales.cyberOscuro, materiales.neonMagenta, materiales.neonCian);
  neonG.visible = false;
  variants.neon = neonG;

  group.add(ciudadG, desiertoG, trenesG, autopistaG, aeropuertoG, puertoG, nieveG, neonG);
  group.userData.variants = variants;
  group.userData.kind = 'high';
  group.userData.halfW = 0.85;
  group.userData.halfD = 0.42;
  group.userData.minY = 1.06; // Permite pasar agachado (hitbox agachado <= 0.78)
  group.userData.maxY = 2.45;
  return group;
}

function crearRelojVerde(materiales) {
  const group = new THREE.Group();

  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 10, 22), materiales.relojBorde);
  const esfera = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.1, 18), materiales.relojEsfera);
  esfera.rotation.x = Math.PI / 2;

  const manecilla1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.14), materiales.blancoBrillante);
  manecilla1.position.set(0, 0.08, 0);
  const manecilla2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.14), materiales.blancoBrillante);
  manecilla2.position.set(0.06, 0, 0);

  const corona = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 10), materiales.oroBrillante);
  corona.position.set(0, 0.52, 0);

  group.add(aro, esfera, manecilla1, manecilla2, corona);
  group.userData.kind = 'clock';
  group.userData.collected = false;
  return group;
}

function crearZonaEntrega(materiales) {
  const group = new THREE.Group();

  // Aro luminoso vertical que el jugador atraviesa
  const aroExterior = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.1, 12, 28), materiales.entregaAro);
  aroExterior.position.y = 1.28;

  const aroInterior = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.04, 8, 24), materiales.entregaCian);
  aroInterior.position.y = 1.28;

  // Plataforma / marca de aterrizaje en la azotea (con polygonOffset para evitar z-fighting)
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.65, 1.05, 24), materiales.entregaPad);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.03;

  // Paquete flotante en el centro del aro
  const paquete = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), materiales.oroBrillante);
  paquete.position.y = 1.28;
  group.userData.parcel = paquete;

  group.add(aroExterior, aroInterior, pad, paquete);
  group.userData.kind = 'delivery';
  group.userData.collected = false;
  return group;
}

function crearPowerUp(tipo, materiales) {
  const group = new THREE.Group();

  if (tipo === 'shield') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), materiales.escudoCore);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 10, 24), materiales.escudoAro);
    ring.rotation.x = Math.PI / 3;
    group.add(core, ring);
    group.userData.core = core;
    group.userData.ring = ring;
  } else {
    const magnetGroup = new THREE.Group();
    const arco = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.085, 10, 18, Math.PI),
      materiales.imanRojo
    );
    arco.position.y = 0.04;
    const poloL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), materiales.imanPolo);
    poloL.position.set(-0.28, -0.05, 0);
    const poloR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.16), materiales.imanPolo);
    poloR.position.set(0.28, -0.05, 0);
    magnetGroup.add(arco, poloL, poloR);
    magnetGroup.rotation.z = Math.PI;

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 10, 24), materiales.imanAro);
    ring.rotation.x = Math.PI / 2.6;
    group.add(magnetGroup, ring);
    group.userData.core = magnetGroup;
    group.userData.ring = ring;
  }

  group.userData.kind = 'powerup';
  group.userData.type = tipo;
  group.userData.collected = false;
  group.userData.baseY = 1.08;
  return group;
}

// ============================================================================
// 7. CLASE PRINCIPAL DEL JUEGO (Escena, Pool, Físicas, Entradas, Loop)
// ============================================================================

class RepartidorGame {
  constructor() {
    this.audio = new AudioFX();
    this.estado = ESTADOS.INICIO;
    this.highScore = Number(leerStorage(STORAGE_HIGHSCORE_KEY, '0')) || 0;
    this.ranking = this.cargarRanking();
    this.playerName = leerStorage(STORAGE_PLAYER_KEY, '');
    const savedAvatar = leerStorage(STORAGE_AVATAR_KEY, 'rayo');
    this.avatarId = AVATARES[savedAvatar] ? savedAvatar : 'rayo';
    const savedWorld = leerStorage(STORAGE_WORLD_KEY, 'tour');
    this.selectedWorldMode = savedWorld === 'tour' || MUNDOS[savedWorld] ? savedWorld : 'tour';
    const savedDifficulty = leerStorage(STORAGE_DIFFICULTY_KEY, 'normal');
    this.difficultyId = DIFICULTADES[savedDifficulty] ? savedDifficulty : 'normal';
    this.level = 1;
    this.currentWorldId = this.selectedWorldMode === 'tour' ? 'ciudad' : this.selectedWorldMode;

    // Vectores temporales reutilizables (cero GC en el loop)
    this._vecA = new THREE.Vector3();
    this._vecB = new THREE.Vector3();

    this.initRenderer();
    this.initScene();
    this.initMaterials();
    this.initPlayer();
    this.initPools();
    this.initInput();

    if (dom.inputPlayerName) {
      dom.inputPlayerName.value = this.playerName;
    }
    this.aplicarAvatar(this.avatarId);
    this.seleccionarMundoModo(this.selectedWorldMode, true);
    this.seleccionarDificultad(this.difficultyId, true);
    this.actualizarHighscoreUI();

    this.resetGameState();
    this.onResize();

    this.online = {
      mode: 'offline',
      peer: null,
      roomCode: '',
      status: 'idle',
      worldMode: this.selectedWorldMode,
      difficultyId: this.difficultyId,
      players: [],
      connections: new Map(),
      hostConn: null,
      screenStream: null,
      screenCall: null,
      screenCalls: new Map(),
      screenVideos: new Map(),
      myId: '',
      myTeam: 1,
      selectedJoinTeam: 1,
      elimLog: [],
      chatLog: [],
      seenChatIds: new Set(),
      winnerText: '',
      lastRunSummary: null,
      progressAccum: 0,
      syncTimerId: 0,
      countdownTimers: [],
      joinTimeoutId: 0,
    };
    this.initOnlineUI();

    this.clock = new THREE.Clock();
    this.frameId = 0;
    this.startLoop();

    // Si la URL incluye ?sala=CODIGO, abrir el diálogo para unirse con el código precargado
    try {
      const params = new URLSearchParams(window.location.search);
      const codeParam = String(params.get('sala') || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8);
      if (codeParam.length >= 4) {
        this.abrirUnirseSala(codeParam);
      }
    } catch {
      // Ignorar URLs inválidas
    }
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: dom.canvas,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.skyTextures = {};
    for (const key of ORDEN_MUNDOS) {
      this.skyTextures[key] = crearTexturaCieloDegradado(MUNDOS[key].sky);
    }
    this.scene.background = this.skyTextures.ciudad;
    this.scene.fog = new THREE.Fog(MUNDOS.ciudad.fog, 44, 132);

    // Entorno PBR procedural obligatorio (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.position.set(0, 5.2, 8.8);

    // Iluminación equilibrada cálida/fría
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x3b2f4a, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    this.sunLight.position.set(14, 24, 12);
    this.sunLight.castShadow = !isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    const d = 18;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-12, 8, -14);
    this.scene.add(rimLight);

    this.initWeatherSystem();
  }

  initWeatherSystem() {
    this.weatherId = 'despejado';
    this.weatherTimer = 11.0;
    this.adverseWeatherTime = 0;
    this.lightningTimer = 4.0;
    this.flashAlpha = 0;
    this.weatherFogNear = 44;
    this.weatherFogFar = 132;
    this.weatherSunMult = 1.0;
    this.weatherHemiMult = 1.0;
    this.weatherRainOpacity = 0;
    this.weatherMistAlpha = 0;

    this._baseFogColor = new THREE.Color(MUNDOS.ciudad.fog);
    this._tintFogColor = new THREE.Color(0xffffff);
    this._curFogColor = new THREE.Color(MUNDOS.ciudad.fog);
    this._targetFogColor = new THREE.Color(MUNDOS.ciudad.fog);
    this._weatherDummy = new THREE.Object3D();

    this.rainCount = 220;
    const rainGeo = new THREE.BoxGeometry(0.034, 0.95, 0.034);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, this.rainMat, this.rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    this.scene.add(this.rainMesh);

    this.rainDrops = [];
    for (let i = 0; i < this.rainCount; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 28,
        y: Math.random() * 16,
        z: -Math.random() * 38 + 8,
        speed: 22 + Math.random() * 12,
        scale: 0.75 + Math.random() * 0.55,
      });
    }
  }

  initMaterials() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.azoteaBaseMaps = crearTexturaAzotea(maxAniso);

    // Estilos arquitectónicos realistas (ladrillo urbano, cristal corporativo, concreto, etc.)
    const estilos = [
      { pared: '#475569', losa: '#64748b', vidrioOscuro: '#1e3a5f', vidrioTinte: '#38bdf8', cristalDominante: false, semilla: 1 },
      { pared: '#7c3a26', losa: '#9a8478', vidrioOscuro: '#1e293b', vidrioTinte: '#7dd3fc', cristalDominante: false, semilla: 3 },
      { pared: '#243b55', losa: '#475569', vidrioOscuro: '#1b4965', vidrioTinte: '#67e8f9', cristalDominante: true, semilla: 5 },
      { pared: '#6b645c', losa: '#948d84', vidrioOscuro: '#273549', vidrioTinte: '#93c5fd', cristalDominante: false, semilla: 7 },
      { pared: '#2c303a', losa: '#525866', vidrioOscuro: '#172554', vidrioTinte: '#7dd3fc', cristalDominante: true, semilla: 11 },
    ];

    this.buildingTextureSets = estilos.map((e) => crearTexturaFachadaRealista(e, maxAniso));

    this.parapetMaterial = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.78,
      metalness: 0.08,
    });

    this.copingMaterial = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.42,
      metalness: 0.55,
    });

    this.edgeWarnMaterial = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.45,
      metalness: 0.1,
    });

    this.propMaterials = {
      metalOscuro: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.72 }),
      acGris: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.52, metalness: 0.35 }),
      acTapa: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.48, metalness: 0.25 }),
      concretoClaro: new THREE.MeshStandardMaterial({ color: 0x7c8798, roughness: 0.85, metalness: 0.05 }),
      maderaTanque: new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.86, metalness: 0.02 }),
      cactusVerde: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.82, metalness: 0.02 }),
      rocaDesierto: new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.9, metalness: 0.04 }),
      llantaNegra: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.05 }),
      vidrioVehiculo: new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        roughness: 0.1,
        metalness: 0.82,
        clearcoat: 1.0,
      }),
      faroLuz: new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfde047,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
      avionBlanco: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.2 }),
      avionAzul: new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.25 }),
      balizaRoja: new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.2,
        metalness: 0.1,
        emissive: 0xef4444,
        emissiveIntensity: 1.4,
      }),
      muroConcreto: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.04 }),
      tuboNaranja: new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.36, metalness: 0.45 }),
      alertaAmarillo: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.4,
        metalness: 0.1,
        emissive: 0x854d0e,
        emissiveIntensity: 0.25,
      }),
      alertaNaranja: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4, metalness: 0.2 }),
      relojBorde: new THREE.MeshStandardMaterial({
        color: 0x10b981,
        roughness: 0.28,
        metalness: 0.55,
        emissive: 0x059669,
        emissiveIntensity: 0.45,
      }),
      relojEsfera: new THREE.MeshStandardMaterial({
        color: 0xecfdf5,
        roughness: 0.3,
        metalness: 0.1,
        emissive: 0x34d399,
        emissiveIntensity: 0.25,
      }),
      blancoBrillante: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.2 }),
      oroBrillante: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.22,
        metalness: 0.75,
        emissive: 0xca8a04,
        emissiveIntensity: 0.35,
      }),
      entregaAro: new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.2,
        metalness: 0.6,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.65,
      }),
      entregaCian: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.2,
        metalness: 0.5,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.75,
      }),
      entregaPad: new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      escudoCore: new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        roughness: 0.15,
        metalness: 0.35,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.85,
      }),
      escudoAro: new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        roughness: 0.2,
        metalness: 0.5,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.7,
      }),
      imanRojo: new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.25,
        metalness: 0.3,
        emissive: 0xb91c1c,
        emissiveIntensity: 0.45,
      }),
      imanPolo: new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.25,
        metalness: 0.65,
        emissive: 0x94a3b8,
        emissiveIntensity: 0.2,
      }),
      imanAro: new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        roughness: 0.2,
        metalness: 0.45,
        emissive: 0xc026d3,
        emissiveIntensity: 0.8,
      }),
      contenedorRojo: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.28 }),
      contenedorAzul: new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45, metalness: 0.3 }),
      maderaMuelle: new THREE.MeshStandardMaterial({ color: 0x92582c, roughness: 0.85, metalness: 0.04 }),
      hieloClaro: new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        roughness: 0.18,
        metalness: 0.15,
        emissive: 0x0284c7,
        emissiveIntensity: 0.22,
      }),
      nieveBlanca: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82, metalness: 0.02 }),
      pinoVerde: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.86, metalness: 0.02 }),
      cyberOscuro: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.32, metalness: 0.65 }),
      neonCian: new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        roughness: 0.2,
        metalness: 0.4,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.0,
      }),
      neonMagenta: new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        roughness: 0.2,
        metalness: 0.4,
        emissive: 0xc026d3,
        emissiveIntensity: 1.0,
      }),
    };

    // Texturas temáticas para Desierto, Trenes, Autopista, Aeropuerto, Puerto, Glaciar y Cyber Neón
    this.worldTextureSets = {
      desierto: crearTexturasMundoLateralYSuelo('desierto', maxAniso),
      trenes: crearTexturasMundoLateralYSuelo('trenes', maxAniso),
      autopista: crearTexturasMundoLateralYSuelo('autopista', maxAniso),
      aeropuerto: crearTexturasMundoLateralYSuelo('aeropuerto', maxAniso),
      puerto: crearTexturasMundoLateralYSuelo('puerto', maxAniso),
      nieve: crearTexturasMundoLateralYSuelo('nieve', maxAniso),
      neon: crearTexturasMundoLateralYSuelo('neon', maxAniso),
    };

    // Horizontes 3D completamente independientes por cada mundo
    this.initHorizons(maxAniso);

    // Suelo profundo (avenida / arena / vías férreas / autopista / pista)
    this.streetPlaneMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.92,
      metalness: 0.06,
    });
    this.streetPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 280),
      this.streetPlaneMat
    );
    this.streetPlane.rotation.x = -Math.PI / 2;
    this.streetPlane.position.y = -36;
    this.scene.add(this.streetPlane);
  }

  initHorizons(maxAniso) {
    this._horizonDummy = new THREE.Object3D();
    this.horizonGroups = {};
    this.horizonTracks = {};

    const registrarTrack = (worldId, mesh, items, span, applyFn) => {
      this.horizonGroups[worldId].add(mesh);
      this.horizonTracks[worldId].push({ mesh, items, span, applyFn });
    };

    for (const wId of ORDEN_MUNDOS) {
      const grp = new THREE.Group();
      grp.visible = wId === 'ciudad';
      this.scene.add(grp);
      this.horizonGroups[wId] = grp;
      this.horizonTracks[wId] = [];
    }

    // ------------------------------------------------------------------------
    // 1) MUNDO CIUDAD: Rascacielos iluminados + cuartos de máquinas
    // ------------------------------------------------------------------------
    const skyTex = crearTexturaHorizonte(maxAniso);
    skyTex.map.repeat.set(2, 4);
    skyTex.emissiveMap.repeat.set(2, 4);

    const bgSkyMat = new THREE.MeshStandardMaterial({
      map: skyTex.map,
      emissive: 0xffffff,
      emissiveMap: skyTex.emissiveMap,
      emissiveIntensity: 0.55,
      roughness: 0.65,
      metalness: 0.25,
    });
    const bgPentMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.8,
      metalness: 0.3,
    });

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cityCount = 52;
    const cityTowers = new THREE.InstancedMesh(boxGeo, bgSkyMat, cityCount);
    const cityPents = new THREE.InstancedMesh(boxGeo, bgPentMat, cityCount);
    cityTowers.frustumCulled = false;
    cityPents.frustumCulled = false;

    const cityItems = [];
    for (let i = 0; i < cityCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tier = i % 4;
      const x = side * (14.5 + tier * 7.8 + ((i * 13) % 5));
      const w = 7.5 + (i % 4) * 2.6;
      const h = 40 + (i % 7) * 8.5;
      const d = 8.5 + (i % 3) * 4.2;
      const z = -Math.floor(i / 2) * 9.5 + 18;
      cityItems.push({ x, w, h, d, z, z0: z });
    }
    registrarTrack('ciudad', cityTowers, cityItems, 247, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.5 - 38, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.updateMatrix();
      cityTowers.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('ciudad', cityPents, cityItems, 247, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h - 38 + 1.4, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.w * 0.52, 2.8, it.d * 0.52);
      dummy.updateMatrix();
      cityPents.setMatrixAt(idx, dummy.matrix);
    });

    // ------------------------------------------------------------------------
    // 2) MUNDO DESIERTO: Mesetas de arenisca, dunas doradas y cactus saguaro
    // ------------------------------------------------------------------------
    const mesaGeo = new THREE.CylinderGeometry(0.68, 1.0, 1, 7);
    const mesaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.02 });
    const mesaCount = 34;
    const desertMesas = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaCount);
    desertMesas.frustumCulled = false;
    const mesaPalette = [0xc2410c, 0xb45309, 0x9a3412, 0xd97706];
    const mesaItems = [];
    const colTmp = new THREE.Color();
    for (let i = 0; i < mesaCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (17 + (i % 4) * 9.5 + ((i * 7) % 5));
      const w = 10 + (i % 4) * 3.4;
      const h = 11 + (i % 5) * 4.2;
      const d = 10 + (i % 3) * 3.8;
      const z = -Math.floor(i / 2) * 14.5 + 16;
      mesaItems.push({ x, w, h, d, z, z0: z, rotY: (i * 0.6) % Math.PI });
      colTmp.setHex(mesaPalette[i % mesaPalette.length]);
      desertMesas.setColorAt(i, colTmp);
    }
    if (desertMesas.instanceColor) desertMesas.instanceColor.needsUpdate = true;
    registrarTrack('desierto', desertMesas, mesaItems, 246.5, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.5 - 12.5, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.updateMatrix();
      desertMesas.setMatrixAt(idx, dummy.matrix);
    });

    const dunaGeo = new THREE.SphereGeometry(1, 14, 10);
    const dunaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0 });
    const dunaCount = 32;
    const desertDunes = new THREE.InstancedMesh(dunaGeo, dunaMat, dunaCount);
    desertDunes.frustumCulled = false;
    const dunaPalette = [0xd97706, 0xeab308, 0xf59e0b, 0xca8a04];
    const dunaItems = [];
    for (let i = 0; i < dunaCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (13 + (i % 5) * 8.5);
      const w = 14 + (i % 4) * 3.6;
      const h = 3.2 + (i % 4) * 1.1;
      const d = 15 + (i % 3) * 4.0;
      const z = -Math.floor(i / 2) * 15.2 + 18;
      dunaItems.push({ x, w, h, d, z, z0: z, rotY: (i * 0.4) % 1.2 });
      colTmp.setHex(dunaPalette[i % dunaPalette.length]);
      desertDunes.setColorAt(i, colTmp);
    }
    if (desertDunes.instanceColor) desertDunes.instanceColor.needsUpdate = true;
    registrarTrack('desierto', desertDunes, dunaItems, 243.2, (it, idx, dummy) => {
      dummy.position.set(it.x, -12.8 + it.h * 0.25, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.updateMatrix();
      desertDunes.setMatrixAt(idx, dummy.matrix);
    });

    const saguaroGeo = new THREE.CylinderGeometry(0.36, 0.44, 1, 8);
    const desertCactusMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85, metalness: 0.0 });
    const cactusCount = 30;
    const desertCacti = new THREE.InstancedMesh(saguaroGeo, desertCactusMat, cactusCount);
    const desertCactiArms = new THREE.InstancedMesh(boxGeo, desertCactusMat, cactusCount);
    desertCacti.frustumCulled = false;
    desertCactiArms.frustumCulled = false;
    const cactusItems = [];
    for (let i = 0; i < cactusCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (11.5 + (i % 4) * 5.2);
      const h = 4.2 + (i % 4) * 1.1;
      const z = -Math.floor(i / 2) * 16 + 14;
      cactusItems.push({ x, h, z, z0: z, side });
    }
    registrarTrack('desierto', desertCacti, cactusItems, 240, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.5 - 12.5, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, it.h, 1);
      dummy.updateMatrix();
      desertCacti.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('desierto', desertCactiArms, cactusItems, 240, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.56 - 12.5, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(2.3, 0.52, 0.52);
      dummy.updateMatrix();
      desertCactiArms.setMatrixAt(idx, dummy.matrix);
    });

    // ------------------------------------------------------------------------
    // 3) MUNDO TRENES: Trenes paralelos, pórticos de catenaria y colinas
    // ------------------------------------------------------------------------
    const trainSideMat = new THREE.MeshStandardMaterial({
      map: this.worldTextureSets.trenes.sideMap,
      roughness: 0.45,
      metalness: 0.35,
    });
    const trainCount = 28;
    const bgTrains = new THREE.InstancedMesh(boxGeo, trainSideMat, trainCount);
    bgTrains.frustumCulled = false;
    const trainItems = [];
    for (let i = 0; i < trainCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = i % 4 < 2 ? 14.5 : 23.5;
      const z = -Math.floor(i / 2) * 18.5 + 16;
      trainItems.push({ x: side * lane, z, z0: z });
    }
    registrarTrack('trenes', bgTrains, trainItems, 259, (it, idx, dummy) => {
      dummy.position.set(it.x, -4.9, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(3.4, 3.4, 15.8);
      dummy.updateMatrix();
      bgTrains.setMatrixAt(idx, dummy.matrix);
    });

    const catenaryMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
    const gantryCount = 24;
    const gantryPosts = new THREE.InstancedMesh(boxGeo, catenaryMat, gantryCount * 2);
    const gantryBeams = new THREE.InstancedMesh(boxGeo, catenaryMat, gantryCount);
    gantryPosts.frustumCulled = false;
    gantryBeams.frustumCulled = false;
    const gantryItems = [];
    for (let i = 0; i < gantryCount; i++) {
      const z = -i * 11.0 + 18;
      gantryItems.push({ z, z0: z });
    }
    registrarTrack('trenes', gantryPosts, gantryItems, 264, (it, idx, dummy) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.38, 12.2, 0.38);
      dummy.position.set(-10.2, -1.1, it.z);
      dummy.updateMatrix();
      gantryPosts.setMatrixAt(idx * 2, dummy.matrix);
      dummy.position.set(10.2, -1.1, it.z);
      dummy.updateMatrix();
      gantryPosts.setMatrixAt(idx * 2 + 1, dummy.matrix);
    });
    registrarTrack('trenes', gantryBeams, gantryItems, 264, (it, idx, dummy) => {
      dummy.position.set(0, 4.9, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(20.8, 0.34, 0.34);
      dummy.updateMatrix();
      gantryBeams.setMatrixAt(idx, dummy.matrix);
    });

    const hillGeo = new THREE.ConeGeometry(1, 1, 6);
    const hillMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.04 });
    const trainHillsCount = 24;
    const trainHills = new THREE.InstancedMesh(hillGeo, hillMat, trainHillsCount);
    trainHills.frustumCulled = false;
    const trainHillItems = [];
    const trainHillPal = [0x334155, 0x475569, 0x1e293b];
    for (let i = 0; i < trainHillsCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (36 + (i % 3) * 11);
      const r = 18 + (i % 4) * 4;
      const h = 16 + (i % 5) * 3.5;
      const z = -Math.floor(i / 2) * 21 + 14;
      trainHillItems.push({ x, r, h, z, z0: z, rotY: i * 0.5 });
      colTmp.setHex(trainHillPal[i % trainHillPal.length]);
      trainHills.setColorAt(i, colTmp);
    }
    if (trainHills.instanceColor) trainHills.instanceColor.needsUpdate = true;
    registrarTrack('trenes', trainHills, trainHillItems, 252, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.5 - 7.4, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.r, it.h, it.r);
      dummy.updateMatrix();
      trainHills.setMatrixAt(idx, dummy.matrix);
    });

    // ------------------------------------------------------------------------
    // 4) MUNDO AUTOPISTA (BUSES/AUTOS): Flota de buses/autos, farolas y colinas
    // ------------------------------------------------------------------------
    const busSideMat = new THREE.MeshStandardMaterial({
      map: this.worldTextureSets.autopista.sideMap,
      roughness: 0.35,
      metalness: 0.25,
    });
    const bgBusCount = 22;
    const bgBuses = new THREE.InstancedMesh(boxGeo, busSideMat, bgBusCount);
    bgBuses.frustumCulled = false;
    const bgBusItems = [];
    for (let i = 0; i < bgBusCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = i % 4 < 2 ? 13.5 : 23.5;
      const z = -Math.floor(i / 2) * 23 + 18;
      bgBusItems.push({ x: side * lane, z, z0: z });
    }
    registrarTrack('autopista', bgBuses, bgBusItems, 253, (it, idx, dummy) => {
      dummy.position.set(it.x, -9.0, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(2.9, 3.0, 8.8);
      dummy.updateMatrix();
      bgBuses.setMatrixAt(idx, dummy.matrix);
    });

    const carBgMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.42 });
    const bgCarCount = 34;
    const bgCars = new THREE.InstancedMesh(boxGeo, carBgMat, bgCarCount);
    bgCars.frustumCulled = false;
    const carPal = [0xef4444, 0xfacc15, 0x3b82f6, 0xf8fafc, 0xf97316, 0x10b981];
    const bgCarItems = [];
    for (let i = 0; i < bgCarCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const lane = 11 + (i % 4) * 5.2;
      const z = -Math.floor(i / 2) * 14.5 + 12;
      bgCarItems.push({ x: side * lane, z, z0: z });
      colTmp.setHex(carPal[i % carPal.length]);
      bgCars.setColorAt(i, colTmp);
    }
    if (bgCars.instanceColor) bgCars.instanceColor.needsUpdate = true;
    registrarTrack('autopista', bgCars, bgCarItems, 246.5, (it, idx, dummy) => {
      dummy.position.set(it.x, -9.75, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(2.1, 1.45, 4.3);
      dummy.updateMatrix();
      bgCars.setMatrixAt(idx, dummy.matrix);
    });

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.55 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfde047,
      emissiveIntensity: 1.0,
    });
    const signMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
    const poleCount = 26;
    const hwPoles = new THREE.InstancedMesh(boxGeo, poleMat, poleCount);
    const hwLamps = new THREE.InstancedMesh(boxGeo, lampMat, poleCount);
    const hwSigns = new THREE.InstancedMesh(boxGeo, signMat, 8);
    hwPoles.frustumCulled = false;
    hwLamps.frustumCulled = false;
    hwSigns.frustumCulled = false;
    const hwPoleItems = [];
    for (let i = 0; i < poleCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -Math.floor(i / 2) * 19 + 16;
      hwPoleItems.push({ x: side * 10.6, side, z, z0: z });
    }
    const hwSignItems = [];
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -i * 32 + 12;
      hwSignItems.push({ x: side * 13.5, z, z0: z });
    }
    registrarTrack('autopista', hwPoles, hwPoleItems, 247, (it, idx, dummy) => {
      dummy.position.set(it.x, -4.0, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.28, 13.0, 0.28);
      dummy.updateMatrix();
      hwPoles.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('autopista', hwLamps, hwPoleItems, 247, (it, idx, dummy) => {
      dummy.position.set(it.x - it.side * 0.8, 2.35, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.6, 0.22, 0.45);
      dummy.updateMatrix();
      hwLamps.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('autopista', hwSigns, hwSignItems, 256, (it, idx, dummy) => {
      dummy.position.set(it.x, -1.8, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(5.4, 2.2, 0.32);
      dummy.updateMatrix();
      hwSigns.setMatrixAt(idx, dummy.matrix);
    });

    const hwHillsCount = 20;
    const hwHills = new THREE.InstancedMesh(dunaGeo, hillMat, hwHillsCount);
    hwHills.frustumCulled = false;
    const hwHillPal = [0x3f6212, 0x365314, 0x4d7c0f];
    const hwHillItems = [];
    for (let i = 0; i < hwHillsCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (42 + (i % 3) * 10);
      const z = -Math.floor(i / 2) * 25 + 16;
      hwHillItems.push({ x, w: 22 + (i % 3) * 5, h: 7 + (i % 4) * 2.5, d: 24, z, z0: z });
      colTmp.setHex(hwHillPal[i % hwHillPal.length]);
      hwHills.setColorAt(i, colTmp);
    }
    if (hwHills.instanceColor) hwHills.instanceColor.needsUpdate = true;
    registrarTrack('autopista', hwHills, hwHillItems, 250, (it, idx, dummy) => {
      dummy.position.set(it.x, -10.8 + it.h * 0.25, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.updateMatrix();
      hwHills.setMatrixAt(idx, dummy.matrix);
    });

    // ------------------------------------------------------------------------
    // 5) MUNDO AEROPUERTO: Hangares curvos, terminales bajas y flota de aviones
    // ------------------------------------------------------------------------
    const hangarGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false, -Math.PI * 0.5, Math.PI);
    hangarGeo.rotateX(-Math.PI * 0.5);
    const hangarMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.45 });
    const hangarCount = 16;
    const bgHangars = new THREE.InstancedMesh(hangarGeo, hangarMat, hangarCount);
    bgHangars.frustumCulled = false;
    const hangarItems = [];
    for (let i = 0; i < hangarCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (30 + (i % 3) * 8);
      const z = -Math.floor(i / 2) * 31 + 14;
      hangarItems.push({ x, w: 7.5 + (i % 3) * 1.5, h: 6.5 + (i % 2) * 2, d: 18 + (i % 3) * 3, z, z0: z });
    }
    registrarTrack('aeropuerto', bgHangars, hangarItems, 248, (it, idx, dummy) => {
      dummy.position.set(it.x, -7.6, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.updateMatrix();
      bgHangars.setMatrixAt(idx, dummy.matrix);
    });

    const termMat = new THREE.MeshStandardMaterial({
      map: this.worldTextureSets.aeropuerto.sideMap,
      roughness: 0.3,
      metalness: 0.45,
    });
    const termCount = 14;
    const bgTerminals = new THREE.InstancedMesh(boxGeo, termMat, termCount);
    bgTerminals.frustumCulled = false;
    const termItems = [];
    for (let i = 0; i < termCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (19 + (i % 2) * 7);
      const z = -Math.floor(i / 2) * 35 + 16;
      termItems.push({ x, z, z0: z });
    }
    registrarTrack('aeropuerto', bgTerminals, termItems, 245, (it, idx, dummy) => {
      dummy.position.set(it.x, -4.4, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(8.5, 6.4, 22);
      dummy.updateMatrix();
      bgTerminals.setMatrixAt(idx, dummy.matrix);
    });

    // Flota de aviones estacionados en plataforma
    const fuseGeo = new THREE.CylinderGeometry(0.85, 0.78, 1, 12);
    fuseGeo.rotateX(Math.PI * 0.5);
    const planeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });
    const planeBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.3 });
    const planeCount = 14;
    const bgPlaneBodies = new THREE.InstancedMesh(fuseGeo, planeWhiteMat, planeCount);
    const bgPlaneWings = new THREE.InstancedMesh(boxGeo, planeWhiteMat, planeCount);
    const bgPlaneTails = new THREE.InstancedMesh(boxGeo, planeBlueMat, planeCount);
    bgPlaneBodies.frustumCulled = false;
    bgPlaneWings.frustumCulled = false;
    bgPlaneTails.frustumCulled = false;
    const planeItems = [];
    for (let i = 0; i < planeCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (14.5 + (i % 3) * 4.5);
      const z = -Math.floor(i / 2) * 34 + 10;
      const rotY = side * (0.4 + (i % 2) * 0.35);
      planeItems.push({ x, z, z0: z, rotY });
    }
    registrarTrack('aeropuerto', bgPlaneBodies, planeItems, 238, (it, idx, dummy) => {
      dummy.position.set(it.x, -5.8, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(1, 1, 8.6);
      dummy.updateMatrix();
      bgPlaneBodies.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('aeropuerto', bgPlaneWings, planeItems, 238, (it, idx, dummy) => {
      dummy.position.set(it.x, -5.9, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(8.8, 0.22, 1.9);
      dummy.updateMatrix();
      bgPlaneWings.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('aeropuerto', bgPlaneTails, planeItems, 238, (it, idx, dummy) => {
      const tailOffset = -3.5;
      dummy.position.set(
        it.x + Math.sin(it.rotY) * tailOffset,
        -4.5,
        it.z + Math.cos(it.rotY) * tailOffset
      );
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(0.24, 2.3, 1.5);
      dummy.updateMatrix();
      bgPlaneTails.setMatrixAt(idx, dummy.matrix);
    });

    // Luces azules de pista de rodaje en el suelo del aeropuerto
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.3,
    });
    const beaconCount = 48;
    const bgBeacons = new THREE.InstancedMesh(boxGeo, beaconMat, beaconCount);
    bgBeacons.frustumCulled = false;
    const beaconItems = [];
    for (let i = 0; i < beaconCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -Math.floor(i / 2) * 10 + 18;
      beaconItems.push({ x: side * 10.2, z, z0: z });
    }
    registrarTrack('aeropuerto', bgBeacons, beaconItems, 240, (it, idx, dummy) => {
      dummy.position.set(it.x, -7.35, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.32, 0.45, 0.32);
      dummy.updateMatrix();
      bgBeacons.setMatrixAt(idx, dummy.matrix);
    });

    // ------------------------------------------------------------------------
    // 6) MUNDO PUERTO MARÍTIMO: Buques cargueros, contenedores y grúas
    // ------------------------------------------------------------------------
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.25 });
    const deckContMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.25 });
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.35 });
    const shipCount = 12;
    const bgShips = new THREE.InstancedMesh(boxGeo, hullMat, shipCount);
    const bgShipCabins = new THREE.InstancedMesh(boxGeo, planeWhiteMat, shipCount);
    const bgShipCargo = new THREE.InstancedMesh(boxGeo, deckContMat, shipCount);
    bgShips.frustumCulled = false;
    bgShipCabins.frustumCulled = false;
    bgShipCargo.frustumCulled = false;
    const shipCargoPal = [0xea580c, 0x0284c7, 0xfacc15, 0xdc2626, 0x16a34a];
    const shipItems = [];
    for (let i = 0; i < shipCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (22 + (i % 3) * 10);
      const z = -Math.floor(i / 2) * 41 + 14;
      shipItems.push({ x, z, z0: z });
      colTmp.setHex(shipCargoPal[i % shipCargoPal.length]);
      bgShipCargo.setColorAt(i, colTmp);
    }
    if (bgShipCargo.instanceColor) bgShipCargo.instanceColor.needsUpdate = true;
    registrarTrack('puerto', bgShips, shipItems, 246, (it, idx, dummy) => {
      dummy.position.set(it.x, -5.6, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(6.4, 2.8, 24.0);
      dummy.updateMatrix();
      bgShips.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('puerto', bgShipCabins, shipItems, 246, (it, idx, dummy) => {
      dummy.position.set(it.x, -2.6, it.z + 7.5);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(4.8, 3.6, 4.6);
      dummy.updateMatrix();
      bgShipCabins.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('puerto', bgShipCargo, shipItems, 246, (it, idx, dummy) => {
      dummy.position.set(it.x, -3.1, it.z - 2.6);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(4.8, 2.6, 13.0);
      dummy.updateMatrix();
      bgShipCargo.setMatrixAt(idx, dummy.matrix);
    });

    const portCraneCount = 16;
    const bgPortCranes = new THREE.InstancedMesh(boxGeo, craneMat, portCraneCount);
    const bgPortBooms = new THREE.InstancedMesh(boxGeo, craneMat, portCraneCount);
    bgPortCranes.frustumCulled = false;
    bgPortBooms.frustumCulled = false;
    const portCraneItems = [];
    for (let i = 0; i < portCraneCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (13.5 + (i % 2) * 5.0);
      const z = -Math.floor(i / 2) * 31 + 16;
      portCraneItems.push({ x, side, z, z0: z });
    }
    registrarTrack('puerto', bgPortCranes, portCraneItems, 248, (it, idx, dummy) => {
      dummy.position.set(it.x, 2.2, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.5, 18.0, 1.5);
      dummy.updateMatrix();
      bgPortCranes.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('puerto', bgPortBooms, portCraneItems, 248, (it, idx, dummy) => {
      dummy.position.set(it.x - it.side * 3.2, 10.6, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(9.4, 1.1, 1.2);
      dummy.updateMatrix();
      bgPortBooms.setMatrixAt(idx, dummy.matrix);
    });

    // ------------------------------------------------------------------------
    // 7) MUNDO GLACIAR (NIEVE): Picos nevados y bosque alpino congelado
    // ------------------------------------------------------------------------
    const peakGeo = new THREE.ConeGeometry(1, 1, 6);
    const peakRockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.04 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78, metalness: 0.02 });
    const peakCount = 26;
    const bgPeaks = new THREE.InstancedMesh(peakGeo, peakRockMat, peakCount);
    const bgPeakCaps = new THREE.InstancedMesh(peakGeo, snowCapMat, peakCount);
    bgPeaks.frustumCulled = false;
    bgPeakCaps.frustumCulled = false;
    const peakPal = [0x475569, 0x64748b, 0x3b82f6];
    const peakItems = [];
    for (let i = 0; i < peakCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (28 + (i % 4) * 11);
      const r = 16 + (i % 4) * 4.5;
      const h = 24 + (i % 5) * 6.5;
      const z = -Math.floor(i / 2) * 19 + 14;
      peakItems.push({ x, r, h, z, z0: z, rotY: i * 0.45 });
      colTmp.setHex(peakPal[i % peakPal.length]);
      bgPeaks.setColorAt(i, colTmp);
    }
    if (bgPeaks.instanceColor) bgPeaks.instanceColor.needsUpdate = true;
    registrarTrack('nieve', bgPeaks, peakItems, 247, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.5 - 10.6, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.r, it.h, it.r);
      dummy.updateMatrix();
      bgPeaks.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('nieve', bgPeakCaps, peakItems, 247, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.78 - 10.6, it.z);
      dummy.rotation.set(0, it.rotY, 0);
      dummy.scale.set(it.r * 0.46, it.h * 0.46, it.r * 0.46);
      dummy.updateMatrix();
      bgPeakCaps.setMatrixAt(idx, dummy.matrix);
    });

    const pineGeo = new THREE.ConeGeometry(1, 1, 7);
    const pineMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.85 });
    const pineCount = 36;
    const bgPines = new THREE.InstancedMesh(pineGeo, pineMat, pineCount);
    const bgPineSnow = new THREE.InstancedMesh(pineGeo, snowCapMat, pineCount);
    bgPines.frustumCulled = false;
    bgPineSnow.frustumCulled = false;
    const pineItems = [];
    for (let i = 0; i < pineCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (12.5 + (i % 4) * 4.8);
      const h = 7.2 + (i % 4) * 1.8;
      const z = -Math.floor(i / 2) * 13.5 + 16;
      pineItems.push({ x, h, z, z0: z });
    }
    registrarTrack('nieve', bgPines, pineItems, 243, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.5 - 10.5, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(2.8, it.h, 2.8);
      dummy.updateMatrix();
      bgPines.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('nieve', bgPineSnow, pineItems, 243, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.78 - 10.5, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1.35, it.h * 0.44, 1.35);
      dummy.updateMatrix();
      bgPineSnow.setMatrixAt(idx, dummy.matrix);
    });

    // ------------------------------------------------------------------------
    // 8) MUNDO CYBER NEÓN: Rascacielos futuristas, coronas neón y hologramas
    // ------------------------------------------------------------------------
    const cyberTowerMat = new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.35,
      metalness: 0.65,
    });
    const neonCrownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffffff,
      emissiveIntensity: 0.95,
      roughness: 0.2,
    });
    const cyberCount = 44;
    const bgCyberTowers = new THREE.InstancedMesh(boxGeo, cyberTowerMat, cyberCount);
    const bgCyberCrowns = new THREE.InstancedMesh(boxGeo, neonCrownMat, cyberCount);
    bgCyberTowers.frustumCulled = false;
    bgCyberCrowns.frustumCulled = false;
    const cyberPal = [0x22d3ee, 0xe879f9, 0xa855f7, 0x38bdf8];
    const cyberItems = [];
    for (let i = 0; i < cyberCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tier = i % 4;
      const x = side * (15 + tier * 7.8 + ((i * 9) % 4));
      const w = 7.0 + (i % 4) * 2.2;
      const h = 28 + (i % 6) * 7.5;
      const d = 8.0 + (i % 3) * 3.5;
      const z = -Math.floor(i / 2) * 11.2 + 18;
      cyberItems.push({ x, w, h, d, z, z0: z });
      colTmp.setHex(cyberPal[i % cyberPal.length]);
      bgCyberCrowns.setColorAt(i, colTmp);
    }
    if (bgCyberCrowns.instanceColor) bgCyberCrowns.instanceColor.needsUpdate = true;
    registrarTrack('neon', bgCyberTowers, cyberItems, 246.4, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h * 0.5 - 24.5, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.w, it.h, it.d);
      dummy.updateMatrix();
      bgCyberTowers.setMatrixAt(idx, dummy.matrix);
    });
    registrarTrack('neon', bgCyberCrowns, cyberItems, 246.4, (it, idx, dummy) => {
      dummy.position.set(it.x, it.h - 24.5 + 0.55, it.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(it.w + 0.35, 1.1, it.d + 0.35);
      dummy.updateMatrix();
      bgCyberCrowns.setMatrixAt(idx, dummy.matrix);
    });

    this.actualizarHorizonteDecorativo();
  }

  initPlayer() {
    this.player = crearRepartidor();
    this.scene.add(this.player.root);

    // Sombra de contacto proyectada sobre la azotea
    const shadowTex = crearTexturaSombraContacto();
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.contactShadow.position.y = 0.025;
    this.scene.add(this.contactShadow);

    // Auras 3D temporales adheridas al jugador para Escudo e Imán
    this.playerShieldGroup = new THREE.Group();
    this.playerShieldMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const shieldSphere = new THREE.Mesh(new THREE.SphereGeometry(1.12, 20, 14), this.playerShieldMat);
    shieldSphere.position.y = 1.05;
    this.playerShieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.045, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.75 })
    );
    this.playerShieldRing.position.y = 1.05;
    this.playerShieldRing.rotation.x = Math.PI / 2.3;
    this.playerShieldGroup.add(shieldSphere, this.playerShieldRing);
    this.playerShieldGroup.visible = false;
    this.player.root.add(this.playerShieldGroup);

    this.playerMagnetGroup = new THREE.Group();
    this.playerMagnetMat = new THREE.MeshBasicMaterial({
      color: 0xe879f9,
      transparent: true,
      opacity: 0.78,
    });
    const magOuter = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 8, 28), this.playerMagnetMat);
    magOuter.rotation.x = Math.PI / 2;
    magOuter.position.y = 0.95;
    const magInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.03, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.65 })
    );
    magInner.rotation.x = Math.PI / 2;
    magInner.position.y = 0.95;
    this.playerMagnetGroup.add(magOuter, magInner);
    this.playerMagnetGroup.visible = false;
    this.player.root.add(this.playerMagnetGroup);
  }

  initPools() {
    // Pool de edificios/azoteas arquitectónicas reutilizables
    this.buildingPool = [];
    const poolSize = 12;
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const edgeGeo = new THREE.BoxGeometry(ROOFTOP_WIDTH - 0.6, 0.24, 0.36);

    for (let i = 0; i < poolSize; i++) {
      const group = new THREE.Group();
      const texSet = this.buildingTextureSets[i % this.buildingTextureSets.length];

      // Clonar textura por instancia de pool para escalar repeat sin deformar ventanas
      const fMap = texSet.map.clone();
      fMap.needsUpdate = true;
      const fRough = texSet.roughnessMap.clone();
      fRough.needsUpdate = true;
      const fBump = texSet.bumpMap.clone();
      fBump.needsUpdate = true;

      const matBody = new THREE.MeshStandardMaterial({
        map: fMap,
        roughnessMap: fRough,
        bumpMap: fBump,
        bumpScale: 0.14,
        roughness: 1.0,
        metalness: 0.15,
      });

      const rMap = this.azoteaBaseMaps.map.clone();
      rMap.needsUpdate = true;
      const rBump = this.azoteaBaseMaps.bumpMap.clone();
      rBump.needsUpdate = true;

      const matRoof = new THREE.MeshStandardMaterial({
        map: rMap,
        bumpMap: rBump,
        bumpScale: 0.06,
        roughness: 0.85,
        metalness: 0.05,
      });

      const body = new THREE.Mesh(unitBox, matBody);
      body.receiveShadow = true;

      // Cornisa superior arquitectónica que sobresale ligeramente debajo de la azotea
      const cornice = new THREE.Mesh(unitBox, this.parapetMaterial);
      cornice.receiveShadow = true;

      // Superficie superior de la azotea
      const roofTop = new THREE.Mesh(unitBox, matRoof);
      roofTop.receiveShadow = true;

      // Pretiles laterales + remates metálicos + barandillas de seguridad
      const parapetL = new THREE.Mesh(unitBox, this.parapetMaterial);
      const parapetR = new THREE.Mesh(unitBox, this.parapetMaterial);
      parapetL.castShadow = true;
      parapetR.castShadow = true;

      const copingL = new THREE.Mesh(unitBox, this.copingMaterial);
      const copingR = new THREE.Mesh(unitBox, this.copingMaterial);
      const railL = new THREE.Mesh(unitBox, this.copingMaterial);
      const railR = new THREE.Mesh(unitBox, this.copingMaterial);
      const railPosts = [];
      for (let p = 0; p < 10; p++) {
        const post = new THREE.Mesh(unitBox, this.copingMaterial);
        post.scale.set(0.06, 0.3, 0.06);
        group.add(post);
        railPosts.push(post);
      }

      // Franjas amarillas de borde al inicio y final de la azotea
      const warnFront = new THREE.Mesh(edgeGeo, this.edgeWarnMaterial);
      const warnBack = new THREE.Mesh(edgeGeo, this.edgeWarnMaterial);

      // Alas arquitectónicas laterales escalonadas (fuera de la pista, dan volumen real de edificio)
      const wingL = new THREE.Mesh(unitBox, matBody);
      const wingR = new THREE.Mesh(unitBox, matBody);
      const balconyL = new THREE.Mesh(unitBox, this.parapetMaterial);
      const balconyR = new THREE.Mesh(unitBox, this.parapetMaterial);

      // Elementos laterales pre-construidos por mundo (cero GC durante la partida)
      const decorL = new THREE.Group();
      const decorR = new THREE.Group();
      const decorMapL = {};
      const decorMapR = {};
      for (const wId of ORDEN_MUNDOS) {
        const dL = crearDecoracionMundo(wId, i, this.propMaterials);
        const dR = crearDecoracionMundo(wId, i + 1, this.propMaterials);
        dL.visible = wId === 'ciudad';
        dR.visible = wId === 'ciudad';
        decorL.add(dL);
        decorR.add(dR);
        decorMapL[wId] = dL;
        decorMapR[wId] = dR;
      }

      group.add(
        body,
        cornice,
        roofTop,
        parapetL,
        parapetR,
        copingL,
        copingR,
        railL,
        railR,
        warnFront,
        warnBack,
        wingL,
        wingR,
        balconyL,
        balconyR,
        decorL,
        decorR
      );
      group.visible = false;
      this.scene.add(group);

      this.buildingPool.push({
        group,
        body,
        matBody,
        cornice,
        roofTop,
        matRoof,
        parapetL,
        parapetR,
        copingL,
        copingR,
        railL,
        railR,
        railPosts,
        warnFront,
        warnBack,
        wingL,
        wingR,
        balconyL,
        balconyR,
        decorL,
        decorR,
        decorMapL,
        decorMapR,
        cityFacadeMaps: { map: fMap, roughnessMap: fRough, bumpMap: fBump },
        cityRoofMaps: { map: rMap, bumpMap: rBump },
        facadeMaps: [fMap, fRough, fBump],
        roofMaps: [rMap, rBump],
        worldId: 'ciudad',
        active: false,
        zStart: 0, // Borde cercano (mayor Z)
        zEnd: 0,   // Borde lejano (menor Z, hacia -Z)
        length: 20,
        items: [],
      });
    }

    // Pools de obstáculos y coleccionables
    this.lowObstaclePool = [];
    this.highObstaclePool = [];
    this.clockPool = [];
    this.deliveryPool = [];
    this.powerupPool = [];

    for (let i = 0; i < 16; i++) {
      const low = crearObstaculoBajo(i, this.propMaterials);
      low.visible = false;
      this.scene.add(low);
      this.lowObstaclePool.push(low);
    }
    for (let i = 0; i < 12; i++) {
      const high = crearObstaculoAlto(this.propMaterials);
      high.visible = false;
      this.scene.add(high);
      this.highObstaclePool.push(high);
    }
    for (let i = 0; i < 14; i++) {
      const clk = crearRelojVerde(this.propMaterials);
      clk.visible = false;
      this.scene.add(clk);
      this.clockPool.push(clk);
    }
    for (let i = 0; i < 6; i++) {
      const del = crearZonaEntrega(this.propMaterials);
      del.visible = false;
      this.scene.add(del);
      this.deliveryPool.push(del);
    }
    for (let i = 0; i < 6; i++) {
      const tipo = i % 2 === 0 ? 'shield' : 'magnet';
      const pw = crearPowerUp(tipo, this.propMaterials);
      pw.visible = false;
      this.scene.add(pw);
      this.powerupPool.push(pw);
    }

    // Pool de partículas temáticas por mundo y ráfagas de acción (cero GC)
    this.particles = [];
    const pGeo = new THREE.DodecahedronGeometry(0.13, 0);
    for (let i = 0; i < 120; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(pGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        gravity: 14,
        drag: 0,
        scaleStart: 1,
        scaleEnd: 0,
        sxFactor: 1,
        syFactor: 1,
        szFactor: 1,
        spin: 0,
        bounceFloor: false,
        maxOpacity: 1,
        life: 0,
        maxLife: 0.4,
        active: false,
      });
    }
  }

  spawnParticles(x, y, z, colorHex, count = 10, speed = 5.5, opts = null) {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = opts?.maxLife ? opts.maxLife + Math.random() * 0.16 : 0.35 + Math.random() * 0.25;
      p.gravity = opts?.gravity ?? 14;
      p.drag = opts?.drag ?? 0;
      p.scaleStart = opts?.scaleStart ?? 1;
      p.scaleEnd = opts?.scaleEnd ?? 0.05;
      p.sxFactor = opts?.sxFactor ?? 1;
      p.syFactor = opts?.syFactor ?? 1;
      p.szFactor = opts?.szFactor ?? 1;
      p.spin = opts?.spin ?? 0;
      p.bounceFloor = Boolean(opts?.bounceFloor);
      p.maxOpacity = opts?.maxOpacity ?? 1;

      p.mesh.visible = true;
      p.mesh.position.set(x, y, z);
      p.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      p.mesh.scale.set(
        p.scaleStart * p.sxFactor,
        p.scaleStart * p.syFactor,
        p.scaleStart * p.szFactor
      );
      p.mesh.material.color.setHex(colorHex);
      p.mesh.material.opacity = p.maxOpacity;

      if (opts?.vel) {
        p.vel.set(
          opts.vel.x + (Math.random() - 0.5) * (opts.spreadX ?? speed),
          opts.vel.y + Math.random() * (opts.spreadY ?? speed * 0.6),
          opts.vel.z + (Math.random() - 0.5) * (opts.spreadZ ?? speed)
        );
      } else {
        p.vel.set(
          (Math.random() - 0.5) * speed * 1.6,
          Math.random() * speed + 1.5,
          (Math.random() - 0.5) * speed
        );
      }
      spawned++;
    }
  }

  emitWorldFX(trigger, dir = 0) {
    const worldId = this.currentWorldId || 'ciudad';
    const px = this.playerX;
    const py = Math.max(0.06, this.playerY + 0.08);
    const pz = this.playerZ + 0.22;

    const isBurst = trigger === 'jump' || trigger === 'land';
    const isSlide = trigger === 'slide';
    const isLane = trigger === 'lane';
    const footOffset = this.lastStepHalf % 2 === 0 ? -0.16 : 0.16;

    if (worldId === 'desierto') {
      // Arena dorada y ocre: se levanta en pisadas, remolinos al saltar y estela densa al deslizarse
      const pal = [0xfde68a, 0xf59e0b, 0xd97706, 0xeab308];
      const count = isBurst ? 11 : isSlide ? 3 : isLane ? 7 : 4;
      for (let k = 0; k < count; k++) {
        const col = pal[k % pal.length];
        this.spawnParticles(
          px + (trigger === 'run' ? footOffset : (Math.random() - 0.5) * 0.5),
          py + (isBurst ? 0.05 : 0.02),
          pz,
          col,
          1,
          3.5,
          {
            maxLife: isSlide ? 0.42 : 0.36,
            gravity: 10.5,
            drag: 1.4,
            scaleStart: isSlide ? 1.35 : isBurst ? 1.25 : 0.85,
            scaleEnd: 0.2,
            syFactor: 0.75,
            spin: 6,
            maxOpacity: 0.88,
            vel: {
              x: isLane ? -dir * 4.6 : 0,
              y: isBurst ? 2.4 : isSlide ? 1.5 : 1.1,
              z: isSlide ? 4.8 : 3.2,
            },
            spreadX: isBurst ? 5.2 : 2.8,
            spreadY: isBurst ? 2.4 : 1.4,
            spreadZ: 2.6,
          }
        );
      }
    } else if (worldId === 'trenes') {
      // Vapor blanco denso: asciende (gravedad negativa) y se expande al disiparse
      const pal = [0xffffff, 0xe2e8f0, 0xcbd5e1];
      const count = isBurst ? 10 : isSlide ? 2 : isLane ? 6 : 3;
      for (let k = 0; k < count; k++) {
        const col = pal[k % pal.length];
        this.spawnParticles(
          px + (trigger === 'run' ? footOffset : (Math.random() - 0.5) * 0.45),
          py + 0.12,
          pz + 0.15,
          col,
          1,
          2.5,
          {
            maxLife: isBurst ? 0.58 : 0.48,
            gravity: -4.4,
            drag: 2.8,
            scaleStart: isBurst ? 1.05 : 0.78,
            scaleEnd: isBurst ? 3.4 : 2.6,
            spin: 3,
            maxOpacity: 0.72,
            vel: {
              x: isLane ? -dir * 3.8 : 0,
              y: isBurst ? 2.2 : 1.5,
              z: isSlide ? 3.5 : 2.2,
            },
            spreadX: isBurst ? 4.4 : 2.4,
            spreadY: 1.4,
            spreadZ: 2.0,
          }
        );
      }
    } else if (worldId === 'autopista') {
      // Chispas brillantes de fricción: rápidas, estiradas y rebotan en el asfalto
      const pal = [0xfef08a, 0xfacc15, 0xf97316, 0xfb923c];
      const count = isBurst ? 12 : isSlide ? 4 : isLane ? 8 : 4;
      for (let k = 0; k < count; k++) {
        const col = pal[k % pal.length];
        this.spawnParticles(
          px + (trigger === 'run' ? footOffset : (Math.random() - 0.5) * 0.4),
          py + 0.04,
          pz + 0.1,
          col,
          1,
          5.0,
          {
            maxLife: isSlide ? 0.34 : 0.3,
            gravity: 22.0,
            drag: 0.35,
            scaleStart: 0.62,
            scaleEnd: 0.12,
            sxFactor: 0.5,
            syFactor: 0.5,
            szFactor: 2.5,
            spin: 12,
            bounceFloor: true,
            maxOpacity: 1.0,
            vel: {
              x: isLane ? -dir * 5.8 : 0,
              y: isBurst ? 3.6 : isSlide ? 2.4 : 1.9,
              z: isSlide ? 7.2 : 5.4,
            },
            spreadX: isBurst ? 6.4 : 4.0,
            spreadY: 2.8,
            spreadZ: 3.4,
          }
        );
      }
    } else if (worldId === 'aeropuerto') {
      // Nubes / estelas de condensación suaves y anchas que flotan en el aire
      const pal = [0xffffff, 0xe0f2fe, 0xbae6fd];
      const count = isBurst ? 9 : isSlide ? 2 : isLane ? 6 : 2;
      for (let k = 0; k < count; k++) {
        const col = pal[k % pal.length];
        this.spawnParticles(
          px + (trigger === 'run' ? footOffset * 1.4 : (Math.random() - 0.5) * 0.6),
          py + 0.16,
          pz + 0.25,
          col,
          1,
          2.2,
          {
            maxLife: isBurst ? 0.65 : 0.55,
            gravity: -1.6,
            drag: 2.4,
            scaleStart: isBurst ? 1.4 : 1.15,
            scaleEnd: isBurst ? 3.8 : 3.0,
            sxFactor: 1.45,
            syFactor: 0.58,
            szFactor: 1.35,
            spin: 1.5,
            maxOpacity: 0.64,
            vel: {
              x: isLane ? -dir * 3.5 : 0,
              y: isBurst ? 1.4 : 0.7,
              z: isSlide ? 3.8 : 2.5,
            },
            spreadX: isBurst ? 4.8 : 2.6,
            spreadY: 1.1,
            spreadZ: 2.2,
          }
        );
      }
    } else if (worldId === 'puerto') {
      // Puerto Marítimo: rocío marino turquesa y espuma blanca
      const pal = [0x99f6e4, 0x38bdf8, 0xe0f2fe, 0xffffff];
      const count = isBurst ? 10 : isSlide ? 3 : isLane ? 6 : 3;
      for (let k = 0; k < count; k++) {
        const col = pal[k % pal.length];
        this.spawnParticles(
          px + (trigger === 'run' ? footOffset : (Math.random() - 0.5) * 0.45),
          py + 0.06,
          pz,
          col,
          1,
          3.6,
          {
            maxLife: 0.42,
            gravity: 11.5,
            drag: 1.5,
            scaleStart: isBurst ? 1.15 : 0.85,
            scaleEnd: 0.15,
            maxOpacity: 0.82,
            vel: {
              x: isLane ? -dir * 4.2 : 0,
              y: isBurst ? 2.5 : 1.3,
              z: 2.8,
            },
            spreadX: 4.2,
            spreadY: 1.9,
            spreadZ: 2.4,
          }
        );
      }
    } else if (worldId === 'nieve') {
      // Glaciar: copos de nieve blancos y escarcha celeste flotante
      const pal = [0xffffff, 0xe0f2fe, 0xbae6fd, 0xf8fafc];
      const count = isBurst ? 12 : isSlide ? 4 : isLane ? 7 : 3;
      for (let k = 0; k < count; k++) {
        const col = pal[k % pal.length];
        this.spawnParticles(
          px + (trigger === 'run' ? footOffset : (Math.random() - 0.5) * 0.5),
          py + 0.06,
          pz,
          col,
          1,
          3.0,
          {
            maxLife: isBurst ? 0.62 : 0.52,
            gravity: 3.6,
            drag: 2.2,
            scaleStart: isBurst ? 1.2 : 0.9,
            scaleEnd: 0.25,
            spin: 5,
            maxOpacity: 0.92,
            vel: {
              x: isLane ? -dir * 3.6 : 0,
              y: isBurst ? 2.3 : 1.1,
              z: 2.4,
            },
            spreadX: 4.4,
            spreadY: 1.8,
            spreadZ: 2.6,
          }
        );
      }
    } else if (worldId === 'neon') {
      // Cyber Neón: chispas eléctricas cian, magenta y violeta
      const pal = [0x22d3ee, 0xe879f9, 0xa855f7, 0x67e8f9];
      const count = isBurst ? 12 : isSlide ? 4 : isLane ? 8 : 4;
      for (let k = 0; k < count; k++) {
        const col = pal[k % pal.length];
        this.spawnParticles(
          px + (trigger === 'run' ? footOffset : (Math.random() - 0.5) * 0.4),
          py + 0.05,
          pz + 0.1,
          col,
          1,
          4.8,
          {
            maxLife: isSlide ? 0.36 : 0.32,
            gravity: 16.0,
            drag: 0.6,
            scaleStart: 0.72,
            scaleEnd: 0.1,
            sxFactor: 0.55,
            syFactor: 0.55,
            szFactor: 2.3,
            spin: 10,
            bounceFloor: true,
            maxOpacity: 1.0,
            vel: {
              x: isLane ? -dir * 5.6 : 0,
              y: isBurst ? 3.2 : isSlide ? 2.2 : 1.6,
              z: isSlide ? 6.8 : 4.8,
            },
            spreadX: 5.4,
            spreadY: 2.4,
            spreadZ: 3.0,
          }
        );
      }
    } else {
      // Azoteas Urbanas: polvo ligero y ráfagas celestes de parkour
      const pal = [0xe2e8f0, 0xcbd5e1, 0x38bdf8];
      const count = isBurst ? 8 : isSlide ? 2 : isLane ? 5 : 2;
      for (let k = 0; k < count; k++) {
        const col = pal[k % pal.length];
        this.spawnParticles(
          px + (trigger === 'run' ? footOffset : (Math.random() - 0.5) * 0.4),
          py + 0.05,
          pz,
          col,
          1,
          3.2,
          {
            maxLife: 0.34,
            gravity: 8.0,
            drag: 1.8,
            scaleStart: isBurst ? 1.05 : 0.75,
            scaleEnd: 0.1,
            maxOpacity: 0.78,
            vel: {
              x: isLane ? -dir * 3.8 : 0,
              y: isBurst ? 2.0 : 1.0,
              z: 2.5,
            },
            spreadX: 3.6,
            spreadY: 1.6,
            spreadZ: 2.2,
          }
        );
      }
    }
  }

  obtenerDePool(pool) {
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].visible) {
        pool[i].visible = true;
        return pool[i];
      }
    }
    return null;
  }

  activarVarianteObstaculo(obs, worldId) {
    if (!obs || !obs.userData.variants) return;
    for (const key of ORDEN_MUNDOS) {
      if (obs.userData.variants[key]) {
        obs.userData.variants[key].visible = key === worldId;
      }
    }
  }

  liberarItemsDeEdificio(building) {
    for (const item of building.items) {
      item.visible = false;
    }
    building.items.length = 0;
  }

  colocarEdificio(zStart, length, esInicial = false) {
    const b = this.buildingPool.find((item) => !item.active);
    if (!b) return null;

    const worldId = this.currentWorldId || 'ciudad';
    b.worldId = worldId;
    b.active = true;
    b.zStart = zStart;
    b.zEnd = zStart - length;
    b.length = length;
    b.group.visible = true;

    const cfgMundo = MUNDOS[worldId] || MUNDOS.ciudad;
    const alturaEdificio = cfgMundo.platformHeight;
    const zCenter = zStart - length * 0.5;
    const repZ = Math.max(1, Math.round(length / 11));
    const repRoof = Math.max(1, Math.round(length / 10));
    const esCiudad = worldId === 'ciudad';

    // Asignar texturas del mundo actual a la plataforma
    if (esCiudad) {
      b.matBody.map = b.cityFacadeMaps.map;
      b.matBody.roughnessMap = b.cityFacadeMaps.roughnessMap;
      b.matBody.bumpMap = b.cityFacadeMaps.bumpMap;
      b.matBody.bumpScale = 0.14;
      b.matRoof.map = b.cityRoofMaps.map;
      b.matRoof.bumpMap = b.cityRoofMaps.bumpMap;
      b.matRoof.bumpScale = 0.06;
    } else {
      const wTex = this.worldTextureSets[worldId];
      b.matBody.map = wTex.sideMap;
      b.matBody.roughnessMap = null;
      b.matBody.bumpMap = null;
      b.matRoof.map = wTex.topMap;
      b.matRoof.bumpMap = null;
    }
    b.matBody.needsUpdate = true;
    b.matRoof.needsUpdate = true;

    for (const tex of [b.matBody.map, b.matBody.roughnessMap, b.matBody.bumpMap]) {
      if (tex) tex.repeat.set(repZ, esCiudad ? 2 : 1);
    }
    for (const tex of [b.matRoof.map, b.matRoof.bumpMap]) {
      if (tex) tex.repeat.set(1, repRoof);
    }

    // Mostrar únicamente la decoración lateral correspondiente al mundo
    for (const key of ORDEN_MUNDOS) {
      b.decorMapL[key].visible = key === worldId;
      b.decorMapR[key].visible = key === worldId;
    }

    // Cuerpo principal (rascacielos, cañón rocoso, vagón de tren, tablero de autopista o pista)
    b.body.scale.set(ROOFTOP_WIDTH, alturaEdificio, length);
    b.body.position.set(0, -alturaEdificio * 0.5 - 0.24, zCenter);

    // Cornisa o chasis inferior del vagón/plataforma
    b.cornice.scale.set(ROOFTOP_WIDTH + 0.55, 0.34, length + 0.45);
    b.cornice.position.set(0, worldId === 'trenes' ? -alturaEdificio - 0.32 : -0.32, zCenter);

    // Superficie superior jugable (y = 0)
    b.roofTop.scale.set(ROOFTOP_WIDTH, 0.22, length);
    b.roofTop.position.set(0, -0.11, zCenter);

    // Pretiles, barreras y barandillas según el estilo del mundo
    const edgeX = ROOFTOP_WIDTH * 0.5 - 0.14;
    const mostrarPretil = worldId !== 'trenes';
    const pretilH =
      worldId === 'aeropuerto'
        ? 0.16
        : worldId === 'desierto'
          ? 0.24
          : worldId === 'puerto'
            ? 0.26
            : worldId === 'nieve'
              ? 0.28
              : 0.38;
    b.parapetL.visible = mostrarPretil;
    b.parapetR.visible = mostrarPretil;
    b.parapetL.scale.set(0.28, pretilH, length);
    b.parapetL.position.set(-edgeX, pretilH * 0.45, zCenter);
    b.parapetR.scale.set(0.28, pretilH, length);
    b.parapetR.position.set(edgeX, pretilH * 0.45, zCenter);

    const mostrarCoping = worldId !== 'desierto';
    b.copingL.visible = mostrarCoping;
    b.copingR.visible = mostrarCoping;
    b.copingL.scale.set(0.36, 0.08, length + 0.1);
    b.copingL.position.set(-edgeX, worldId === 'trenes' ? 0.08 : pretilH, zCenter);
    b.copingR.scale.set(0.36, 0.08, length + 0.1);
    b.copingR.position.set(edgeX, worldId === 'trenes' ? 0.08 : pretilH, zCenter);

    b.railL.visible = esCiudad;
    b.railR.visible = esCiudad;
    b.railL.scale.set(0.06, 0.06, length);
    b.railL.position.set(-edgeX, 0.68, zCenter);
    b.railR.scale.set(0.06, 0.06, length);
    b.railR.position.set(edgeX, 0.68, zCenter);

    for (let k = 0; k < 5; k++) {
      const zPos = zStart - 1.0 - ((length - 2.0) * k) / 4;
      b.railPosts[k * 2].visible = esCiudad;
      b.railPosts[k * 2 + 1].visible = esCiudad;
      b.railPosts[k * 2].position.set(-edgeX, 0.54, zPos);
      b.railPosts[k * 2 + 1].position.set(edgeX, 0.54, zPos);
    }

    // Franjas de borde al inicio y al final de la plataforma
    b.warnFront.position.set(0, -0.09, b.zEnd + 0.22);
    b.warnBack.position.set(0, -0.09, b.zStart - 0.22);

    // Alas arquitectónicas laterales solo en Azoteas Urbanas; en otros mundos se apoya en su suelo temático
    const wingLen = length * 0.62;
    const wingZ = zCenter + (Math.random() - 0.5) * length * 0.16;
    const wingOffsetX = ROOFTOP_WIDTH * 0.5 + 1.15;

    b.wingL.visible = esCiudad;
    b.wingR.visible = esCiudad;
    b.balconyL.visible = esCiudad;
    b.balconyR.visible = esCiudad;

    if (esCiudad) {
      b.wingL.scale.set(2.3, alturaEdificio - 2.2, wingLen);
      b.wingL.position.set(-wingOffsetX, -alturaEdificio * 0.5 - 1.3, wingZ);
      b.balconyL.scale.set(2.45, 0.26, wingLen + 0.2);
      b.balconyL.position.set(-wingOffsetX, -0.35, wingZ);

      b.wingR.scale.set(2.3, alturaEdificio - 2.8, wingLen * 0.88);
      b.wingR.position.set(wingOffsetX, -alturaEdificio * 0.5 - 1.6, zCenter);
      b.balconyR.scale.set(2.45, 0.26, wingLen * 0.88 + 0.2);
      b.balconyR.position.set(wingOffsetX, -0.65, zCenter);

      b.decorL.position.set(-wingOffsetX - 0.05, -0.22, wingZ);
      b.decorR.position.set(wingOffsetX + 0.05, -0.52, zCenter);
    } else {
      const sideOffsets = {
        desierto: 8.4,
        trenes: 6.4,
        autopista: 8.6,
        aeropuerto: 10.8,
        puerto: 7.4,
        nieve: 8.2,
        neon: 8.8,
      };
      const sx = sideOffsets[worldId] || 8.0;
      b.decorL.position.set(-sx, cfgMundo.streetY, wingZ);
      b.decorR.position.set(sx, cfgMundo.streetY, zCenter);
    }

    // Poblar con obstáculos del mundo correspondiente, relojes y zonas de entrega
    if (!esInicial) {
      this.poblarAzotea(b);
    }
    return b;
  }

  poblarAzotea(b) {
    // Dejar margen seguro al aterrizar (5u) y antes de saltar el siguiente abismo (4.5u)
    let cursorZ = b.zStart - 6.5;
    const limitZ = b.zEnd + 5.0;
    let tuvoEntrega = false;
    let tuvoPowerup = false;
    this.buildingsSincePowerup = (this.buildingsSincePowerup || 0) + 1;

    const diff = this.obtenerDificultad();
    const clockRollCap = Math.max(0.88, diff.obstacleChance + 0.14);

    while (cursorZ > limitZ) {
      const roll = Math.random();

      if (!tuvoEntrega && this.buildingsSpawned % 3 === 0 && cursorZ < b.zStart - 8) {
        // Zona de entrega en uno de los 3 carriles
        const lane = Math.floor(Math.random() * 3);
        const del = this.obtenerDePool(this.deliveryPool);
        if (del) {
          del.position.set(LANES[lane], 0, cursorZ);
          del.userData.collected = false;
          del.userData.missed = false;
          del.userData.lane = lane;
          b.items.push(del);
          tuvoEntrega = true;
        }
        cursorZ -= 9.5;
        continue;
      }

      if (!tuvoPowerup && this.buildingsSincePowerup >= 2 && roll > 0.78) {
        // Power-up temporal (Escudo invulnerable o Imán de relojes)
        const tipoDeseado = Math.random() < 0.5 ? 'shield' : 'magnet';
        const pw = this.powerupPool.find((item) => !item.visible && item.userData.type === tipoDeseado)
          || this.obtenerDePool(this.powerupPool);
        if (pw) {
          const lane = Math.floor(Math.random() * 3);
          pw.visible = true;
          pw.position.set(LANES[lane], pw.userData.baseY, cursorZ);
          pw.userData.collected = false;
          b.items.push(pw);
          tuvoPowerup = true;
          this.buildingsSincePowerup = 0;
          cursorZ -= 9.0;
          continue;
        }
      }

      if (roll < diff.obstacleChance) {
        // Fila de obstáculos (1 o 2 carriles bloqueados según dificultad)
        const carrilPrincipal = Math.floor(Math.random() * 3);
        const esAlto = Math.random() < 0.44;
        const obs = this.obtenerDePool(esAlto ? this.highObstaclePool : this.lowObstaclePool);
        if (obs) {
          this.activarVarianteObstaculo(obs, b.worldId);
          obs.position.set(LANES[carrilPrincipal], 0, cursorZ);
          obs.userData.lane = carrilPrincipal;
          b.items.push(obs);
        }

        // Probabilidad de segundo obstáculo en otro carril para forzar decisión
        if (Math.random() < diff.doubleObstacleChance) {
          const otroCarril = (carrilPrincipal + 1 + Math.floor(Math.random() * 2)) % 3;
          const esAlto2 = Math.random() < 0.5;
          const obs2 = this.obtenerDePool(esAlto2 ? this.highObstaclePool : this.lowObstaclePool);
          if (obs2) {
            this.activarVarianteObstaculo(obs2, b.worldId);
            obs2.position.set(LANES[otroCarril], 0, cursorZ);
            obs2.userData.lane = otroCarril;
            b.items.push(obs2);
          }
        }

        // Ocasionalmente colocar un reloj verde en el carril libre
        if (Math.random() < 0.36) {
          const carrilLibre = (carrilPrincipal + 2) % 3;
          const clk = this.obtenerDePool(this.clockPool);
          if (clk) {
            clk.position.set(LANES[carrilLibre], 1.0, cursorZ);
            clk.userData.collected = false;
            clk.userData.magnetized = false;
            clk.userData.baseY = 1.0;
            b.items.push(clk);
          }
        }
      } else if (roll < clockRollCap) {
        // Reloj verde flotante (+5s)
        const lane = Math.floor(Math.random() * 3);
        const clk = this.obtenerDePool(this.clockPool);
        if (clk) {
          clk.position.set(LANES[lane], 1.05, cursorZ);
          clk.userData.collected = false;
          clk.userData.magnetized = false;
          clk.userData.baseY = 1.05;
          b.items.push(clk);
        }
      }

      cursorZ -= diff.stepSpacingBase + Math.random() * 2.8;
    }
  }

  generarSiguientesEdificios() {
    const diff = this.obtenerDificultad();
    while (this.furthestZ > this.playerZ - 145) {
      const gapBase = 5.4 + Math.max(0, this.speed - diff.baseSpeed) * 0.18;
      const gap = Math.min(8.6, gapBase + Math.random() * 1.4);
      const length = 22 + Math.random() * 22;
      const zStart = this.furthestZ - gap;
      this.buildingsSpawned++;
      const b = this.colocarEdificio(zStart, length, false);
      if (!b) break;
      this.furthestZ = b.zEnd;
    }
  }

  // ==========================================================================
  // 8. CONTROLES DUALES (TECLADO + GESTOS TÁCTILES SWIPE/TAP)
  // ==========================================================================

  initInput() {
    this.keysHeld = new Set();

    window.addEventListener('keydown', (e) => {
      // Permitir escribir libremente en campos de texto y selectores sin activar atajos del juego
      if (
        document.activeElement === dom.inputPlayerName ||
        document.activeElement === dom.inputRoomCode ||
        document.activeElement === dom.inputRoomChat ||
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLSelectElement
      ) {
        if (e.code === 'Enter' && document.activeElement === dom.inputPlayerName) {
          e.preventDefault();
          dom.inputPlayerName.blur();
        }
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (this.keysHeld.has(e.code)) return;
      this.keysHeld.add(e.code);

      this.audio.desbloquear();

      if (e.code === 'KeyM') {
        this.audio.alternarMute();
        return;
      }

      if (e.code === 'Escape') {
        if (!dom.modalRanking.classList.contains('hidden')) {
          dom.modalRanking.classList.add('hidden');
          return;
        }
        if (!dom.modalRules.classList.contains('hidden')) {
          dom.modalRules.classList.add('hidden');
          return;
        }
        if (!dom.modalIos.classList.contains('hidden')) {
          dom.modalIos.classList.add('hidden');
          return;
        }
      }

      const modalAbierto =
        !dom.modalRules.classList.contains('hidden') ||
        !dom.modalRanking.classList.contains('hidden') ||
        !dom.modalIos.classList.contains('hidden') ||
        (dom.modalOnlineHost && !dom.modalOnlineHost.classList.contains('hidden')) ||
        (dom.modalOnlineJoin && !dom.modalOnlineJoin.classList.contains('hidden')) ||
        (dom.modalOnlineRoom && !dom.modalOnlineRoom.classList.contains('hidden')) ||
        (dom.onlineCountdown && !dom.onlineCountdown.classList.contains('hidden'));

      if (this.estado === ESTADOS.INICIO) {
        if (!modalAbierto && (e.code === 'Enter' || e.code === 'Space')) {
          this.iniciarPartida();
        }
        return;
      }

      if (this.estado === ESTADOS.FIN) {
        if (!modalAbierto && this.online.mode === 'offline' && (e.code === 'Enter' || e.code === 'Space')) {
          this.iniciarPartida();
        }
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        this.alternarPausa();
        return;
      }

      if (this.estado !== ESTADOS.JUGANDO) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.moverCarril(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.moverCarril(1);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') this.solicitarSalto();
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.solicitarDeslizar();
    });

    window.addEventListener('keyup', (e) => {
      this.keysHeld.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keysHeld.clear();
      if (this.estado === ESTADOS.JUGANDO) {
        this.alternarPausa();
      }
    });

    // Gestos táctiles (Swipe izquierda/derecha/arriba/abajo y toque rápido para saltar)
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let swipeConsumido = false;
    const SWIPE_UMBRAL = 28;

    dom.canvas.addEventListener(
      'touchstart',
      (e) => {
        this.audio.desbloquear();
        if (this.estado !== ESTADOS.JUGANDO || e.touches.length === 0) return;
        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        touchStartTime = performance.now();
        swipeConsumido = false;
      },
      { passive: true }
    );

    dom.canvas.addEventListener(
      'touchmove',
      (e) => {
        if (this.estado !== ESTADOS.JUGANDO || swipeConsumido || e.touches.length === 0) return;
        const t = e.touches[0];
        const dx = t.clientX - touchStartX;
        const dy = t.clientY - touchStartY;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);

        if (absX < SWIPE_UMBRAL && absY < SWIPE_UMBRAL) return;

        swipeConsumido = true;
        if (absX > absY) {
          this.moverCarril(dx < 0 ? -1 : 1);
        } else if (dy < 0) {
          this.solicitarSalto();
        } else {
          this.solicitarDeslizar();
        }
      },
      { passive: true }
    );

    dom.canvas.addEventListener(
      'touchend',
      () => {
        if (this.estado !== ESTADOS.JUGANDO || swipeConsumido) return;
        const elapsed = performance.now() - touchStartTime;
        if (elapsed < 230) {
          // Toque rápido salta
          this.solicitarSalto();
        }
      },
      { passive: true }
    );

    // Personalización de nombre y selección de avatar 3D
    dom.inputPlayerName.addEventListener('input', () => {
      this.playerName = dom.inputPlayerName.value.trim();
      guardarStorage(STORAGE_PLAYER_KEY, this.playerName);
      this.actualizarHighscoreUI();
    });

    dom.avatarSelector.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target.closest('.avatar-option') : null;
      if (!target) return;
      const avatarId = target.getAttribute('data-avatar');
      if (avatarId && AVATARES[avatarId]) {
        this.audio.desbloquear();
        this.audio.cambioCarril();
        this.aplicarAvatar(avatarId);
      }
    });

    if (dom.worldSelector) {
      dom.worldSelector.addEventListener('click', (e) => {
        const target = e.target instanceof Element ? e.target.closest('.world-option') : null;
        if (!target) return;
        const worldMode = target.getAttribute('data-world');
        if (worldMode && (worldMode === 'tour' || MUNDOS[worldMode])) {
          this.audio.desbloquear();
          this.audio.cambioCarril();
          this.seleccionarMundoModo(worldMode, false);
        }
      });
    }

    if (dom.difficultySelector) {
      dom.difficultySelector.addEventListener('click', (e) => {
        const target = e.target instanceof Element ? e.target.closest('.diff-option') : null;
        if (!target) return;
        const diffId = target.getAttribute('data-difficulty');
        if (diffId && DIFICULTADES[diffId]) {
          this.audio.desbloquear();
          this.audio.cambioCarril();
          this.seleccionarDificultad(diffId, false);
        }
      });
    }

    // Botones de interfaz, reglas y tabla de puntos
    dom.btnStart.addEventListener('click', () => {
      this.audio.desbloquear();
      this.iniciarPartida();
    });
    dom.btnRules.addEventListener('click', () => {
      dom.modalRules.classList.remove('hidden');
    });
    dom.btnRulesPause.addEventListener('click', () => {
      dom.modalRules.classList.remove('hidden');
    });
    dom.btnCloseRules.addEventListener('click', () => {
      dom.modalRules.classList.add('hidden');
    });
    dom.btnRanking.addEventListener('click', () => {
      this.abrirRanking(null);
    });
    dom.btnRankingOver.addEventListener('click', () => {
      this.abrirRanking(this.lastRunTs || null);
    });
    dom.btnCloseRanking.addEventListener('click', () => {
      dom.modalRanking.classList.add('hidden');
    });
    dom.btnRestart.addEventListener('click', () => {
      this.audio.desbloquear();
      this.iniciarPartida();
    });
    dom.btnRestartPause.addEventListener('click', () => {
      this.audio.desbloquear();
      this.iniciarPartida();
    });
    dom.btnResume.addEventListener('click', () => this.alternarPausa());
    dom.btnPause.addEventListener('click', () => this.alternarPausa());
    dom.btnMenu.addEventListener('click', () => this.volverAlMenu());
    if (dom.btnLeavePause) {
      dom.btnLeavePause.addEventListener('click', () => this.salirDeSalaOnline('Saliste de la competencia en línea'));
    }
    dom.btnMute.addEventListener('click', () => {
      this.audio.desbloquear();
      this.audio.alternarMute();
    });

    window.addEventListener('resize', () => this.onResize());
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / Math.max(1, h);

    // Ajustar FOV dinámicamente en pantallas móviles verticales para ver los 3 carriles con claridad
    const fov = aspect < 0.85 ? THREE.MathUtils.clamp(58 + (0.85 - aspect) * 48, 58, 82) : 56;
    this.baseFov = fov;
    this.camera.fov = fov;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  moverCarril(dir) {
    const nuevo = THREE.MathUtils.clamp(this.targetLane + dir, 0, 2);
    if (nuevo !== this.targetLane) {
      this.targetLane = nuevo;
      this.laneLean = -dir * 0.34;
      this.camRoll = -dir * 0.036;
      this.audio.cambioCarril();
      if (this.estado === ESTADOS.JUGANDO) {
        this.emitWorldFX('lane', dir);
      }
    }
  }

  solicitarSalto() {
    this.jumpBufferTimer = INPUT_BUFFER_TIME;
  }

  solicitarDeslizar() {
    this.slideBufferTimer = INPUT_BUFFER_TIME;
  }

  // ==========================================================================
  // 9. PERFIL DEL JUGADOR, AVATARES Y CICLO DE ESTADOS DEL JUEGO
  // ==========================================================================

  obtenerNombreJugador() {
    const limpio = (this.playerName || '').trim();
    return limpio || 'Repartidor';
  }

  cargarRanking() {
    try {
      const raw = leerStorage(STORAGE_RANKING_KEY, '[]');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  guardarRanking() {
    guardarStorage(STORAGE_RANKING_KEY, JSON.stringify(this.ranking));
  }

  obtenerRecordJugador(nombre) {
    const clave = nombre.trim().toLowerCase();
    let best = 0;
    for (const r of this.ranking) {
      if (String(r.name || '').trim().toLowerCase() === clave && r.score > best) {
        best = r.score;
      }
    }
    if (clave === 'repartidor' && this.ranking.length === 0) {
      best = Math.max(best, this.highScore);
    }
    return best;
  }

  registrarPuntuacion(nombre, avatarId, score, deliveries, level = 1, worldId = 'ciudad', difficultyId = 'normal') {
    const ahora = Date.now();
    this.ranking.push({
      name: nombre,
      avatar: AVATARES[avatarId] ? avatarId : 'rayo',
      score,
      deliveries,
      level,
      world: MUNDOS[worldId] ? worldId : 'ciudad',
      difficulty: DIFICULTADES[difficultyId] ? difficultyId : 'normal',
      ts: ahora,
    });
    this.ranking.sort((a, b) => b.score - a.score || b.deliveries - a.deliveries);
    if (this.ranking.length > 15) {
      this.ranking.length = 15;
    }
    this.guardarRanking();
    return ahora;
  }

  obtenerDificultad() {
    return DIFICULTADES[this.difficultyId] || DIFICULTADES.normal;
  }

  vibrar(patron) {
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    try {
      navigator.vibrate(patron);
    } catch {
      // Algunos navegadores restringen la vibración sin gesto previo o en modo ahorro
    }
  }

  seleccionarDificultad(diffId, omitReset = false) {
    const cfg = DIFICULTADES[diffId] || DIFICULTADES.normal;
    this.difficultyId = cfg.id;
    guardarStorage(STORAGE_DIFFICULTY_KEY, cfg.id);

    if (dom.difficultySelector) {
      const buttons = dom.difficultySelector.querySelectorAll('.diff-option');
      buttons.forEach((btn) => {
        const esActivo = btn.getAttribute('data-difficulty') === cfg.id;
        btn.classList.toggle('active', esActivo);
        btn.setAttribute('aria-checked', esActivo ? 'true' : 'false');
      });
    }

    if (!omitReset && this.estado === ESTADOS.INICIO) {
      this.resetGameState();
    }
  }

  seleccionarMundoModo(modo, omitReset = false) {
    const validModo = modo === 'tour' || MUNDOS[modo] ? modo : 'tour';
    this.selectedWorldMode = validModo;
    guardarStorage(STORAGE_WORLD_KEY, validModo);

    if (dom.worldSelector) {
      const buttons = dom.worldSelector.querySelectorAll('.world-option');
      buttons.forEach((btn) => {
        const esActivo = btn.getAttribute('data-world') === validModo;
        btn.classList.toggle('active', esActivo);
        btn.setAttribute('aria-checked', esActivo ? 'true' : 'false');
      });
    }

    const startWorld = validModo === 'tour' ? 'ciudad' : validModo;
    this.level = 1;
    this.aplicarMundo(startWorld);

    if (!omitReset && this.estado === ESTADOS.INICIO) {
      this.resetGameState();
    }
  }

  aplicarMundo(worldId) {
    const cfg = MUNDOS[worldId] || MUNDOS.ciudad;
    if (this.currentWorldId !== cfg.id) {
      this.worldRunTime = 0;
    }
    this.currentWorldId = cfg.id;

    if (this.skyTextures && this.skyTextures[cfg.id]) {
      this.scene.background = this.skyTextures[cfg.id];
    }
    if (this._baseFogColor) {
      this._baseFogColor.setHex(cfg.fog);
    }
    if (this.scene.fog && (!this.weatherId || this.weatherId === 'despejado')) {
      this.scene.fog.color.setHex(cfg.fog);
      if (this._curFogColor) this._curFogColor.setHex(cfg.fog);
    }
    if (this.hemiLight) {
      this.hemiLight.color.setHex(cfg.hemiSky);
      this.hemiLight.groundColor.setHex(cfg.hemiGround);
    }
    if (this.sunLight) {
      this.sunLight.color.setHex(cfg.sunColor);
      this.sunLight.intensity = cfg.sunIntensity * (this.weatherSunMult ?? 1);
    }
    if (this.parapetMaterial) this.parapetMaterial.color.setHex(cfg.parapet);
    if (this.copingMaterial) this.copingMaterial.color.setHex(cfg.coping);
    if (this.edgeWarnMaterial) this.edgeWarnMaterial.color.setHex(cfg.warn);

    if (this.horizonGroups) {
      for (const wId of ORDEN_MUNDOS) {
        if (this.horizonGroups[wId]) {
          this.horizonGroups[wId].visible = wId === cfg.id;
        }
      }
    }

    if (this.streetPlane) {
      this.streetPlane.position.y = cfg.streetY;
    }
    if (this.streetPlaneMat) {
      this.streetPlaneMat.color.setHex(cfg.streetColor);
      const nextGroundMap =
        cfg.id === 'ciudad' ? null : (this.worldTextureSets[cfg.id]?.groundMap || null);
      if (this.streetPlaneMat.map !== nextGroundMap) {
        this.streetPlaneMat.map = nextGroundMap;
        this.streetPlaneMat.needsUpdate = true;
      }
    }

    this.actualizarHorizonteDecorativo();
    this.actualizarHUD();
  }

  aplicarAvatar(avatarId) {
    const av = AVATARES[avatarId] || AVATARES.rayo;
    this.avatarId = av.id;
    guardarStorage(STORAGE_AVATAR_KEY, av.id);

    // Actualizar colores y rasgos 3D del personaje en tiempo real
    const { mats, headVariants, packVariants, scarfGroup } = this.player;
    mats.matChaqueta.color.setHex(av.chaqueta);
    mats.matPantalon.color.setHex(av.pantalon);
    mats.matPiel.color.setHex(av.piel);
    mats.matPelo.color.setHex(av.pelo);
    mats.matMochila.color.setHex(av.mochila);
    mats.matMochilaTapa.color.setHex(av.tapa);
    mats.matGorra.color.setHex(av.gorra);
    mats.matFranja.emissive.setHex(av.franja);
    mats.matTenis.color.setHex(av.tenis);

    if (headVariants) {
      for (const [key, grp] of Object.entries(headVariants)) {
        grp.visible = key === av.id;
      }
    }
    if (packVariants) {
      for (const [key, grp] of Object.entries(packVariants)) {
        grp.visible = key === av.id;
      }
    }
    if (scarfGroup) {
      scarfGroup.visible = av.id === 'fuego';
    }

    // Actualizar selectores UI y mini insignias en HUD / Game Over
    const buttons = dom.avatarSelector.querySelectorAll('.avatar-option');
    buttons.forEach((btn) => {
      const esActivo = btn.getAttribute('data-avatar') === av.id;
      btn.classList.toggle('active', esActivo);
      btn.setAttribute('aria-checked', esActivo ? 'true' : 'false');
    });

    for (const dot of [dom.hudAvatarDot, dom.overAvatarDot]) {
      if (!dot) continue;
      dot.style.setProperty('--c1', av.c1);
      dot.style.setProperty('--c2', av.c2);
    }
  }

  abrirRanking(highlightTs = null) {
    dom.rankingList.innerHTML = '';
    if (this.ranking.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'ranking-empty';
      empty.textContent = 'Aún no hay repartos registrados. ¡Sé el primero en correr!';
      dom.rankingList.appendChild(empty);
    } else {
      const top = this.ranking.slice(0, 10);
      top.forEach((entry, idx) => {
        const av = AVATARES[entry.avatar] || AVATARES.rayo;
        const row = document.createElement('div');
        row.className = 'ranking-row';
        if (highlightTs && entry.ts === highlightTs) {
          row.classList.add('is-current');
        }

        const rank = document.createElement('span');
        rank.className = 'ranking-rank';
        rank.textContent = `#${idx + 1}`;

        const dot = document.createElement('span');
        dot.className = 'avatar-mini';
        dot.style.setProperty('--c1', av.c1);
        dot.style.setProperty('--c2', av.c2);

        const info = document.createElement('div');
        info.className = 'ranking-player';

        const nameEl = document.createElement('span');
        nameEl.className = 'ranking-name';
        nameEl.textContent = entry.name || 'Repartidor';

        const metaEl = document.createElement('span');
        metaEl.className = 'ranking-meta';
        const mundoNombre = MUNDOS[entry.world]?.nombre || 'AZOTEAS';
        const diffInfo = DIFICULTADES[entry.difficulty];
        const diffSuffix = diffInfo ? ` · ${diffInfo.nombre}` : '';
        metaEl.textContent = `${av.nombre} · N${entry.level || 1} ${mundoNombre}${diffSuffix} · ${entry.deliveries} ${entry.deliveries === 1 ? 'entrega' : 'entregas'}`;

        info.append(nameEl, metaEl);

        const scoreEl = document.createElement('span');
        scoreEl.className = 'ranking-score';
        scoreEl.textContent = `${Number(entry.score || 0).toLocaleString('es-ES')} PTS`;

        row.append(rank, dot, info, scoreEl);
        dom.rankingList.appendChild(row);
      });
    }
    dom.modalRanking.classList.remove('hidden');
  }

  resetGameState() {
    // Limpiar edificios e ítems activos por completo antes de reconstruir el recorrido
    for (const b of this.buildingPool) {
      this.liberarItemsDeEdificio(b);
      b.active = false;
      b.group.visible = false;
    }
    for (const pool of [
      this.lowObstaclePool,
      this.highObstaclePool,
      this.clockPool,
      this.deliveryPool,
      this.powerupPool,
    ]) {
      for (const item of pool) {
        item.visible = false;
      }
    }
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }

    this.targetLane = 1;
    this.playerX = LANES[1];
    this.playerY = 0;
    this.playerZ = 0;
    this.velY = 0;
    this.onGround = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.slideBufferTimer = 0;
    this.slideTimer = 0;
    this.squashY = 1;
    this.laneLean = 0;
    this.runCycle = 0;
    this.lastStepHalf = -1;
    this.trickParticleTimer = 0;

    this.timeLeft = INITIAL_TIME;
    this.deliveries = 0;
    this.comboCount = 0;
    this.maxCombo = 0;
    this.lastComboDisplayed = 0;
    this.level = 1;
    this.distanceScore = 0;
    this.bonusScore = 0;
    this.speed = this.obtenerDificultad().baseSpeed;
    this.buildingsSpawned = 0;
    this.buildingsSincePowerup = 1;
    this.shieldTimer = 0;
    this.magnetTimer = 0;
    this.powerupsCollected = 0;
    this.shakeIntensity = 0;
    this.shakeTime = 0;
    this.camDip = 0;
    this.camPitch = 0;
    this.camRoll = 0;
    this.camBaseX = 0;
    this.camBaseY = 4.9;
    this.hitstopTimer = 0;
    this.tricksCount = 0;
    this.clocksCollected = 0;
    this.worldRunTime = 0;
    this.weatherId = 'despejado';
    this.weatherTimer = 11.5;
    this.adverseWeatherTime = 0;
    this.lightningTimer = 4.0;
    this.flashAlpha = 0;
    this.weatherFogNear = 44;
    this.weatherFogFar = 132;
    this.weatherSunMult = 1.0;
    this.weatherHemiMult = 1.0;
    this.weatherRainOpacity = 0;
    this.weatherMistAlpha = 0;
    if (this.rainMesh) this.rainMesh.visible = false;
    if (dom.weatherOverlay) {
      dom.weatherOverlay.style.setProperty('--mist-alpha', '0');
      dom.weatherOverlay.style.setProperty('--flash-alpha', '0');
    }
    this.unlockedMilestones = new Set();
    if (this.playerShieldGroup) this.playerShieldGroup.visible = false;
    if (this.playerMagnetGroup) this.playerMagnetGroup.visible = false;
    if (dom.comboCard) {
      dom.comboCard.style.setProperty('--combo-scale', '1');
      dom.comboCard.classList.remove('combo-tier-1', 'combo-tier-2', 'combo-tier-3', 'combo-pop', 'combo-broken');
      dom.comboCard.classList.add('combo-idle');
    }

    // Aplicar mundo inicial antes de colocar las plataformas del recorrido
    const startWorld = this.selectedWorldMode === 'tour' ? 'ciudad' : this.selectedWorldMode;
    this.aplicarMundo(startWorld);

    // Restablecer el horizonte de todos los mundos a z = 0
    if (this.horizonTracks) {
      for (const wId of ORDEN_MUNDOS) {
        for (const track of this.horizonTracks[wId]) {
          for (const d of track.items) {
            d.z = d.z0;
          }
        }
      }
    }
    this.actualizarHorizonteDecorativo();

    // Azotea inicial larga y segura
    const inicial = this.colocarEdificio(10, 44, true);
    this.furthestZ = inicial ? inicial.zEnd : -34;
    this.generarSiguientesEdificios();

    // Posicionar jugador, luz y cámara sin desfase de fotogramas
    this.player.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.player.root.rotation.set(0, 0, 0);
    this.player.bodyPivot.position.set(0, 0, 0);
    this.player.bodyPivot.scale.set(1, 1, 1);
    this.player.bodyPivot.rotation.set(0, 0, 0);
    this.animarRepartidor(0);

    this.sunLight.position.set(this.playerX + 14, 24, this.playerZ + 8);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ - 12);
    this.sunLight.target.updateMatrixWorld();

    if (this.estado !== ESTADOS.INICIO) {
      this.camera.position.set(0, 4.9, 8.6);
      this.camera.lookAt(0, 1.25, -9.0);
    }

    this.actualizarHUD();
  }

  iniciarPartida() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const esOnline = this.online && this.online.mode === 'player';
    this.estado = ESTADOS.JUGANDO;
    this.resetGameState();
    this.camera.position.set(0, 4.9, 8.6);
    this.camera.lookAt(0, 1.25, -9.0);
    if (this.clock) {
      this.clock.getDelta();
    }

    dom.hudPlayerName.textContent = this.obtenerNombreJugador().toUpperCase();
    dom.screenStart.classList.add('hidden');
    dom.screenPause.classList.add('hidden');
    dom.screenGameOver.classList.add('hidden');
    dom.modalRanking.classList.add('hidden');
    dom.modalRules.classList.add('hidden');
    if (dom.modalOnlineRoom) dom.modalOnlineRoom.classList.add('hidden');
    if (dom.modalOnlineJoin) dom.modalOnlineJoin.classList.add('hidden');
    dom.hud.classList.remove('hidden');
    if (dom.onlineHud) {
      dom.onlineHud.classList.toggle('hidden', !esOnline);
    }
    if (dom.btnRestartPause) dom.btnRestartPause.classList.toggle('hidden', esOnline);
    if (dom.btnLeavePause) dom.btnLeavePause.classList.toggle('hidden', !esOnline);
    dom.toastLayer.innerHTML = '';
    if (dom.onlineElimLayer) dom.onlineElimLayer.innerHTML = '';
    if (dom.badgeLayer) dom.badgeLayer.innerHTML = '';
    if (esOnline) {
      this.actualizarOnlineHud();
    }
  }

  alternarPausa() {
    if (this.estado === ESTADOS.JUGANDO) {
      this.estado = ESTADOS.PAUSA;
      this.vibrar(0);
      dom.screenPause.classList.remove('hidden');
    } else if (this.estado === ESTADOS.PAUSA) {
      this.estado = ESTADOS.JUGANDO;
      dom.screenPause.classList.add('hidden');
      this.clock.getDelta();
    }
  }

  volverAlMenu() {
    this.estado = ESTADOS.INICIO;
    this.vibrar(0);
    this.resetGameState();
    this.actualizarHighscoreUI();
    dom.screenGameOver.classList.add('hidden');
    dom.screenPause.classList.add('hidden');
    dom.modalRanking.classList.add('hidden');
    dom.hud.classList.add('hidden');
    if (dom.onlineHud) dom.onlineHud.classList.add('hidden');
    if (dom.powerupHud) dom.powerupHud.classList.add('hidden');
    if (dom.badgeLayer) dom.badgeLayer.innerHTML = '';
    if (dom.onlineElimLayer) dom.onlineElimLayer.innerHTML = '';
    dom.screenStart.classList.remove('hidden');
  }

  terminarPartida(motivo) {
    if (this.estado === ESTADOS.FIN) return;
    this.estado = ESTADOS.FIN;
    this.comboCount = 0;
    this.shieldTimer = 0;
    this.magnetTimer = 0;
    if (this.playerShieldGroup) this.playerShieldGroup.visible = false;
    if (this.playerMagnetGroup) this.playerMagnetGroup.visible = false;

    const nombre = this.obtenerNombreJugador();
    const totalScore = Math.floor(this.distanceScore + this.bonusScore);
    const prevPersonalBest = this.obtenerRecordJugador(nombre);
    const esNuevoRecord = totalScore > prevPersonalBest && totalScore > 0;
    const personalBest = Math.max(prevPersonalBest, totalScore);

    const diff = this.obtenerDificultad();
    this.lastRunTs = this.registrarPuntuacion(
      nombre,
      this.avatarId,
      totalScore,
      this.deliveries,
      this.level,
      this.currentWorldId,
      diff.id
    );

    if (totalScore > this.highScore) {
      this.highScore = totalScore;
      guardarStorage(STORAGE_HIGHSCORE_KEY, this.highScore);
    }
    this.actualizarHighscoreUI();

    // Si estamos en competencia en línea, notificar al administrador y pasar a sala de espectador
    if (this.online && this.online.mode === 'player') {
      this.online.lastRunSummary = {
        score: totalScore,
        deliveries: this.deliveries,
        maxCombo: this.maxCombo || 0,
        team: this.online.myTeam,
        reason: motivo,
      };
      this.enviarAlHost({
        type: 'player_eliminated',
        reason: motivo,
        score: totalScore,
        deliveries: this.deliveries,
        level: this.level,
        maxCombo: this.maxCombo || 0,
      });
      dom.hud.classList.add('hidden');
      dom.screenPause.classList.add('hidden');
      if (dom.onlineHud) dom.onlineHud.classList.add('hidden');
      if (dom.powerupHud) dom.powerupHud.classList.add('hidden');
      this.renderSalaJugador();
      if (dom.modalOnlineRoom) dom.modalOnlineRoom.classList.remove('hidden');
      return;
    }

    dom.gameoverReason.textContent = motivo;
    dom.overPlayerName.textContent = nombre;
    if (dom.overWorldBadge) {
      const worldInfo = MUNDOS[this.currentWorldId] || MUNDOS.ciudad;
      dom.overWorldBadge.textContent = `NIVEL ${this.level} · ${worldInfo.nombre} · ${diff.etiqueta}`;
    }
    dom.overScore.textContent = totalScore.toLocaleString('es-ES');
    dom.overDeliveries.textContent = String(this.deliveries);
    if (dom.overMaxCombo) dom.overMaxCombo.textContent = `×${this.maxCombo || 0}`;
    dom.overHighscore.textContent = personalBest.toLocaleString('es-ES');
    dom.newRecordBadge.classList.toggle('hidden', !esNuevoRecord);

    dom.hud.classList.add('hidden');
    if (dom.powerupHud) dom.powerupHud.classList.add('hidden');
    dom.screenGameOver.classList.remove('hidden');
  }

  actualizarHighscoreUI() {
    const personal = this.obtenerRecordJugador(this.obtenerNombreJugador());
    dom.startHighscore.textContent = `${personal.toLocaleString('es-ES')} PTS`;
  }

  actualizarHUD() {
    const t = Math.max(0, this.timeLeft);
    if (dom.hudTime) dom.hudTime.textContent = `${t.toFixed(1)}s`;
    if (dom.timerCard) dom.timerCard.classList.toggle('timer-warning', t <= 7.0);
    if (dom.hudDeliveries) dom.hudDeliveries.textContent = String(this.deliveries);

    const combo = this.comboCount || 0;
    if (dom.hudCombo) {
      dom.hudCombo.textContent = combo > 0 ? `×${combo}` : '0';
    }
    if (dom.comboCard) {
      const scale = combo > 0 ? Math.min(1.28, 1 + (combo - 1) * 0.055) : 1;
      dom.comboCard.style.setProperty('--combo-scale', scale.toFixed(3));
      dom.comboCard.classList.toggle('combo-idle', combo === 0);
      dom.comboCard.classList.toggle('combo-tier-1', combo === 1);
      dom.comboCard.classList.toggle('combo-tier-2', combo >= 2 && combo <= 3);
      dom.comboCard.classList.toggle('combo-tier-3', combo >= 4);

      if (combo !== this.lastComboDisplayed) {
        if (combo > (this.lastComboDisplayed || 0) && combo > 0) {
          dom.comboCard.classList.remove('combo-broken', 'combo-pop');
          void dom.comboCard.offsetWidth;
          dom.comboCard.classList.add('combo-pop');
        } else if (combo === 0 && (this.lastComboDisplayed || 0) >= 2) {
          dom.comboCard.classList.remove('combo-pop', 'combo-broken');
          void dom.comboCard.offsetWidth;
          dom.comboCard.classList.add('combo-broken');
          window.setTimeout(() => {
            dom.comboCard?.classList.remove('combo-broken');
          }, 420);
        }
        this.lastComboDisplayed = combo;
      }
    }

    // Actualizar indicadores visuales de Power-Ups activos
    const hasShield = (this.shieldTimer || 0) > 0;
    const hasMagnet = (this.magnetTimer || 0) > 0;
    if (dom.powerupHud) {
      dom.powerupHud.classList.toggle('hidden', !hasShield && !hasMagnet);
    }
    if (dom.pwShield) {
      dom.pwShield.classList.toggle('hidden', !hasShield);
      if (hasShield) {
        dom.pwShieldTime.textContent = `${this.shieldTimer.toFixed(1)}s`;
        dom.pwShieldBar.style.width = `${Math.min(100, (this.shieldTimer / SHIELD_DURATION) * 100)}%`;
        dom.pwShield.classList.toggle('pw-expiring', this.shieldTimer <= 2.0);
      }
    }
    if (dom.pwMagnet) {
      dom.pwMagnet.classList.toggle('hidden', !hasMagnet);
      if (hasMagnet) {
        dom.pwMagnetTime.textContent = `${this.magnetTimer.toFixed(1)}s`;
        dom.pwMagnetBar.style.width = `${Math.min(100, (this.magnetTimer / MAGNET_DURATION) * 100)}%`;
        dom.pwMagnet.classList.toggle('pw-expiring', this.magnetTimer <= 2.0);
      }
    }

    if (dom.hudLevel) dom.hudLevel.textContent = `NIVEL ${this.level}`;
    if (dom.hudWorld) {
      dom.hudWorld.textContent = (MUNDOS[this.currentWorldId] || MUNDOS.ciudad).nombre;
    }
    if (dom.hudWeather) {
      const climaCfg = CLIMAS[this.weatherId] || CLIMAS.despejado;
      const textoClima =
        this.currentWorldId === 'desierto' && this.weatherId === 'tormenta'
          ? 'TORMENTA DE ARENA'
          : this.currentWorldId === 'desierto' && this.weatherId === 'lluvia'
            ? 'BRUMA CÁLIDA'
            : climaCfg.nombre;
      dom.hudWeather.textContent = textoClima;
    }
    if (dom.worldCard) {
      dom.worldCard.classList.toggle('weather-lluvia', this.weatherId === 'lluvia');
      dom.worldCard.classList.toggle('weather-niebla', this.weatherId === 'niebla');
      dom.worldCard.classList.toggle('weather-tormenta', this.weatherId === 'tormenta');
    }
    const score = Math.floor(this.distanceScore + this.bonusScore);
    if (dom.hudScore) dom.hudScore.textContent = score.toLocaleString('es-ES');
  }

  mostrarToast(texto, tipo) {
    const el = document.createElement('div');
    el.className = `game-toast ${tipo}`;
    el.textContent = texto;
    dom.toastLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 950);
  }

  crearIconoBadgeSVG(icono) {
    const paths = {
      trophy:
        '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM5 5h2v3a3 3 0 01-2-3zm14 0h-2v3a3 3 0 002-3z" stroke-linecap="round" stroke-linejoin="round"/>',
      flame:
        '<path d="M12 3c.5 3.2-2.5 5-2.5 8a3.5 3.5 0 007 0c0-2.5-1.5-4.4-2.5-6-.6 1.5-1.4 2.2-2 2.5C12.3 5.7 12.2 4.2 12 3zm0 18a6.5 6.5 0 01-6.5-6.5c0-3.2 2.2-5.7 4-7.5" stroke-linecap="round" stroke-linejoin="round"/>',
      bolt:
        '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" stroke-linejoin="round"/>',
      clock:
        '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9.5 2h5" stroke-linecap="round"/>',
      compass:
        '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5.5-5.5 2 2-5.5 5.5-2z" stroke-linejoin="round"/>',
    };
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true">${paths[icono] || paths.trophy}</svg>`;
  }

  desbloquearHito(hitoId) {
    if (!this.unlockedMilestones) {
      this.unlockedMilestones = new Set();
    }
    if (this.unlockedMilestones.has(hitoId)) return;
    const cfg = HITOS_CONFIG[hitoId];
    if (!cfg) return;

    this.unlockedMilestones.add(hitoId);
    if (cfg.bonus) {
      this.bonusScore += cfg.bonus;
    }
    this.audio.hito();
    this.mostrarBadge(cfg);
  }

  mostrarBadge(cfg) {
    if (!dom.badgeLayer) return;
    // Limitar a 3 badges simultáneos en pantalla para mantener despejado el campo visual
    while (dom.badgeLayer.children.length >= 3) {
      dom.badgeLayer.firstElementChild?.remove();
    }

    const badge = document.createElement('div');
    badge.className = `milestone-badge ${cfg.tema || 'badge-gold'}`;

    const iconWrap = document.createElement('div');
    iconWrap.className = 'milestone-badge-icon';
    iconWrap.innerHTML = this.crearIconoBadgeSVG(cfg.icono);

    const body = document.createElement('div');
    body.className = 'milestone-badge-body';

    const eyebrow = document.createElement('span');
    eyebrow.className = 'milestone-badge-eyebrow';
    eyebrow.textContent = cfg.eyebrow || 'Hito desbloqueado';

    const title = document.createElement('span');
    title.className = 'milestone-badge-title';
    title.textContent = cfg.titulo;

    const sub = document.createElement('span');
    sub.className = 'milestone-badge-sub';
    sub.textContent = cfg.sub;

    body.append(eyebrow, title, sub);

    const bar = document.createElement('span');
    bar.className = 'milestone-badge-bar';

    badge.append(iconWrap, body, bar);
    dom.badgeLayer.appendChild(badge);

    const limpiar = () => {
      if (badge.parentNode) badge.remove();
    };
    badge.addEventListener('animationend', (e) => {
      if (e.target === badge) limpiar();
    });
    window.setTimeout(limpiar, 3600);
  }

  // ==========================================================================
  // 10. SIMULACIÓN POR FOTOGRAMA (FÍSICAS, COLISIONES, ANIMACIÓN Y CÁMARA)
  // ==========================================================================

  hayAzoteaDebajo(x, z) {
    const halfW = ROOFTOP_WIDTH * 0.5 - 0.15;
    if (Math.abs(x) > halfW) return false;
    for (const b of this.buildingPool) {
      if (!b.active) continue;
      if (z <= b.zStart + 0.35 && z >= b.zEnd - 0.35) {
        return true;
      }
    }
    return false;
  }

  updatePlaying(dt, elapsed) {
    // Hitstop breve tras colisión
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Temporizador
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.actualizarHUD();
      this.audio.choque();
      this.terminarPartida('TIEMPO AGOTADO');
      return;
    }

    // Temporizadores de Power-Ups activos
    if (this.shieldTimer > 0) {
      this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    }
    if (this.magnetTimer > 0) {
      this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    }
    if (this.playerShieldGroup) {
      const activo = this.shieldTimer > 0;
      this.playerShieldGroup.visible = activo;
      if (activo) {
        const blink = this.shieldTimer <= 1.8 ? 0.5 + Math.sin(elapsed * 22) * 0.4 : 1;
        this.playerShieldMat.opacity = 0.24 * blink;
        this.playerShieldRing.rotation.z += dt * 4.5;
        this.playerShieldRing.rotation.y += dt * 2.2;
        const pulse = 1 + Math.sin(elapsed * 8) * 0.04;
        this.playerShieldGroup.scale.setScalar(pulse);
      }
    }
    if (this.playerMagnetGroup) {
      const activo = this.magnetTimer > 0;
      this.playerMagnetGroup.visible = activo;
      if (activo) {
        const blink = this.magnetTimer <= 1.8 ? 0.5 + Math.sin(elapsed * 22) * 0.4 : 1;
        this.playerMagnetMat.opacity = 0.78 * blink;
        this.playerMagnetGroup.rotation.y += dt * 5.2;
        const pulse = 1 + Math.sin(elapsed * 10) * 0.08;
        this.playerMagnetGroup.scale.setScalar(pulse);
      }
    }

    // Avance automático hacia -Z y seguimiento de supervivencia por mundo
    const stepZ = this.speed * dt;
    this.playerZ -= stepZ;
    this.distanceScore += stepZ * 1.8;
    this.worldRunTime = (this.worldRunTime || 0) + dt;
    const diff = this.obtenerDificultad();
    if (this.worldRunTime >= 14.0) {
      this.desbloquearHito(`survivor_${this.currentWorldId}`);
    }
    if (this.speed >= diff.maxSpeed - 0.05) {
      this.desbloquearHito('max_speed');
    }

    // Enviar progreso periódico al servidor PeerJS anfitrión en competencia en línea
    if (this.online && this.online.mode === 'player') {
      this.online.progressAccum = (this.online.progressAccum || 0) + dt;
      if (this.online.progressAccum >= 0.9) {
        this.online.progressAccum = 0;
        this.enviarAlHost({
          type: 'player_progress',
          score: Math.floor(this.distanceScore + this.bonusScore),
          deliveries: this.deliveries,
          level: this.level,
          maxCombo: this.maxCombo || 0,
        });
      }
    }

    // Interpolación suave entre carriles (lerp exponencial independiente de FPS)
    const targetX = LANES[this.targetLane];
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, 15, dt);
    this.laneLean = THREE.MathUtils.damp(this.laneLean, 0, 10, dt);

    // Temporizadores de input buffer y coyote time
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.slideBufferTimer > 0) this.slideBufferTimer -= dt;
    if (this.onGround) this.coyoteTimer = COYOTE_TIME;
    else if (this.coyoteTimer > 0) this.coyoteTimer -= dt;

    // Ejecutar salto si hay buffer y estamos en suelo o en coyote time
    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.velY = JUMP_VELOCITY;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.slideTimer = 0; // Cancelar deslizamiento al saltar
      this.squashY = 1.24;
      // Cabeceo suave ascendente y micro-shake al saltar
      this.camDip = 0.14;
      this.camPitch = 0.036;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.085);
      this.audio.salto();
      this.vibrar(18);
      this.emitWorldFX('jump');
      this.tricksCount = (this.tricksCount || 0) + 1;
      if (this.tricksCount >= 15) {
        this.desbloquearHito('acrobat_15');
      }
    }

    // Ejecutar deslizamiento (en aire actúa también como caída rápida)
    if (this.slideBufferTimer > 0) {
      this.slideBufferTimer = 0;
      if (this.onGround) {
        this.slideTimer = SLIDE_DURATION;
        this.squashY = 0.72;
        this.camDip = -0.2;
        this.camPitch = -0.022;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.055);
        this.audio.deslizar();
        this.emitWorldFX('slide');
      } else {
        // Fast-fall en el aire para aterrizar rápido y encadenar parkour
        this.velY = Math.min(this.velY, -18.5);
        this.slideTimer = SLIDE_DURATION * 0.75;
        this.camDip = -0.14;
        this.camPitch = -0.028;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.06);
        this.audio.deslizar();
        this.emitWorldFX('slide');
      }
      this.tricksCount = (this.tricksCount || 0) + 1;
      if (this.tricksCount >= 15) {
        this.desbloquearHito('acrobat_15');
      }
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      this.trickParticleTimer = (this.trickParticleTimer || 0) + dt;
      if (this.trickParticleTimer >= 0.032) {
        this.trickParticleTimer = 0;
        this.emitWorldFX('slide');
      }
    } else {
      this.trickParticleTimer = 0;
    }

    // Gravedad y detección de suelo de azoteas
    const sobreAzotea = this.hayAzoteaDebajo(this.playerX, this.playerZ);
    const prevY = this.playerY;

    if (!this.onGround || !sobreAzotea) {
      this.velY -= GRAVITY * dt;
      this.playerY += this.velY * dt;

      if (sobreAzotea && prevY >= -0.25 && this.playerY <= 0 && this.velY <= 0) {
        // Aterrizaje limpio sobre una azotea con compresión de cámara
        this.playerY = 0;
        this.velY = 0;
        this.onGround = true;
        this.squashY = 0.76;
        this.camDip = -0.26;
        this.camPitch = -0.04;
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.13);
        this.audio.aterrizaje();
        this.emitWorldFX('land');
      } else {
        this.onGround = false;
      }
    } else {
      this.playerY = 0;
      this.velY = 0;
    }

    // Derrota por caída al vacío entre edificios
    if (this.playerY < -6.2) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
      this.camPitch = -0.07;
      this.audio.caida();
      this.terminarPartida('CAÍSTE AL VACÍO');
      return;
    }

    // Recuperar squash-and-stretch suavemente
    this.squashY = THREE.MathUtils.damp(this.squashY, 1.0, 12, dt);

    // Animar pose del repartidor (corriendo, saltando o deslizándose)
    this.animarRepartidor(dt);

    // Reciclar edificios que quedaron detrás de la cámara y generar nuevos al frente
    for (const b of this.buildingPool) {
      if (b.active && b.zEnd > this.playerZ + 18) {
        this.liberarItemsDeEdificio(b);
        b.active = false;
        b.group.visible = false;
      }
    }
    this.generarSiguientesEdificios();

    // Desplazar horizonte decorativo acompañando al jugador
    this.actualizarHorizonteDecorativo();

    // Comprobar colisiones con obstáculos, relojes y zonas de entrega
    if (this.evaluarInteracciones(dt, elapsed)) {
      return;
    }

    this.actualizarHUD();
  }

  animarRepartidor(dt) {
    this.player.root.position.set(this.playerX, this.playerY, this.playerZ);

    const isSliding = this.slideTimer > 0 && this.onGround;
    const invXZ = 1 / Math.sqrt(Math.max(0.55, this.squashY));

    if (isSliding) {
      // Pose encogida/deslizándose debajo de tuberías altas
      this.player.bodyPivot.scale.set(1.06, 0.48, 1.12);
      this.player.bodyPivot.rotation.set(0.55, 0, this.laneLean * 0.4);
      this.player.legL.rotation.x = -0.85;
      this.player.legR.rotation.x = -0.45;
      this.player.kneeL.rotation.x = 0.7;
      this.player.kneeR.rotation.x = 1.05;
      this.player.armL.rotation.x = 0.75;
      this.player.armR.rotation.x = 0.75;
      this.player.elbowL.rotation.x = -0.5;
      this.player.elbowR.rotation.x = -0.5;
      this.player.headGroup.rotation.set(-0.35, 0, 0);
    } else if (!this.onGround) {
      // Pose atlética en el aire
      this.player.bodyPivot.scale.set(invXZ, this.squashY, invXZ);
      this.player.bodyPivot.rotation.set(-0.14, 0, this.laneLean);
      this.player.legL.rotation.x = -0.55;
      this.player.legR.rotation.x = 0.45;
      this.player.kneeL.rotation.x = 1.05;
      this.player.kneeR.rotation.x = 0.35;
      this.player.armL.rotation.x = -0.85;
      this.player.armR.rotation.x = 0.45;
      this.player.elbowL.rotation.x = -0.75;
      this.player.elbowR.rotation.x = -0.95;
      this.player.headGroup.rotation.set(0.08, 0, 0);
    } else {
      // Ciclo de carrera animado con flexión natural de codos y rodillas
      this.runCycle += dt * this.speed * 0.92;
      const s = Math.sin(this.runCycle);
      const bob = Math.abs(Math.cos(this.runCycle)) * 0.085;

      const stepHalf = Math.floor(this.runCycle / Math.PI);
      if (stepHalf !== this.lastStepHalf) {
        this.lastStepHalf = stepHalf;
        this.audio.paso();
        if (this.estado === ESTADOS.JUGANDO) {
          this.emitWorldFX('run');
        }
      }

      this.player.bodyPivot.scale.set(invXZ, this.squashY, invXZ);
      this.player.bodyPivot.position.y = bob;
      this.player.bodyPivot.rotation.set(0.12, 0, this.laneLean + s * 0.04);

      this.player.legL.rotation.x = s * 0.85;
      this.player.legR.rotation.x = -s * 0.85;
      this.player.kneeL.rotation.x = Math.max(0.08, -s * 0.92 + 0.32);
      this.player.kneeR.rotation.x = Math.max(0.08, s * 0.92 + 0.32);

      this.player.armL.rotation.x = -s * 0.72;
      this.player.armR.rotation.x = s * 0.72;
      this.player.elbowL.rotation.x = -0.85 - Math.max(0, -s) * 0.4;
      this.player.elbowR.rotation.x = -0.85 - Math.max(0, s) * 0.4;

      this.player.headGroup.rotation.set(-0.08, -this.laneLean * 0.25, -s * 0.03);
    }

    // Dinámica secundaria de cabello, bufanda y cintas según velocidad
    const flutter = Math.sin(this.runCycle * 1.4);
    if (this.player.ponytailGroup) {
      this.player.ponytailGroup.rotation.x = 0.22 + flutter * 0.16;
    }
    if (this.player.scarfGroup) {
      this.player.scarfGroup.rotation.x = 0.14 + flutter * 0.18;
      this.player.scarfGroup.rotation.y = Math.cos(this.runCycle) * 0.14;
    }
    if (this.player.bandanaTailL && this.player.bandanaTailR) {
      this.player.bandanaTailL.rotation.x = flutter * 0.22;
      this.player.bandanaTailR.rotation.x = -flutter * 0.22;
    }

    // Sombra de contacto proyectada cuando hay azotea debajo
    const haySuelo = this.hayAzoteaDebajo(this.playerX, this.playerZ);
    this.contactShadow.visible = haySuelo && this.playerY >= -0.2;
    if (this.contactShadow.visible) {
      const factorAltura = THREE.MathUtils.clamp(1 - this.playerY / 4.2, 0.25, 1);
      this.contactShadow.position.set(this.playerX, 0.025, this.playerZ);
      this.contactShadow.scale.setScalar(factorAltura);
      this.contactShadow.material.opacity = 0.55 * factorAltura;
    }
  }

  evaluarInteracciones(dt, elapsed) {
    const isSliding = this.slideTimer > 0 && this.onGround;
    const pMinY = this.playerY;
    const pMaxY = this.playerY + (isSliding ? 0.78 : 1.72);
    const pHalfW = 0.34;
    const pHalfD = 0.32;

    // 1) Obstáculos bajos (con escudo de invulnerabilidad se destrozan al contacto)
    for (const obs of this.lowObstaclePool) {
      if (!obs.visible) continue;
      if (obs.userData.fan) obs.userData.fan.rotation.z += dt * 12;

      if (
        Math.abs(this.playerX - obs.position.x) < pHalfW + obs.userData.halfW &&
        Math.abs(this.playerZ - obs.position.z) < pHalfD + obs.userData.halfD &&
        pMaxY > obs.userData.minY &&
        pMinY < obs.userData.maxY
      ) {
        if (this.shieldTimer > 0) {
          obs.visible = false;
          this.bonusScore += 25;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
          this.audio.escudoImpacto();
          this.vibrar([38, 25, 22]);
          this.spawnParticles(obs.position.x, 0.9, obs.position.z, 0x38bdf8, 20, 8.8);
          this.mostrarToast('¡ESCUDO INVULNERABLE! +25 PTS', 'toast-powerup-shield');
          continue;
        }
        this.impactarObstaculo(obs.position);
        return true;
      }
    }

    // 2) Obstáculos altos (tuberías)
    for (const obs of this.highObstaclePool) {
      if (!obs.visible) continue;
      if (
        Math.abs(this.playerX - obs.position.x) < pHalfW + obs.userData.halfW &&
        Math.abs(this.playerZ - obs.position.z) < pHalfD + obs.userData.halfD &&
        pMaxY > obs.userData.minY &&
        pMinY < obs.userData.maxY
      ) {
        if (this.shieldTimer > 0) {
          obs.visible = false;
          this.bonusScore += 25;
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
          this.audio.escudoImpacto();
          this.vibrar([38, 25, 22]);
          this.spawnParticles(obs.position.x, 1.4, obs.position.z, 0x38bdf8, 20, 8.8);
          this.mostrarToast('¡ESCUDO INVULNERABLE! +25 PTS', 'toast-powerup-shield');
          continue;
        }
        this.impactarObstaculo(obs.position);
        return true;
      }
    }

    // 3) Relojes verdes (+5 segundos) con atracción magnética si el imán está activo
    for (const clk of this.clockPool) {
      if (!clk.visible || clk.userData.collected) continue;
      clk.rotation.y += dt * 3.0;

      if (
        this.magnetTimer > 0 &&
        clk.position.z >= this.playerZ - MAGNET_RADIUS &&
        clk.position.z <= this.playerZ + 2.5
      ) {
        clk.userData.magnetized = true;
        clk.position.x = THREE.MathUtils.damp(clk.position.x, this.playerX, 14, dt);
        clk.position.y = THREE.MathUtils.damp(clk.position.y, this.playerY + 0.95, 14, dt);
        clk.position.z = THREE.MathUtils.damp(clk.position.z, this.playerZ, 12, dt);
      } else if (!clk.userData.magnetized) {
        clk.position.y = clk.userData.baseY + Math.sin(elapsed * 4.2 + clk.position.z) * 0.14;
      }

      if (
        Math.abs(this.playerX - clk.position.x) < 1.05 &&
        Math.abs(this.playerZ - clk.position.z) < 1.15 &&
        Math.abs((this.playerY + 0.85) - clk.position.y) < 1.35
      ) {
        clk.userData.collected = true;
        clk.visible = false;
        this.timeLeft = Math.min(99.9, this.timeLeft + 5.0);
        this.clocksCollected = (this.clocksCollected || 0) + 1;
        this.audio.reloj();
        this.spawnParticles(clk.position.x, clk.position.y, clk.position.z, 0x34d399, 14, 6.2);
        this.mostrarToast('+5 SEGUNDOS', 'toast-time');
        if (this.clocksCollected >= 5) {
          this.desbloquearHito('time_hunter_5');
        }
      }
    }

    // 3b) Power-Ups temporales (Escudo invulnerable e Imán de relojes)
    for (const pw of this.powerupPool) {
      if (!pw.visible || pw.userData.collected) continue;
      if (pw.userData.core) pw.userData.core.rotation.y += dt * 2.8;
      if (pw.userData.ring) {
        pw.userData.ring.rotation.z += dt * 3.4;
        pw.userData.ring.rotation.y += dt * 1.6;
      }
      pw.position.y = pw.userData.baseY + Math.sin(elapsed * 4.6 + pw.position.z) * 0.16;

      if (
        Math.abs(this.playerX - pw.position.x) < 1.12 &&
        Math.abs(this.playerZ - pw.position.z) < 1.2 &&
        Math.abs((this.playerY + 0.9) - pw.position.y) < 1.45
      ) {
        pw.userData.collected = true;
        pw.visible = false;
        const tipo = pw.userData.type;
        this.powerupsCollected = (this.powerupsCollected || 0) + 1;
        this.vibrar([22, 35, 34]);

        if (tipo === 'shield') {
          this.shieldTimer = SHIELD_DURATION;
          this.audio.powerup('shield');
          this.spawnParticles(pw.position.x, pw.position.y, pw.position.z, 0x38bdf8, 18, 7.2);
          this.mostrarToast('ESCUDO INVULNERABLE (7s)', 'toast-powerup-shield');
        } else {
          this.magnetTimer = MAGNET_DURATION;
          this.audio.powerup('magnet');
          this.spawnParticles(pw.position.x, pw.position.y, pw.position.z, 0xe879f9, 18, 7.2);
          this.mostrarToast('IMÁN DE RELOJES (8.5s)', 'toast-powerup-magnet');
        }

        if (this.powerupsCollected >= 3) {
          this.desbloquearHito('powerup_collector');
        }
      }
    }

    // Animar radares del aeropuerto en plataformas activas
    for (const b of this.buildingPool) {
      if (!b.active || b.worldId !== 'aeropuerto') continue;
      const rL = b.decorMapL.aeropuerto?.userData?.radar;
      const rR = b.decorMapR.aeropuerto?.userData?.radar;
      if (rL) rL.rotation.y += dt * 2.4;
      if (rR) rR.rotation.y += dt * 2.4;
    }

    // 4) Zonas de entrega (+1 entrega, combo multiplicador ×N por aros consecutivos, acelera y sube de nivel cada 3 entregas)
    for (const del of this.deliveryPool) {
      if (!del.visible || del.userData.collected) continue;
      if (del.userData.parcel) {
        del.userData.parcel.rotation.y += dt * 2.5;
        del.userData.parcel.position.y = 1.28 + Math.sin(elapsed * 3.5) * 0.12;
      }

      if (
        Math.abs(this.playerX - del.position.x) < 1.35 &&
        Math.abs(this.playerZ - del.position.z) < 1.1 &&
        this.playerY < 2.6
      ) {
        del.userData.collected = true;
        del.visible = false;
        this.deliveries += 1;
        this.comboCount = (this.comboCount || 0) + 1;
        this.maxCombo = Math.max(this.maxCombo || 0, this.comboCount);

        const diff = this.obtenerDificultad();
        const multiplier = this.comboCount;
        const deliveryPoints = 100 * multiplier;
        this.bonusScore += deliveryPoints;
        this.speed = Math.min(diff.maxSpeed, this.speed + diff.speedInc);
        this.spawnParticles(del.position.x, 1.3, del.position.z, 0xfacc15, 18 + Math.min(12, multiplier * 2), 7.5);

        if (this.deliveries === 1) this.desbloquearHito('first_delivery');
        if (this.deliveries === 5) this.desbloquearHito('streak_5');
        if (this.deliveries === 10) this.desbloquearHito('streak_10');
        if (this.deliveries === 15) this.desbloquearHito('streak_15');
        if (this.comboCount === 3) this.desbloquearHito('combo_3');
        if (this.comboCount === 5) this.desbloquearHito('combo_5');
        if (this.speed >= diff.maxSpeed - 0.05) this.desbloquearHito('max_speed');

        if (this.deliveries % DELIVERIES_PER_LEVEL === 0) {
          this.level += 1;
          this.timeLeft = Math.min(99.9, this.timeLeft + 4.0);
          const nextWorldId =
            this.selectedWorldMode === 'tour'
              ? ORDEN_MUNDOS[(this.level - 1) % ORDEN_MUNDOS.length]
              : this.currentWorldId;
          if (nextWorldId !== this.currentWorldId) {
            this.aplicarMundo(nextWorldId);
          } else {
            this.actualizarHUD();
          }
          // Acelerar la aparición de clima desafiante al alcanzar niveles avanzados
          if (this.level >= 2 && this.weatherId === 'despejado') {
            this.weatherTimer = Math.min(this.weatherTimer, 2.2);
          }
          const worldTitle = (MUNDOS[this.currentWorldId] || MUNDOS.ciudad).nombre;
          this.audio.nivelSubido();
          const comboSuffix = multiplier > 1 ? ` · ×${multiplier}` : '';
          this.mostrarToast(`NIVEL ${this.level} · ${worldTitle} (+4s${comboSuffix})`, 'toast-level');
        } else {
          this.audio.entrega(multiplier);
          if (multiplier > 1) {
            this.mostrarToast(`+1 ENTREGA · COMBO ×${multiplier} (+${deliveryPoints} PTS)`, 'toast-delivery');
          } else {
            this.mostrarToast('+1 ENTREGA · +100 PTS', 'toast-delivery');
          }
        }
      } else if (!del.userData.missed && del.position.z > this.playerZ + 1.8) {
        // El jugador dejó pasar un aro dorado sin cruzarlo: se rompe la racha de combo
        del.userData.missed = true;
        if (this.comboCount > 0) {
          if (this.comboCount >= 2) {
            this.audio.comboRoto();
            this.mostrarToast('ARO PERDIDO · COMBO REINICIADO', 'toast-combo-lost');
          }
          this.comboCount = 0;
          this.actualizarHUD();
        }
      }
    }

    return false;
  }

  impactarObstaculo(pos) {
    this.comboCount = 0;
    this.audio.choque();
    this.vibrar([75, 40, 110]);
    this.shakeIntensity = 0.78;
    this.camDip = -0.3;
    this.camPitch = -0.06;
    this.camRoll = (Math.random() > 0.5 ? 1 : -1) * 0.075;
    this.hitstopTimer = 0.05;
    this.spawnParticles(pos.x, pos.y + 0.8, pos.z, 0xf97316, 16, 7.5);
    this.terminarPartida('IMPACTO CON OBSTÁCULO');
  }

  actualizarHorizonteDecorativo() {
    if (!this.horizonTracks || !this._horizonDummy) return;
    const dummy = this._horizonDummy;
    const tracks = this.horizonTracks[this.currentWorldId] || this.horizonTracks.ciudad;
    const pz = this.playerZ || 0;

    for (const track of tracks) {
      const { mesh, items, span, applyFn } = track;
      for (let i = 0; i < items.length; i++) {
        const d = items[i];
        while (d.z > pz + 32) {
          d.z -= span;
        }
        while (d.z < pz - 220) {
          d.z += span;
        }
        applyFn(d, i, dummy);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    if (this.streetPlane) {
      this.streetPlane.position.z = pz - 60;
    }
  }

  actualizarParticulas(dt) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * dt);
        p.vel.x *= damp;
        p.vel.z *= damp;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);

      if (p.bounceFloor && p.mesh.position.y < 0.06 && p.vel.y < 0) {
        p.mesh.position.y = 0.06;
        p.vel.y = Math.abs(p.vel.y) * 0.45;
      }
      if (p.spin !== 0) {
        p.mesh.rotation.x += p.spin * dt;
        p.mesh.rotation.y += p.spin * 0.7 * dt;
      }

      const progress = p.life / p.maxLife;
      const s = THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, progress);
      p.mesh.scale.set(s * p.sxFactor, s * p.syFactor, s * p.szFactor);
      p.mesh.material.opacity = (1 - progress) * p.maxOpacity;
    }
  }

  actualizarCamara(dt, elapsed) {
    const baseFov = this.baseFov || 56;

    if (this.estado === ESTADOS.INICIO) {
      // Paneo cinematográfico en el menú principal alrededor del repartidor
      const orbitX = Math.sin(elapsed * 0.42) * 3.8;
      const orbitZ = 6.2 + Math.cos(elapsed * 0.35) * 1.4;
      this.camera.position.set(orbitX, 3.2, orbitZ);
      this.camera.lookAt(0, 1.35, -3.5);

      if (Math.abs(this.camera.fov - baseFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, baseFov, 8, dt);
        this.camera.updateProjectionMatrix();
      }

      // Animación suave de trote mostrando al personaje hacia la cámara en el menú
      this.runCycle += dt * 7.2;
      const s = Math.sin(this.runCycle);
      this.player.root.rotation.y = Math.PI + Math.sin(elapsed * 0.55) * 0.55;
      this.player.legL.rotation.x = s * 0.42;
      this.player.legR.rotation.x = -s * 0.42;
      this.player.kneeL.rotation.x = Math.max(0.1, -s * 0.5 + 0.25);
      this.player.kneeR.rotation.x = Math.max(0.1, s * 0.5 + 0.25);
      this.player.armL.rotation.x = -s * 0.38;
      this.player.armR.rotation.x = s * 0.38;
      this.player.elbowL.rotation.x = -0.75;
      this.player.elbowR.rotation.x = -0.75;
      this.player.headGroup.rotation.set(0.03, Math.sin(elapsed * 0.9) * 0.08, 0);
      this.player.bodyPivot.position.y = Math.abs(Math.cos(this.runCycle)) * 0.04;
      if (this.player.ponytailGroup) {
        this.player.ponytailGroup.rotation.x = 0.2 + Math.sin(this.runCycle * 1.3) * 0.1;
      }
      if (this.player.scarfGroup) {
        this.player.scarfGroup.rotation.x = 0.12 + Math.sin(this.runCycle * 1.3) * 0.12;
      }
    } else {
      // Factor de velocidad para sensación progresiva de vértigo e inmersión
      const diff = this.obtenerDificultad();
      const speedFactor = THREE.MathUtils.clamp(
        (this.speed - diff.baseSpeed) / Math.max(1, diff.maxSpeed - diff.baseSpeed),
        0,
        1
      );

      // Cabeceo rítmico sutil (head-bob) sincronizado con las zancadas en carrera
      let bobY = 0;
      let bobX = 0;
      let bobRoll = 0;
      if (this.estado === ESTADOS.JUGANDO && this.onGround && this.slideTimer <= 0) {
        bobY = Math.sin(this.runCycle * 2) * (0.055 + speedFactor * 0.035);
        bobX = Math.cos(this.runCycle) * (0.042 + speedFactor * 0.025);
        bobRoll = Math.cos(this.runCycle) * (0.008 + speedFactor * 0.006);
      }

      // Recuperación elástica de cabeceo vertical (salto/aterrizaje) e inclinación lateral
      this.camDip = THREE.MathUtils.damp(this.camDip || 0, 0, 11, dt);
      this.camPitch = THREE.MathUtils.damp(this.camPitch || 0, 0, 10, dt);
      this.camRoll = THREE.MathUtils.damp(this.camRoll || 0, 0, 10, dt);

      // Shake orgánico multi-eje (posición + rotación) para saltos, aterrizajes e impactos
      let shakeX = 0;
      let shakeY = 0;
      let shakeRoll = 0;
      let shakePitch = 0;
      if (this.shakeIntensity > 0.004) {
        this.shakeTime = (this.shakeTime || 0) + dt * 54;
        const trauma = this.shakeIntensity;
        shakeX = (Math.sin(this.shakeTime * 1.13) * 0.65 + (Math.random() - 0.5) * 0.65) * trauma * 0.55;
        shakeY = (Math.cos(this.shakeTime * 1.47) * 0.65 + (Math.random() - 0.5) * 0.65) * trauma * 0.48;
        shakeRoll = Math.sin(this.shakeTime * 1.31) * trauma * 0.068;
        shakePitch = Math.cos(this.shakeTime * 1.73) * trauma * 0.038;
        this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 11, dt);
      } else {
        this.shakeIntensity = 0;
      }

      // Seguimiento suave detrás del jugador con cabeceo y vibración sin realimentar el shake
      const camTargetX = this.playerX * 0.52 + bobX;
      const camTargetY = Math.max(2.5, this.playerY + 4.9) + bobY + this.camDip;
      const camTargetZ = this.playerZ + 8.6;

      this.camBaseX = THREE.MathUtils.damp(this.camBaseX ?? camTargetX, camTargetX, 11, dt);
      this.camBaseY = THREE.MathUtils.damp(this.camBaseY ?? camTargetY, camTargetY, 10, dt);

      this.camera.position.x = this.camBaseX + shakeX;
      this.camera.position.y = this.camBaseY + shakeY;
      this.camera.position.z = camTargetZ;

      this._vecA.set(
        this.playerX * 0.36 + bobX * 0.4,
        Math.max(0.35, this.playerY + 1.25 + this.camDip * 0.55),
        this.playerZ - 9.0
      );
      this.camera.lookAt(this._vecA);

      // Aplicar cabeceo de salto/impacto e inclinación de giro sobre la orientación de la cámara
      this.camera.rotateX(this.camPitch + shakePitch);
      this.camera.rotateZ(this.camRoll + bobRoll + shakeRoll + this.laneLean * 0.085);

      // FOV dinámico según la velocidad de carrera
      const targetFov = this.estado === ESTADOS.JUGANDO ? baseFov + speedFactor * 7.5 : baseFov;
      const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      if (Math.abs(nextFov - this.camera.fov) > 0.04) {
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }
    }

    // Mantener la luz direccional y su frustum de sombras centrados en el jugador
    this.sunLight.position.set(this.playerX + 14, 24, this.playerZ + 8);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ - 12);
    this.sunLight.target.updateMatrixWorld();
  }

  seleccionarClimaAleatorio() {
    const r = Math.random();
    let nuevo = 'despejado';

    if (this.level <= 1) {
      if (r < 0.45) nuevo = 'despejado';
      else if (r < 0.75) nuevo = 'lluvia';
      else nuevo = 'niebla';
    } else if (this.level === 2) {
      if (r < 0.24) nuevo = 'despejado';
      else if (r < 0.6) nuevo = 'lluvia';
      else if (r < 0.88) nuevo = 'niebla';
      else nuevo = 'tormenta';
    } else {
      if (r < 0.12) nuevo = 'despejado';
      else if (r < 0.4) nuevo = 'lluvia';
      else if (r < 0.7) nuevo = 'niebla';
      else nuevo = 'tormenta';
    }

    // Evitar repetir exactamente el mismo clima dos ciclos seguidos en niveles medios/altos
    if (nuevo === this.weatherId && this.level >= 2) {
      nuevo = nuevo === 'niebla' ? 'lluvia' : nuevo === 'lluvia' ? 'tormenta' : 'niebla';
    }

    this.weatherId = nuevo;
    this.weatherTimer = 10.5 + Math.random() * 5.5;
    this.lightningTimer = 2.4 + Math.random() * 3.5;

    if (this.estado === ESTADOS.JUGANDO) {
      const cfg = CLIMAS[nuevo] || CLIMAS.despejado;
      const wId = this.currentWorldId;
      const nombreToast =
        wId === 'desierto' && nuevo === 'tormenta'
          ? 'TORMENTA DE ARENA'
          : wId === 'desierto' && nuevo === 'lluvia'
            ? 'BRUMA DEL DESIERTO'
            : wId === 'nieve' && nuevo === 'tormenta'
              ? 'VENTISCA POLAR'
              : wId === 'nieve' && nuevo === 'lluvia'
                ? 'NEVADA SUAVE'
                : wId === 'neon' && nuevo === 'tormenta'
                  ? 'TORMENTA CYBER'
                  : cfg.nombre;
      this.mostrarToast(`CLIMA: ${nombreToast}`, 'toast-weather');
      this.actualizarHUD();
    }
  }

  actualizarClima(dt, elapsed) {
    if (!this.scene || !this.scene.fog) return;

    if (this.estado === ESTADOS.JUGANDO) {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        this.seleccionarClimaAleatorio();
      }

      if (this.weatherId === 'niebla' || this.weatherId === 'tormenta') {
        this.adverseWeatherTime = (this.adverseWeatherTime || 0) + dt;
        if (this.adverseWeatherTime >= 8.0) {
          this.desbloquearHito('weather_survivor');
        }
      }
    }

    const clima = CLIMAS[this.weatherId] || CLIMAS.despejado;
    const worldCfg = MUNDOS[this.currentWorldId] || MUNDOS.ciudad;
    const esDesierto = this.currentWorldId === 'desierto';
    const esNieve = this.currentWorldId === 'nieve';

    // En niveles avanzados la niebla se cierra progresivamente para exigir reflejos más rápidos
    const levelTighten =
      this.weatherId === 'despejado' ? 0 : Math.min(18, Math.max(0, (this.level || 1) - 1) * 4.2);
    const targetNear = Math.max(8, clima.fogNear - levelTighten * 0.25);
    const targetFar = Math.max(38, clima.fogFar - levelTighten);

    this.weatherFogNear = THREE.MathUtils.damp(this.weatherFogNear, targetNear, 1.8, dt);
    this.weatherFogFar = THREE.MathUtils.damp(this.weatherFogFar, targetFar, 1.8, dt);
    this.weatherSunMult = THREE.MathUtils.damp(this.weatherSunMult, clima.sunMult, 2.2, dt);
    this.weatherHemiMult = THREE.MathUtils.damp(this.weatherHemiMult, clima.hemiMult, 2.2, dt);

    const targetRainOp = esDesierto && this.weatherId === 'lluvia' ? 0.22 : clima.rainOpacity;
    this.weatherRainOpacity = THREE.MathUtils.damp(this.weatherRainOpacity, targetRainOp, 2.4, dt);
    this.weatherMistAlpha = THREE.MathUtils.damp(this.weatherMistAlpha, clima.mistAlpha, 2.2, dt);

    // Relámpagos ocasionales durante tormenta eléctrica (fuera del desierto y glaciar)
    if (this.estado === ESTADOS.JUGANDO && this.weatherId === 'tormenta' && !esDesierto && !esNieve) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 3.2 + Math.random() * 4.5;
        this.flashAlpha = 0.38;
        this.audio.trueno();
      }
    }
    this.flashAlpha = THREE.MathUtils.damp(this.flashAlpha || 0, 0, 12, dt);

    // Mezclar color de niebla del bioma con el tinte climático
    this._baseFogColor.setHex(worldCfg.fog);
    const tintHex =
      esDesierto && this.weatherId === 'tormenta'
        ? 0xd97706
        : esNieve && this.weatherId !== 'despejado'
          ? 0xe0f2fe
          : clima.fogTint;
    this._tintFogColor.setHex(tintHex);
    this._targetFogColor.copy(this._baseFogColor).lerp(this._tintFogColor, clima.fogBlend);
    this._curFogColor.lerp(this._targetFogColor, 1 - Math.exp(-2.2 * dt));

    this.scene.fog.near = this.weatherFogNear;
    this.scene.fog.far = this.weatherFogFar;
    this.scene.fog.color.copy(this._curFogColor);

    if (this.sunLight) {
      this.sunLight.intensity = worldCfg.sunIntensity * this.weatherSunMult + this.flashAlpha * 4.2;
    }
    if (this.hemiLight) {
      this.hemiLight.intensity = 0.85 * this.weatherHemiMult + this.flashAlpha * 1.6;
    }

    if (dom.weatherOverlay) {
      dom.weatherOverlay.style.setProperty('--mist-alpha', this.weatherMistAlpha.toFixed(3));
      dom.weatherOverlay.style.setProperty('--flash-alpha', (this.flashAlpha * 0.55).toFixed(3));
    }

    // Precipitación 3D instanciada (lluvia inclinada o ráfagas de arena en desierto)
    if (this.rainMesh && this.rainMat) {
      if (this.weatherRainOpacity > 0.015) {
        this.rainMesh.visible = true;
        this.rainMat.opacity = this.weatherRainOpacity;
        this.rainMat.color.setHex(esDesierto ? 0xfbbf24 : 0xbae6fd);

        const dummy = this._weatherDummy;
        const baseX = this.playerX || 0;
        const baseY = this.playerY || 0;
        const baseZ = (this.playerZ || 0) - 10;
        const vx = esDesierto ? 22 : -2.6;
        const vy = esDesierto ? -6.5 : -1.0;
        const rotZ = esDesierto ? 1.15 : 0.14;
        const rotX = esDesierto ? 0.1 : 0.22;

        for (let i = 0; i < this.rainCount; i++) {
          const drop = this.rainDrops[i];
          drop.x += vx * dt;
          drop.y += (esDesierto ? vy : -drop.speed) * dt;
          drop.z += (this.estado === ESTADOS.JUGANDO ? this.speed * 0.25 : 0) * dt;

          if (drop.y < -1.5) {
            drop.y = 14 + Math.random() * 3;
            drop.x = (Math.random() - 0.5) * 28;
            drop.z = -Math.random() * 36 + 10;
          }
          if (drop.x > 14) drop.x -= 28;
          else if (drop.x < -14) drop.x += 28;
          if (drop.z > 14) drop.z -= 38;
          else if (drop.z < -24) drop.z += 38;

          dummy.position.set(baseX + drop.x, baseY + drop.y, baseZ + drop.z);
          dummy.rotation.set(rotX, 0, rotZ);
          dummy.scale.set(
            esDesierto ? 1.3 : 1.0,
            drop.scale * (this.weatherId === 'tormenta' ? 1.35 : 0.95),
            1.0
          );
          dummy.updateMatrix();
          this.rainMesh.setMatrixAt(i, dummy.matrix);
        }
        this.rainMesh.instanceMatrix.needsUpdate = true;
      } else {
        this.rainMesh.visible = false;
      }
    }

    void elapsed;
  }

  // ==========================================================================
  // 11. MODO MULTIJUGADOR EN LÍNEA (PEERJS · ADMIN NO JUGADOR · 2 EQUIPOS)
  // ==========================================================================

  initOnlineUI() {
    if (dom.btnOnlineHost) {
      dom.btnOnlineHost.addEventListener('click', () => {
        this.audio.desbloquear();
        this.abrirHostSala();
      });
    }
    if (dom.btnOnlineJoin) {
      dom.btnOnlineJoin.addEventListener('click', () => {
        this.audio.desbloquear();
        this.abrirUnirseSala('');
      });
    }

    if (dom.btnCopyCode) {
      dom.btnCopyCode.addEventListener('click', () => {
        this.copiarTextoConAviso(this.online.roomCode, 'Código copiado al portapapeles');
      });
    }
    if (dom.btnCopyLink) {
      dom.btnCopyLink.addEventListener('click', () => {
        const url = new URL(window.location.href);
        url.searchParams.set('sala', this.online.roomCode);
        this.copiarTextoConAviso(url.toString(), 'Enlace de invitación copiado');
      });
    }

    if (dom.hostWorldSelect) {
      dom.hostWorldSelect.addEventListener('change', () => {
        if (this.online.mode !== 'host' || this.online.status !== 'lobby') return;
        const val = dom.hostWorldSelect.value;
        this.online.worldMode = val === 'tour' || MUNDOS[val] ? val : 'tour';
        this.seleccionarMundoModo(this.online.worldMode, true);
        this.hostDifundirEstado();
      });
    }

    if (dom.hostDiffSelect) {
      dom.hostDiffSelect.addEventListener('change', () => {
        if (this.online.mode !== 'host' || this.online.status !== 'lobby') return;
        const val = dom.hostDiffSelect.value;
        this.online.difficultyId = DIFICULTADES[val] ? val : 'normal';
        this.seleccionarDificultad(this.online.difficultyId, true);
        this.hostDifundirEstado();
      });
    }

    if (dom.btnHostStart) {
      dom.btnHostStart.addEventListener('click', () => this.hostIniciarCompetencia());
    }
    if (dom.btnHostFinish) {
      dom.btnHostFinish.addEventListener('click', () => this.hostVerificarFinPartida(true));
    }
    if (dom.btnHostRematch) {
      dom.btnHostRematch.addEventListener('click', () => this.hostVolverALobby());
    }
    if (dom.btnHostClose) {
      dom.btnHostClose.addEventListener('click', () => this.cerrarSalaHost());
    }

    if (dom.joinTeamSelector) {
      dom.joinTeamSelector.addEventListener('click', (e) => {
        const btn = e.target instanceof Element ? e.target.closest('.join-team-btn') : null;
        if (!btn) return;
        const team = Number(btn.getAttribute('data-team'));
        if (team >= 1 && team <= MAX_TEAMS) {
          this.online.selectedJoinTeam = team;
          dom.joinTeamSelector.querySelectorAll('.join-team-btn').forEach((item) => {
            const active = Number(item.getAttribute('data-team')) === team;
            item.classList.toggle('active', active);
            item.setAttribute('aria-checked', active ? 'true' : 'false');
          });
        }
      });
    }

    if (dom.inputRoomCode) {
      dom.inputRoomCode.addEventListener('input', () => {
        dom.inputRoomCode.value = dom.inputRoomCode.value
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 8);
      });
      dom.inputRoomCode.addEventListener('keydown', (e) => {
        if (e.code === 'Enter') {
          e.preventDefault();
          this.unirseASala();
        }
      });
    }

    if (dom.btnJoinConfirm) {
      dom.btnJoinConfirm.addEventListener('click', () => this.unirseASala());
    }
    if (dom.btnJoinCancel) {
      dom.btnJoinCancel.addEventListener('click', () => {
        this.limpiarSesionOnline();
        if (dom.modalOnlineJoin) dom.modalOnlineJoin.classList.add('hidden');
        dom.screenStart.classList.remove('hidden');
      });
    }

    if (dom.btnSwitchTeam) {
      dom.btnSwitchTeam.addEventListener('click', () => {
        if (this.online.mode !== 'player' || this.online.status !== 'lobby') return;
        const nextTeam = this.online.myTeam === 1 ? 2 : 1;
        this.enviarAlHost({ type: 'switch_team', team: nextTeam });
      });
    }
    if (dom.btnPlayerLeave) {
      dom.btnPlayerLeave.addEventListener('click', () => {
        this.salirDeSalaOnline('Saliste de la sala en línea');
      });
    }
    if (dom.btnShareScreen) {
      dom.btnShareScreen.addEventListener('click', () => this.alternarCompartirPantalla());
    }
    if (dom.playerChatForm) {
      dom.playerChatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.enviarMensajeChatSala();
      });
    }
    if (dom.inputRoomChat) {
      dom.inputRoomChat.addEventListener('input', () => {
        if (dom.btnChatSend) {
          dom.btnChatSend.disabled = dom.inputRoomChat.value.trim().length === 0;
        }
      });
    }
  }

  generarCodigoSala() {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
    }
    return code;
  }

  copiarTextoConAviso(texto, mensaje) {
    if (!texto) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard
        .writeText(texto)
        .then(() => this.mostrarToast(mensaje, 'toast-level'))
        .catch(() => this.mostrarToast(`Código: ${texto}`, 'toast-level'));
    } else {
      this.mostrarToast(`Código: ${texto}`, 'toast-level');
    }
  }

  limpiarTimersOnline() {
    if (this.online.syncTimerId) {
      window.clearInterval(this.online.syncTimerId);
      this.online.syncTimerId = 0;
    }
    if (this.online.joinTimeoutId) {
      window.clearTimeout(this.online.joinTimeoutId);
      this.online.joinTimeoutId = 0;
    }
    if (Array.isArray(this.online.countdownTimers)) {
      for (const id of this.online.countdownTimers) {
        window.clearTimeout(id);
      }
      this.online.countdownTimers = [];
    }
    if (dom.onlineCountdown) {
      dom.onlineCountdown.classList.add('hidden');
    }
  }

  limpiarSesionOnline() {
    this.limpiarTimersOnline();
    this.detenerCompartirPantalla();
    if (this.online.screenCalls) {
      for (const call of this.online.screenCalls.values()) {
        try { call.close(); } catch { /* Ignorar cierre */ }
      }
      this.online.screenCalls.clear();
    }
    if (this.online.screenVideos) this.online.screenVideos.clear();
    if (dom.hostScreenGrid) {
      dom.hostScreenGrid.innerHTML = '<div class="screen-monitor-empty">Las pantallas autorizadas aparecerán aquí.</div>';
    }
    if (dom.hostScreenCount) dom.hostScreenCount.textContent = '0 conectadas';
    this.actualizarEstadoCompartirPantalla('El administrador podrá ver tu partida cuando lo autorices.', false);
    if (this.online.connections) {
      for (const conn of this.online.connections.values()) {
        try {
          conn.close();
        } catch {
          // Ignorar error de cierre
        }
      }
      this.online.connections.clear();
    }
    if (this.online.hostConn) {
      try {
        this.online.hostConn.close();
      } catch {
        // Ignorar error de cierre
      }
      this.online.hostConn = null;
    }
    if (this.online.peer) {
      try {
        this.online.peer.destroy();
      } catch {
        // Ignorar error al destruir Peer
      }
      this.online.peer = null;
    }
    this.online.mode = 'offline';
    this.online.status = 'idle';
    this.online.roomCode = '';
    this.online.players = [];
    this.online.elimLog = [];
    this.online.chatLog = [];
    if (this.online.seenChatIds) this.online.seenChatIds.clear();
    this.online.winnerText = '';
    this.online.lastRunSummary = null;
    if (dom.inputRoomChat) dom.inputRoomChat.value = '';
    if (dom.btnChatSend) dom.btnChatSend.disabled = true;
  }

  // --------------------------------------------------------------------------
  // Flujo de Administrador (No Jugador)
  // --------------------------------------------------------------------------

  abrirHostSala() {
    this.limpiarSesionOnline();
    this.online.mode = 'host';
    this.online.status = 'connecting';
    this.online.worldMode = this.selectedWorldMode;
    this.online.difficultyId = this.difficultyId;
    this.online.players = [];
    this.online.elimLog = [
      { text: 'Creando sala en servidor PeerJS...', isElim: false },
    ];
    this.online.chatLog = [];
    this.online.winnerText = '';

    if (dom.hostWorldSelect) dom.hostWorldSelect.value = this.online.worldMode;
    if (dom.hostDiffSelect) dom.hostDiffSelect.value = this.online.difficultyId;

    dom.screenStart.classList.add('hidden');
    if (dom.modalOnlineJoin) dom.modalOnlineJoin.classList.add('hidden');
    if (dom.modalOnlineRoom) dom.modalOnlineRoom.classList.add('hidden');
    if (dom.modalOnlineHost) dom.modalOnlineHost.classList.remove('hidden');

    this.renderConsolaHost();
    this.iniciarHostPeer(0);
  }

  iniciarHostPeer(intento = 0) {
    const PeerCtor = obtenerPeerCtor();
    if (!PeerCtor) {
      if (dom.hostStatusText) {
        dom.hostStatusText.textContent = 'PeerJS no disponible (sin conexión)';
      }
      this.hostRegistrarEvento('No se pudo cargar PeerJS desde CDN. Verifica tu conexión a internet y recarga la página.', true);
      return;
    }

    const code = this.generarCodigoSala();
    this.online.roomCode = code;
    if (dom.hostRoomCode) dom.hostRoomCode.textContent = code;
    if (dom.hostStatusText) dom.hostStatusText.textContent = 'Conectando a PeerJS...';

    const peer = new PeerCtor(`${PEER_ROOM_PREFIX}${code}`, {
      debug: 1,
      config: PEER_ICE_CONFIG,
    });
    this.online.peer = peer;

    peer.on('open', () => {
      if (this.online.peer !== peer) return;
      this.online.status = 'lobby';
      this.online.elimLog = [
        {
          text: `Sala ${code} lista. Hasta ${MAX_TEAMS} equipos · máx. ${MAX_PLAYERS_PER_TEAM} por equipo.`,
          isElim: false,
        },
      ];
      this.renderConsolaHost();
    });

    peer.on('connection', (conn) => {
      if (this.online.peer !== peer || this.online.mode !== 'host') {
        conn.close();
        return;
      }
      this.online.connections.set(conn.peer, conn);
      conn.on('data', (msg) => this.hostProcesarMensaje(conn, msg));
      conn.on('close', () => this.hostDesconectarJugador(conn.peer));
      conn.on('error', () => this.hostDesconectarJugador(conn.peer));
    });

    peer.on('call', (call) => {
      if (this.online.peer !== peer || this.online.mode !== 'host') {
        try { call.close(); } catch { /* Ignorar */ }
        return;
      }
      call.answer();
      call.on('stream', (stream) => this.hostRecibirPantalla(call.peer, stream));
      call.on('close', () => this.hostPerderPantalla(call.peer));
      call.on('error', () => this.hostPerderPantalla(call.peer));
    });

    peer.on('error', (err) => {
      if (this.online.peer !== peer) return;
      const errType = String(err?.type || '');
      if (errType === 'unavailable-id' && intento < 4) {
        try {
          peer.destroy();
        } catch {
          // Ignorar
        }
        this.iniciarHostPeer(intento + 1);
        return;
      }
      if (dom.hostStatusText) {
        dom.hostStatusText.textContent = `Error PeerJS: ${errType || 'conexión'}`;
      }
      this.hostRegistrarEvento('No se pudo conectar al servidor PeerJS. Revisa tu conexión.', true);
    });
  }

  serializarEstadoSala() {
    return {
      roomCode: this.online.roomCode,
      status: this.online.status,
      worldMode: this.online.worldMode,
      difficultyId: this.online.difficultyId,
      winnerText: this.online.winnerText,
      players: this.online.players.map((p) => ({ ...p })),
      elimLog: this.online.elimLog.slice(0, 24),
      chatLog: this.online.chatLog.slice(-40),
    };
  }

  hostDifundir(payload) {
    for (const conn of this.online.connections.values()) {
      if (conn.open) {
        try {
          conn.send(payload);
        } catch {
          // Ignorar fallo puntual de envío
        }
      }
    }
  }

  hostDifundirEstado() {
    this.hostDifundir({
      type: 'room_state',
      state: this.serializarEstadoSala(),
    });
    this.renderConsolaHost();
  }

  hostRegistrarEvento(texto, isElim = false) {
    this.online.elimLog.unshift({ text: texto, isElim });
    if (this.online.elimLog.length > 30) {
      this.online.elimLog.length = 30;
    }
  }

  hostProcesarMensaje(conn, msg) {
    if (!msg || typeof msg !== 'object' || this.online.mode !== 'host') return;
    const peerId = conn.peer;

    if (msg.type === 'join_request') {
      if (this.online.status !== 'lobby') {
        conn.send({
          type: 'join_rejected',
          reason: 'La competencia ya inició. Espera a que el administrador abra la siguiente ronda.',
        });
        return;
      }

      const team = Number(msg.team) === 2 ? 2 : 1;
      const countT1 = this.online.players.filter((p) => p.team === 1).length;
      const countT2 = this.online.players.filter((p) => p.team === 2).length;

      // Evitar duplicados si el mismo peer reintenta
      const existente = this.online.players.find((p) => p.id === peerId);
      if (!existente) {
        if (countT1 >= MAX_PLAYERS_PER_TEAM && countT2 >= MAX_PLAYERS_PER_TEAM) {
          conn.send({
            type: 'join_rejected',
            reason: `Sala llena (máximo ${MAX_TEAMS * MAX_PLAYERS_PER_TEAM} participantes: ${MAX_PLAYERS_PER_TEAM} por equipo).`,
          });
          return;
        }
        const targetCount = team === 1 ? countT1 : countT2;
        if (targetCount >= MAX_PLAYERS_PER_TEAM) {
          conn.send({
            type: 'join_rejected',
            reason: `El Equipo ${team} ya alcanzó el máximo de ${MAX_PLAYERS_PER_TEAM} participantes. Elige el otro equipo.`,
          });
          return;
        }

        const rawName = String(msg.name || '').trim().slice(0, 16) || 'Repartidor';
        const avatarId = AVATARES[msg.avatarId] ? msg.avatarId : 'rayo';
        this.online.players.push({
          id: peerId,
          name: rawName,
          avatarId,
          team,
          alive: true,
          score: 0,
          deliveries: 0,
          level: 1,
          maxCombo: 0,
          reason: '',
          disconnected: false,
        });
        this.hostRegistrarEvento(`${rawName} se unió al Equipo ${team}.`, false);
      }

      conn.send({
        type: 'join_accepted',
        playerId: peerId,
        state: this.serializarEstadoSala(),
      });
      this.hostDifundirEstado();
      return;
    }

    const jugador = this.online.players.find((p) => p.id === peerId);
    if (!jugador) return;

    if (msg.type === 'switch_team') {
      if (this.online.status !== 'lobby') return;
      const targetTeam = Number(msg.team) === 2 ? 2 : 1;
      if (jugador.team === targetTeam) return;
      const countTarget = this.online.players.filter((p) => p.team === targetTeam).length;
      if (countTarget >= MAX_PLAYERS_PER_TEAM) {
        conn.send({
          type: 'room_notice',
          message: `El Equipo ${targetTeam} está lleno (${MAX_PLAYERS_PER_TEAM}/${MAX_PLAYERS_PER_TEAM}).`,
        });
        return;
      }
      jugador.team = targetTeam;
      this.hostRegistrarEvento(`${jugador.name} cambió al Equipo ${targetTeam}.`, false);
      this.hostDifundirEstado();
      return;
    }

    if (msg.type === 'player_progress') {
      if (this.online.status !== 'playing' || !jugador.alive) return;
      jugador.score = Math.max(0, Math.floor(Number(msg.score) || 0));
      jugador.deliveries = Math.max(0, Math.floor(Number(msg.deliveries) || 0));
      jugador.level = Math.max(1, Math.floor(Number(msg.level) || 1));
      jugador.maxCombo = Math.max(0, Math.floor(Number(msg.maxCombo) || 0));
      this.renderConsolaHost();
      return;
    }

    if (msg.type === 'screen_share_status') {
      jugador.screenShared = Boolean(msg.active);
      this.hostDifundirEstado();
      return;
    }

    if (msg.type === 'player_eliminated') {
      if (this.online.status !== 'playing' || !jugador.alive) return;
      jugador.alive = false;
      jugador.score = Math.max(jugador.score, Math.floor(Number(msg.score) || 0));
      jugador.deliveries = Math.max(jugador.deliveries, Math.floor(Number(msg.deliveries) || 0));
      jugador.level = Math.max(jugador.level, Math.floor(Number(msg.level) || 1));
      jugador.maxCombo = Math.max(jugador.maxCombo, Math.floor(Number(msg.maxCombo) || 0));
      jugador.reason = String(msg.reason || 'ELIMINADO').slice(0, 40);

      this.hostNotificarEliminacion(jugador);
      this.hostVerificarFinPartida(false);
      return;
    }

    if (msg.type === 'chat_message') {
      const cleanText = typeof msg.text === 'string'
        ? msg.text.trim().replace(/\s+/g, ' ').slice(0, 140)
        : '';
      if (!cleanText) return;

      const msgId = typeof msg.id === 'string' && msg.id.length > 0 && msg.id.length <= 64
        ? msg.id
        : `${peerId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (this.online.seenChatIds.has(msgId)) return;
      this.online.seenChatIds.add(msgId);
      if (this.online.seenChatIds.size > 200) {
        const firstKey = this.online.seenChatIds.values().next().value;
        if (firstKey !== undefined) this.online.seenChatIds.delete(firstKey);
      }

      const ahora = new Date();
      const hh = String(ahora.getHours()).padStart(2, '0');
      const mm = String(ahora.getMinutes()).padStart(2, '0');
      const chatEntry = {
        id: msgId,
        senderId: jugador.id,
        senderName: jugador.name,
        team: jugador.team,
        text: cleanText,
        time: `${hh}:${mm}`,
      };
      this.online.chatLog.push(chatEntry);
      if (this.online.chatLog.length > 40) {
        this.online.chatLog.shift();
      }
      this.hostDifundir({
        type: 'chat_broadcast',
        message: chatEntry,
      });
    }
  }

  hostNotificarEliminacion(jugador) {
    const t1 = this.online.players.filter((p) => p.team === 1);
    const t2 = this.online.players.filter((p) => p.team === 2);
    const aliveTeam1 = t1.filter((p) => p.alive).length;
    const aliveTeam2 = t2.filter((p) => p.alive).length;

    this.hostRegistrarEvento(
      `${jugador.name} (Equipo ${jugador.team}) perdió · ${jugador.reason} (${aliveTeam1}/${t1.length} vs ${aliveTeam2}/${t2.length})`,
      true
    );

    this.hostDifundir({
      type: 'player_eliminated_broadcast',
      eliminated: {
        id: jugador.id,
        name: jugador.name,
        team: jugador.team,
        reason: jugador.reason,
        score: jugador.score,
        deliveries: jugador.deliveries,
      },
      aliveTeam1,
      totalTeam1: t1.length,
      aliveTeam2,
      totalTeam2: t2.length,
      state: this.serializarEstadoSala(),
    });
    this.renderConsolaHost();
  }

  hostDesconectarJugador(peerId) {
    if (this.online.mode !== 'host') return;
    this.online.connections.delete(peerId);
    const idx = this.online.players.findIndex((p) => p.id === peerId);
    if (idx === -1) return;

    const jugador = this.online.players[idx];
    if (this.online.status === 'lobby') {
      this.online.players.splice(idx, 1);
      this.hostRegistrarEvento(`${jugador.name} salió de la sala.`, false);
      this.hostDifundirEstado();
    } else if (this.online.status === 'playing' && jugador.alive) {
      jugador.alive = false;
      jugador.disconnected = true;
      jugador.reason = 'DESCONECTADO';
      this.hostNotificarEliminacion(jugador);
      this.hostVerificarFinPartida(false);
    } else {
      jugador.disconnected = true;
      this.hostDifundirEstado();
    }
  }

  hostMoverJugador(playerId) {
    if (this.online.mode !== 'host' || this.online.status !== 'lobby') return;
    const jugador = this.online.players.find((p) => p.id === playerId);
    if (!jugador) return;
    const targetTeam = jugador.team === 1 ? 2 : 1;
    const countTarget = this.online.players.filter((p) => p.team === targetTeam).length;
    if (countTarget >= MAX_PLAYERS_PER_TEAM) {
      this.mostrarToast(`Equipo ${targetTeam} completo (${MAX_PLAYERS_PER_TEAM}/${MAX_PLAYERS_PER_TEAM})`, 'toast-combo-lost');
      return;
    }
    jugador.team = targetTeam;
    this.hostRegistrarEvento(`Admin movió a ${jugador.name} al Equipo ${targetTeam}.`, false);
    this.hostDifundirEstado();
  }

  hostExpulsarJugador(playerId) {
    if (this.online.mode !== 'host' || this.online.status !== 'lobby') return;
    const idx = this.online.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;
    const [jugador] = this.online.players.splice(idx, 1);
    const conn = this.online.connections.get(playerId);
    if (conn) {
      try {
        conn.send({ type: 'kicked', reason: 'El administrador te retiró de la sala.' });
        window.setTimeout(() => conn.close(), 120);
      } catch {
        // Ignorar
      }
      this.online.connections.delete(playerId);
    }
    this.hostRegistrarEvento(`${jugador.name} fue retirado de la sala.`, false);
    this.hostDifundirEstado();
  }

  hostIniciarCompetencia() {
    if (this.online.mode !== 'host' || this.online.status !== 'lobby') return;
    if (this.online.players.length === 0) return;

    this.online.status = 'playing';
    this.online.winnerText = '';
    this.online.elimLog = [
      { text: '¡Competencia iniciada! Cuenta regresiva 3-2-1.', isElim: false },
    ];
    for (const p of this.online.players) {
      p.alive = true;
      p.score = 0;
      p.deliveries = 0;
      p.level = 1;
      p.maxCombo = 0;
      p.reason = '';
      p.disconnected = false;
    }

    this.hostDifundir({
      type: 'match_start',
      worldMode: this.online.worldMode,
      difficultyId: this.online.difficultyId,
      state: this.serializarEstadoSala(),
    });

    if (this.online.syncTimerId) window.clearInterval(this.online.syncTimerId);
    this.online.syncTimerId = window.setInterval(() => {
      if (this.online.mode === 'host' && this.online.status === 'playing') {
        this.hostDifundir({
          type: 'scoreboard_sync',
          state: this.serializarEstadoSala(),
        });
      }
    }, 1000);

    this.renderConsolaHost();
  }

  hostVerificarFinPartida(forzado = false) {
    if (this.online.mode !== 'host' || this.online.status !== 'playing') return;

    const t1 = this.online.players.filter((p) => p.team === 1);
    const t2 = this.online.players.filter((p) => p.team === 2);
    const alive1 = t1.filter((p) => p.alive).length;
    const alive2 = t2.filter((p) => p.alive).length;
    const score1 = t1.reduce((acc, p) => acc + (p.score || 0), 0);
    const score2 = t2.reduce((acc, p) => acc + (p.score || 0), 0);

    let debeTerminar = forzado;
    let winnerText = '';

    if (t1.length > 0 && t2.length > 0) {
      if (alive1 === 0 && alive2 > 0) {
        debeTerminar = true;
        winnerText = `¡EQUIPO 2 (NARANJA) GANA POR SUPERVIVENCIA! (${alive2} en pie)`;
      } else if (alive2 === 0 && alive1 > 0) {
        debeTerminar = true;
        winnerText = `¡EQUIPO 1 (AZUL) GANA POR SUPERVIVENCIA! (${alive1} en pie)`;
      } else if (alive1 === 0 && alive2 === 0) {
        debeTerminar = true;
        if (score1 > score2) winnerText = `¡EQUIPO 1 (AZUL) GANA POR PUNTOS! (${score1.toLocaleString('es-ES')} PTS)`;
        else if (score2 > score1) winnerText = `¡EQUIPO 2 (NARANJA) GANA POR PUNTOS! (${score2.toLocaleString('es-ES')} PTS)`;
        else winnerText = '¡EMPATE DE EQUIPOS!';
      } else if (forzado) {
        if (alive1 !== alive2) {
          winnerText = alive1 > alive2
            ? `¡EQUIPO 1 (AZUL) GANA! (${alive1} vs ${alive2} vivos)`
            : `¡EQUIPO 2 (NARANJA) GANA! (${alive2} vs ${alive1} vivos)`;
        } else if (score1 !== score2) {
          winnerText = score1 > score2
            ? `¡EQUIPO 1 (AZUL) GANA POR PUNTOS! (${score1.toLocaleString('es-ES')} PTS)`
            : `¡EQUIPO 2 (NARANJA) GANA POR PUNTOS! (${score2.toLocaleString('es-ES')} PTS)`;
        } else {
          winnerText = '¡EMPATE DE EQUIPOS!';
        }
      }
    } else if (alive1 + alive2 === 0 || forzado) {
      debeTerminar = true;
      const top = [...this.online.players].sort((a, b) => (b.score || 0) - (a.score || 0))[0];
      winnerText = top
        ? `¡COMPETENCIA FINALIZADA! LÍDER: ${top.name} (${(top.score || 0).toLocaleString('es-ES')} PTS)`
        : 'COMPETENCIA FINALIZADA';
    }

    if (!debeTerminar) return;

    if (this.online.syncTimerId) {
      window.clearInterval(this.online.syncTimerId);
      this.online.syncTimerId = 0;
    }
    this.online.status = 'ended';
    this.online.winnerText = winnerText;
    this.hostRegistrarEvento(winnerText, false);
    this.hostDifundir({
      type: 'match_ended',
      winnerText,
      state: this.serializarEstadoSala(),
    });
    this.renderConsolaHost();
  }

  hostVolverALobby() {
    if (this.online.mode !== 'host') return;
    if (this.online.syncTimerId) {
      window.clearInterval(this.online.syncTimerId);
      this.online.syncTimerId = 0;
    }
    this.online.status = 'lobby';
    this.online.winnerText = '';
    this.online.players = this.online.players.filter((p) => !p.disconnected && this.online.connections.has(p.id));
    for (const p of this.online.players) {
      p.alive = true;
      p.score = 0;
      p.deliveries = 0;
      p.level = 1;
      p.maxCombo = 0;
      p.reason = '';
    }
    this.hostRegistrarEvento('Sala abierta para una nueva carrera.', false);
    this.hostDifundir({
      type: 'return_to_lobby',
      state: this.serializarEstadoSala(),
    });
    this.renderConsolaHost();
  }

  cerrarSalaHost() {
    this.hostDifundir({ type: 'room_closed', reason: 'El administrador cerró la sala.' });
    this.limpiarSesionOnline();
    if (dom.modalOnlineHost) dom.modalOnlineHost.classList.add('hidden');
    dom.screenStart.classList.remove('hidden');
  }

  renderRosterEnContenedor(container, players, isHostLobby) {
    if (!container) return;
    container.innerHTML = '';
    if (players.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'roster-empty';
      empty.textContent = 'Sin participantes aún';
      container.appendChild(empty);
      return;
    }

    const sorted = [...players].sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      return (b.score || 0) - (a.score || 0);
    });

    for (const p of sorted) {
      const av = AVATARES[p.avatarId] || AVATARES.rayo;
      const row = document.createElement('div');
      row.className = 'roster-row';
      if (p.id === this.online.myId) row.classList.add('is-me');
      if (!p.alive) row.classList.add('is-eliminated');

      const dot = document.createElement('span');
      dot.className = 'avatar-mini';
      dot.style.setProperty('--c1', av.c1);
      dot.style.setProperty('--c2', av.c2);

      const info = document.createElement('div');
      info.className = 'roster-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'roster-name';
      nameEl.textContent = p.id === this.online.myId ? `${p.name} (Tú)` : p.name;

      const subEl = document.createElement('span');
      subEl.className = 'roster-sub';
      if (this.online.status === 'lobby') {
        subEl.textContent = 'Listo en sala';
      } else if (p.alive) {
        subEl.textContent = `Corriendo · ${(p.score || 0).toLocaleString('es-ES')} PTS · ${p.deliveries || 0} ent.`;
      } else {
        subEl.textContent = `Eliminado (${p.reason || 'Fuera'}) · ${(p.score || 0).toLocaleString('es-ES')} PTS`;
      }

      info.append(nameEl, subEl);
      row.append(dot, info);

      if (isHostLobby) {
        const actions = document.createElement('div');
        actions.className = 'roster-actions';

        const btnSwap = document.createElement('button');
        btnSwap.type = 'button';
        btnSwap.className = 'roster-btn';
        btnSwap.title = `Mover al Equipo ${p.team === 1 ? 2 : 1}`;
        btnSwap.textContent = '↔';
        btnSwap.addEventListener('click', () => this.hostMoverJugador(p.id));

        const btnKick = document.createElement('button');
        btnKick.type = 'button';
        btnKick.className = 'roster-btn btn-kick';
        btnKick.title = 'Retirar de la sala';
        btnKick.textContent = '✕';
        btnKick.addEventListener('click', () => this.hostExpulsarJugador(p.id));

        actions.append(btnSwap, btnKick);
        row.appendChild(actions);
      }

      container.appendChild(row);
    }
  }

  renderFeedEnContenedor(container, items) {
    if (!container) return;
    container.innerHTML = '';
    if (!items || items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'elim-feed-item';
      empty.textContent = 'Sin eventos todavía.';
      container.appendChild(empty);
      return;
    }
    for (const item of items) {
      const div = document.createElement('div');
      div.className = item.isElim ? 'elim-feed-item is-elim' : 'elim-feed-item';
      div.textContent = item.text;
      container.appendChild(div);
    }
  }

  renderConsolaHost() {
    if (this.online.mode !== 'host') return;
    const t1 = this.online.players.filter((p) => p.team === 1);
    const t2 = this.online.players.filter((p) => p.team === 2);
    const alive1 = t1.filter((p) => p.alive).length;
    const alive2 = t2.filter((p) => p.alive).length;
    const score1 = t1.reduce((acc, p) => acc + (p.score || 0), 0);
    const score2 = t2.reduce((acc, p) => acc + (p.score || 0), 0);
    const del1 = t1.reduce((acc, p) => acc + (p.deliveries || 0), 0);
    const del2 = t2.reduce((acc, p) => acc + (p.deliveries || 0), 0);
    const esLobby = this.online.status === 'lobby';
    const esJugando = this.online.status === 'playing';
    const esFin = this.online.status === 'ended';

    if (dom.hostStatusText) {
      if (this.online.status === 'connecting') dom.hostStatusText.textContent = 'Conectando...';
      else if (esLobby) dom.hostStatusText.textContent = `Sala activa · ${this.online.players.length}/16 jugadores`;
      else if (esJugando) dom.hostStatusText.textContent = `En vivo · ${alive1 + alive2} corredores activos`;
      else if (esFin) dom.hostStatusText.textContent = 'Competencia finalizada';
    }

    if (dom.hostSettingsRow) {
      dom.hostSettingsRow.classList.toggle('hidden', !esLobby);
    }
    if (dom.hostWinnerBanner) {
      dom.hostWinnerBanner.classList.toggle('hidden', !this.online.winnerText);
      dom.hostWinnerBanner.textContent = this.online.winnerText || '';
    }

    if (dom.hostT1Count) {
      dom.hostT1Count.textContent = esLobby ? `${t1.length}/${MAX_PLAYERS_PER_TEAM}` : `${alive1}/${t1.length} vivos`;
    }
    if (dom.hostT2Count) {
      dom.hostT2Count.textContent = esLobby ? `${t2.length}/${MAX_PLAYERS_PER_TEAM}` : `${alive2}/${t2.length} vivos`;
    }
    if (dom.hostT1Meta) dom.hostT1Meta.textContent = `${score1.toLocaleString('es-ES')} PTS · ${del1} entregas`;
    if (dom.hostT2Meta) dom.hostT2Meta.textContent = `${score2.toLocaleString('es-ES')} PTS · ${del2} entregas`;

    this.renderRosterEnContenedor(dom.hostT1List, t1, esLobby);
    this.renderRosterEnContenedor(dom.hostT2List, t2, esLobby);
    this.renderFeedEnContenedor(dom.hostElimFeed, this.online.elimLog);

    if (dom.btnHostStart) {
      dom.btnHostStart.classList.toggle('hidden', !esLobby);
      dom.btnHostStart.disabled = !esLobby || this.online.players.length === 0;
    }
    if (dom.btnHostFinish) dom.btnHostFinish.classList.toggle('hidden', !esJugando);
    if (dom.btnHostRematch) dom.btnHostRematch.classList.toggle('hidden', !esFin);
  }

  // --------------------------------------------------------------------------
  // Flujo de Jugador (Unirse por Código · Competencia · Alertas en Vivo)
  // --------------------------------------------------------------------------

  abrirUnirseSala(prefillCode = '') {
    this.limpiarSesionOnline();
    if (dom.joinError) {
      dom.joinError.textContent = '';
      dom.joinError.classList.add('hidden');
    }
    if (dom.btnJoinConfirm) {
      dom.btnJoinConfirm.disabled = false;
      dom.btnJoinConfirm.textContent = 'UNIRSE A SALA';
    }
    if (dom.inputRoomCode && prefillCode) {
      dom.inputRoomCode.value = prefillCode;
    }
    dom.screenStart.classList.add('hidden');
    if (dom.modalOnlineHost) dom.modalOnlineHost.classList.add('hidden');
    if (dom.modalOnlineRoom) dom.modalOnlineRoom.classList.add('hidden');
    if (dom.modalOnlineJoin) dom.modalOnlineJoin.classList.remove('hidden');
    if (dom.inputRoomCode && !prefillCode) {
      dom.inputRoomCode.focus();
    }
  }

  mostrarErrorJoin(texto) {
    if (dom.joinError) {
      dom.joinError.textContent = texto;
      dom.joinError.classList.remove('hidden');
    }
    if (dom.btnJoinConfirm) {
      dom.btnJoinConfirm.disabled = false;
      dom.btnJoinConfirm.textContent = 'UNIRSE A SALA';
    }
  }

  unirseASala() {
    const rawCode = dom.inputRoomCode ? dom.inputRoomCode.value : '';
    const code = rawCode.toUpperCase().replace(/[^A-Z0-9]/g, '').trim();
    if (code.length < 4) {
      this.mostrarErrorJoin('Ingresa el código de sala válido proporcionado por el administrador.');
      return;
    }

    this.limpiarSesionOnline();
    this.online.mode = 'player';
    this.online.status = 'connecting';
    this.online.roomCode = code;
    this.online.myTeam = this.online.selectedJoinTeam === 2 ? 2 : 1;

    if (dom.joinError) dom.joinError.classList.add('hidden');
    if (dom.btnJoinConfirm) {
      dom.btnJoinConfirm.disabled = true;
      dom.btnJoinConfirm.textContent = 'CONECTANDO...';
    }

    const PeerCtor = obtenerPeerCtor();
    if (!PeerCtor) {
      this.limpiarSesionOnline();
      this.mostrarErrorJoin('No se pudo cargar PeerJS desde CDN. Verifica tu conexión a internet y recarga la página.');
      return;
    }

    const peer = new PeerCtor({
      debug: 1,
      config: PEER_ICE_CONFIG,
    });
    this.online.peer = peer;

    this.online.joinTimeoutId = window.setTimeout(() => {
      if (this.online.status === 'connecting') {
        this.limpiarSesionOnline();
        this.mostrarErrorJoin(`No se encontró la sala ${code} o no respondió a tiempo.`);
      }
    }, 10500);

    peer.on('open', (myId) => {
      if (this.online.peer !== peer) return;
      this.online.myId = myId;
      const conn = peer.connect(`${PEER_ROOM_PREFIX}${code}`, { reliable: true });
      this.online.hostConn = conn;

      conn.on('open', () => {
        if (this.online.hostConn !== conn) return;
        conn.send({
          type: 'join_request',
          name: this.obtenerNombreJugador(),
          avatarId: this.avatarId,
          team: this.online.myTeam,
        });
      });

      conn.on('data', (msg) => this.jugadorProcesarMensaje(msg));
      conn.on('close', () => {
        if (this.online.mode === 'player' && this.online.hostConn === conn) {
          this.salirDeSalaOnline('Se cerró la conexión con la sala');
        }
      });
      conn.on('error', () => {
        if (this.online.status === 'connecting') {
          this.limpiarSesionOnline();
          this.mostrarErrorJoin('Error al conectar con la sala.');
        }
      });
    });

    peer.on('error', (err) => {
      if (this.online.peer !== peer) return;
      const errType = String(err?.type || '');
      if (this.online.status === 'connecting') {
        this.limpiarSesionOnline();
        const msg = errType === 'peer-unavailable'
          ? `La sala ${code} no existe o ya fue cerrada.`
          : 'No se pudo conectar al servidor PeerJS.';
        this.mostrarErrorJoin(msg);
      }
    });
  }

  enviarAlHost(payload) {
    if (this.online && this.online.hostConn && this.online.hostConn.open) {
      try {
        this.online.hostConn.send(payload);
      } catch {
        // Ignorar fallo puntual
      }
    }
  }

  async alternarCompartirPantalla() {
    if (this.online.mode !== 'player') return;
    if (this.online.screenStream) {
      this.detenerCompartirPantalla();
      this.enviarAlHost({ type: 'screen_share_status', active: false });
      this.actualizarEstadoCompartirPantalla('Pantalla no compartida. Puedes activarla de nuevo cuando quieras.', false);
      return;
    }
    if (!window.isSecureContext && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
      this.actualizarEstadoCompartirPantalla('Chrome y Brave requieren HTTPS o localhost para compartir pantalla.', false);
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      this.actualizarEstadoCompartirPantalla('La captura está bloqueada. Abre la sala en HTTPS o localhost.', false);
      return;
    }
    if (navigator.userActivation && !navigator.userActivation.isActive) {
      this.actualizarEstadoCompartirPantalla('Pulsa directamente este botón para abrir el selector de pantalla.', false);
      return;
    }
    try {
      // Chrome/Brave son más estrictos con las restricciones iniciales.
      // Solicitamos la captura sin limitarla y optimizamos la pista después.
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack?.applyConstraints) {
        videoTrack.applyConstraints({ frameRate: { ideal: 15, max: 24 } }).catch(() => {});
      }
      if (this.online.mode !== 'player' || !this.online.peer) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      this.online.screenStream = stream;
      const [track] = stream.getVideoTracks();
      if (track) track.addEventListener('ended', () => {
        if (this.online.screenStream === stream) {
          this.detenerCompartirPantalla();
          this.enviarAlHost({ type: 'screen_share_status', active: false });
          this.actualizarEstadoCompartirPantalla('Compartición finalizada desde el navegador.', false);
        }
      });
      this.online.screenCall = this.online.peer.call(`${PEER_ROOM_PREFIX}${this.online.roomCode}`, stream, {
        metadata: { playerId: this.online.myId },
      });
      this.online.screenCall.on('close', () => { this.online.screenCall = null; });
      this.online.screenCall.on('error', () => {
        this.actualizarEstadoCompartirPantalla('No se pudo conectar con el administrador.', false);
      });
      this.enviarAlHost({ type: 'screen_share_status', active: true });
      this.actualizarEstadoCompartirPantalla('Pantalla compartida con el administrador.', true);
    } catch (error) {
      if (error?.name === 'AbortError') return;
      const mensajes = {
        NotAllowedError: 'Chrome/Brave bloquearon el permiso. Revisa el candado de la dirección y permite Captura de pantalla.',
        InvalidStateError: 'La ventana perdió el foco. Pulsa Compartir pantalla otra vez.',
        NotReadableError: 'El sistema no pudo capturar esa pantalla. Prueba seleccionando otra ventana o pestaña.',
        NotFoundError: 'No hay ninguna pantalla disponible para compartir.',
        TypeError: 'La captura no está disponible en este contexto. Usa HTTPS o localhost.',
      };
      const detalle = mensajes[error?.name] || `Error de captura${error?.name ? ` (${error.name})` : ''}.`;
      this.actualizarEstadoCompartirPantalla(detalle, false);
    }
  }

  detenerCompartirPantalla() {
    if (this.online?.screenCall) {
      try { this.online.screenCall.close(); } catch { /* Ignorar */ }
      this.online.screenCall = null;
    }
    if (this.online?.screenStream) {
      this.online.screenStream.getTracks().forEach((track) => track.stop());
      this.online.screenStream = null;
    }
  }

  actualizarEstadoCompartirPantalla(texto, activo) {
    if (dom.playerScreenShareStatus) dom.playerScreenShareStatus.textContent = texto;
    if (dom.btnShareScreen) {
      dom.btnShareScreen.textContent = activo ? 'DEJAR DE COMPARTIR' : 'COMPARTIR PANTALLA';
      dom.btnShareScreen.classList.toggle('screen-share-active', Boolean(activo));
    }
  }

  hostRecibirPantalla(peerId, stream) {
    if (this.online.mode !== 'host') return;
    this.online.screenVideos.set(peerId, stream);
    stream.getVideoTracks().forEach((track) => {
      track.addEventListener('ended', () => this.hostPerderPantalla(peerId), { once: true });
    });
    this.renderPantallasHost();
  }

  hostPerderPantalla(peerId) {
    if (this.online.screenVideos) this.online.screenVideos.delete(peerId);
    this.renderPantallasHost();
  }

  renderPantallasHost() {
    if (!dom.hostScreenGrid || !this.online || this.online.mode !== 'host') return;
    dom.hostScreenGrid.innerHTML = '';
    const entries = [...this.online.screenVideos.entries()];
    if (dom.hostScreenCount) dom.hostScreenCount.textContent = `${entries.length} conectadas`;
    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'screen-monitor-empty';
      empty.textContent = 'Las pantallas autorizadas aparecerán aquí.';
      dom.hostScreenGrid.appendChild(empty);
      return;
    }
    for (const [peerId, stream] of entries) {
      const player = this.online.players.find((item) => item.id === peerId);
      const card = document.createElement('article');
      card.className = 'screen-monitor-card';
      const title = document.createElement('div');
      title.className = 'screen-monitor-title';
      title.textContent = player?.name || 'Jugador conectado';
      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      video.srcObject = stream;
      video.addEventListener('error', () => this.hostPerderPantalla(peerId), { once: true });
      card.append(title, video);
      dom.hostScreenGrid.appendChild(card);
    }
  }

  aplicarEstadoDesdeHost(state) {
    if (!state || typeof state !== 'object') return;
    this.online.roomCode = state.roomCode || this.online.roomCode;
    this.online.status = state.status || this.online.status;
    this.online.worldMode = state.worldMode || this.online.worldMode;
    this.online.difficultyId = state.difficultyId || this.online.difficultyId;
    this.online.winnerText = state.winnerText || '';
    if (Array.isArray(state.players)) {
      this.online.players = state.players;
      const yo = this.online.players.find((p) => p.id === this.online.myId);
      if (yo) this.online.myTeam = yo.team;
    }
    if (Array.isArray(state.elimLog)) {
      this.online.elimLog = state.elimLog;
    }
    if (Array.isArray(state.chatLog)) {
      this.online.chatLog = state.chatLog.slice(-40);
      for (const m of this.online.chatLog) {
        if (m && m.id) this.online.seenChatIds.add(m.id);
      }
    }
  }

  jugadorProcesarMensaje(msg) {
    if (!msg || typeof msg !== 'object' || this.online.mode !== 'player') return;

    if (msg.type === 'join_rejected') {
      this.limpiarSesionOnline();
      this.mostrarErrorJoin(msg.reason || 'No fue posible unirse a la sala.');
      return;
    }

    if (msg.type === 'join_accepted') {
      if (this.online.joinTimeoutId) {
        window.clearTimeout(this.online.joinTimeoutId);
        this.online.joinTimeoutId = 0;
      }
      this.online.myId = msg.playerId || this.online.myId;
      this.aplicarEstadoDesdeHost(msg.state);
      if (dom.modalOnlineJoin) dom.modalOnlineJoin.classList.add('hidden');
      this.renderSalaJugador();
      if (dom.modalOnlineRoom) dom.modalOnlineRoom.classList.remove('hidden');
      return;
    }

    if (msg.type === 'room_notice') {
      this.mostrarToast(msg.message || 'Aviso de sala', 'toast-combo-lost');
      return;
    }

    if (msg.type === 'room_state' || msg.type === 'scoreboard_sync') {
      this.aplicarEstadoDesdeHost(msg.state);
      if (this.estado === ESTADOS.JUGANDO) {
        this.actualizarOnlineHud();
      } else {
        this.renderSalaJugador();
      }
      return;
    }

    if (msg.type === 'match_start') {
      this.aplicarEstadoDesdeHost(msg.state);
      this.online.lastRunSummary = null;
      this.online.progressAccum = 0;
      this.seleccionarMundoModo(msg.worldMode || 'tour', true);
      this.seleccionarDificultad(msg.difficultyId || 'normal', true);
      this.iniciarCuentaRegresivaOnline();
      return;
    }

    if (msg.type === 'player_eliminated_broadcast') {
      this.aplicarEstadoDesdeHost(msg.state);
      this.actualizarOnlineHud();

      if (msg.eliminated && msg.eliminated.id !== this.online.myId) {
        this.audio.eliminacionCompetidor();
        this.mostrarAlertaEliminacion(
          msg.eliminated,
          msg.aliveTeam1,
          msg.totalTeam1,
          msg.aliveTeam2,
          msg.totalTeam2
        );
      }

      if (this.estado !== ESTADOS.JUGANDO) {
        this.renderSalaJugador();
      }
      return;
    }

    if (msg.type === 'match_ended') {
      this.aplicarEstadoDesdeHost(msg.state);
      this.online.winnerText = msg.winnerText || this.online.winnerText;

      if (this.estado === ESTADOS.JUGANDO || this.estado === ESTADOS.PAUSA) {
        this.estado = ESTADOS.FIN;
        this.vibrar(0);
        this.online.lastRunSummary = {
          score: Math.floor(this.distanceScore + this.bonusScore),
          deliveries: this.deliveries,
          maxCombo: this.maxCombo || 0,
          team: this.online.myTeam,
          reason: 'COMPETENCIA FINALIZADA',
        };
        dom.hud.classList.add('hidden');
        dom.screenPause.classList.add('hidden');
        if (dom.onlineHud) dom.onlineHud.classList.add('hidden');
        if (dom.powerupHud) dom.powerupHud.classList.add('hidden');
      }

      this.audio.nivelSubido();
      this.renderSalaJugador();
      if (dom.modalOnlineRoom) dom.modalOnlineRoom.classList.remove('hidden');
      return;
    }

    if (msg.type === 'return_to_lobby') {
      this.aplicarEstadoDesdeHost(msg.state);
      this.online.lastRunSummary = null;
      this.estado = ESTADOS.INICIO;
      this.resetGameState();
      dom.hud.classList.add('hidden');
      dom.screenPause.classList.add('hidden');
      if (dom.onlineHud) dom.onlineHud.classList.add('hidden');
      this.renderSalaJugador();
      if (dom.modalOnlineRoom) dom.modalOnlineRoom.classList.remove('hidden');
      return;
    }

    if (msg.type === 'chat_broadcast' && msg.message && typeof msg.message === 'object') {
      const chatMsg = msg.message;
      const msgId = typeof chatMsg.id === 'string' ? chatMsg.id : '';
      if (msgId && this.online.seenChatIds.has(msgId)) return;
      if (msgId) {
        this.online.seenChatIds.add(msgId);
        if (this.online.seenChatIds.size > 200) {
          const firstKey = this.online.seenChatIds.values().next().value;
          if (firstKey !== undefined) this.online.seenChatIds.delete(firstKey);
        }
      }
      this.online.chatLog.push(chatMsg);
      if (this.online.chatLog.length > 40) {
        this.online.chatLog.shift();
      }
      if (chatMsg.senderId !== this.online.myId) {
        this.audio.chatMensaje();
      }
      if (this.estado !== ESTADOS.JUGANDO) {
        this.renderChatJugador(true);
      }
      return;
    }

    if (msg.type === 'kicked' || msg.type === 'room_closed') {
      this.salirDeSalaOnline(msg.reason || 'La sala en línea fue cerrada.');
    }
  }

  iniciarCuentaRegresivaOnline() {
    this.limpiarTimersOnline();
    if (dom.modalOnlineRoom) dom.modalOnlineRoom.classList.add('hidden');
    if (dom.onlineCountdown && dom.onlineCountdownNum) {
      dom.onlineCountdown.classList.remove('hidden');
      const pasos = ['3', '2', '1', '¡YA!'];
      pasos.forEach((texto, idx) => {
        const tid = window.setTimeout(() => {
          if (this.online.mode !== 'player') return;
          if (dom.onlineCountdownNum) dom.onlineCountdownNum.textContent = texto;
          this.audio.cuentaRegresiva(idx === pasos.length - 1);
          if (idx === pasos.length - 1) {
            const hideId = window.setTimeout(() => {
              if (dom.onlineCountdown) dom.onlineCountdown.classList.add('hidden');
              if (this.online.mode === 'player' && this.online.status === 'playing') {
                this.iniciarPartida();
              }
            }, 420);
            this.online.countdownTimers.push(hideId);
          }
        }, idx * 820);
        this.online.countdownTimers.push(tid);
      });
    } else {
      this.iniciarPartida();
    }
  }

  actualizarOnlineHud() {
    if (!dom.onlineHud || this.online.mode !== 'player') return;
    const t1 = this.online.players.filter((p) => p.team === 1);
    const t2 = this.online.players.filter((p) => p.team === 2);
    const alive1 = t1.filter((p) => p.alive).length;
    const alive2 = t2.filter((p) => p.alive).length;
    const score1 = t1.reduce((acc, p) => acc + (p.score || 0), 0);
    const score2 = t2.reduce((acc, p) => acc + (p.score || 0), 0);

    if (dom.onlineHudT1Alive) dom.onlineHudT1Alive.textContent = `${alive1}/${t1.length}`;
    if (dom.onlineHudT2Alive) dom.onlineHudT2Alive.textContent = `${alive2}/${t2.length}`;
    if (dom.onlineHudT1Pts) dom.onlineHudT1Pts.textContent = score1.toLocaleString('es-ES');
    if (dom.onlineHudT2Pts) dom.onlineHudT2Pts.textContent = score2.toLocaleString('es-ES');
    if (dom.onlineHudT1) dom.onlineHudT1.classList.toggle('is-my-team', this.online.myTeam === 1);
    if (dom.onlineHudT2) dom.onlineHudT2.classList.toggle('is-my-team', this.online.myTeam === 2);
  }

  mostrarAlertaEliminacion(eliminated, alive1, total1, alive2, total2) {
    if (!dom.onlineElimLayer) return;
    const card = document.createElement('div');
    card.className = `elim-alert team-${eliminated.team === 2 ? 2 : 1}`;

    const kicker = document.createElement('span');
    kicker.className = 'elim-alert-kicker';
    kicker.textContent = `JUGADOR ELIMINADO · EQUIPO ${eliminated.team}`;

    const title = document.createElement('span');
    title.className = 'elim-alert-title';
    title.textContent = `${eliminated.name} perdió la carrera`;

    const sub = document.createElement('span');
    sub.className = 'elim-alert-sub';
    sub.textContent = `${eliminated.reason} · Vivos: Eq.1 (${alive1}/${total1}) · Eq.2 (${alive2}/${total2})`;

    card.append(kicker, title, sub);
    dom.onlineElimLayer.appendChild(card);

    while (dom.onlineElimLayer.childElementCount > 3) {
      dom.onlineElimLayer.firstElementChild?.remove();
    }

    window.setTimeout(() => {
      card.remove();
    }, 3650);
  }

  renderSalaJugador() {
    if (this.online.mode !== 'player') return;
    const t1 = this.online.players.filter((p) => p.team === 1);
    const t2 = this.online.players.filter((p) => p.team === 2);
    const alive1 = t1.filter((p) => p.alive).length;
    const alive2 = t2.filter((p) => p.alive).length;
    const score1 = t1.reduce((acc, p) => acc + (p.score || 0), 0);
    const score2 = t2.reduce((acc, p) => acc + (p.score || 0), 0);

    const worldLabel =
      this.online.worldMode === 'tour'
        ? 'Tour Mundial'
        : (MUNDOS[this.online.worldMode]?.titulo || 'Azoteas');
    const diffLabel = (DIFICULTADES[this.online.difficultyId] || DIFICULTADES.normal).nombre;

    if (dom.playerRoomTitle) dom.playerRoomTitle.textContent = `Sala ${this.online.roomCode}`;
    if (dom.playerRoomMeta) dom.playerRoomMeta.textContent = `${worldLabel} · ${diffLabel}`;

    const esLobby = this.online.status === 'lobby';
    const esFin = this.online.status === 'ended';

    if (dom.playerRoomEyebrow) {
      if (esLobby) dom.playerRoomEyebrow.textContent = 'ESPERANDO INICIO DEL ADMINISTRADOR';
      else if (esFin) dom.playerRoomEyebrow.textContent = 'COMPETENCIA FINALIZADA';
      else dom.playerRoomEyebrow.textContent = 'FUISTE ELIMINADO · COMPETENCIA EN VIVO';
    }

    if (dom.playerOnlineBanner) {
      if (this.online.winnerText) {
        dom.playerOnlineBanner.textContent = this.online.winnerText;
        dom.playerOnlineBanner.classList.remove('hidden');
      } else if (!esLobby && this.online.lastRunSummary) {
        dom.playerOnlineBanner.textContent = `Eliminado por: ${this.online.lastRunSummary.reason}. Viendo resultados de los demás jugadores en vivo...`;
        dom.playerOnlineBanner.classList.remove('hidden');
      } else {
        dom.playerOnlineBanner.classList.add('hidden');
      }
    }

    const summary = this.online.lastRunSummary;
    if (dom.playerPersonalStats) {
      dom.playerPersonalStats.classList.toggle('hidden', !summary);
      if (summary) {
        if (dom.onlineOverScore) dom.onlineOverScore.textContent = summary.score.toLocaleString('es-ES');
        if (dom.onlineOverDeliveries) dom.onlineOverDeliveries.textContent = String(summary.deliveries);
        if (dom.onlineOverCombo) dom.onlineOverCombo.textContent = `×${summary.maxCombo}`;
        if (dom.onlineOverTeam) dom.onlineOverTeam.textContent = `EQ. ${summary.team}`;
      }
    }

    if (dom.playerT1Count) {
      dom.playerT1Count.textContent = esLobby ? `${t1.length}/${MAX_PLAYERS_PER_TEAM}` : `${alive1}/${t1.length} vivos`;
    }
    if (dom.playerT2Count) {
      dom.playerT2Count.textContent = esLobby ? `${t2.length}/${MAX_PLAYERS_PER_TEAM}` : `${alive2}/${t2.length} vivos`;
    }
    if (dom.playerT1Meta) dom.playerT1Meta.textContent = `${score1.toLocaleString('es-ES')} PTS`;
    if (dom.playerT2Meta) dom.playerT2Meta.textContent = `${score2.toLocaleString('es-ES')} PTS`;

    this.renderRosterEnContenedor(dom.playerT1List, t1, false);
    this.renderRosterEnContenedor(dom.playerT2List, t2, false);
    this.renderFeedEnContenedor(dom.playerElimFeed, this.online.elimLog);
    this.renderChatJugador(false);

    if (dom.btnSwitchTeam) {
      dom.btnSwitchTeam.classList.toggle('hidden', !esLobby);
      dom.btnSwitchTeam.textContent = `CAMBIAR A EQUIPO ${this.online.myTeam === 1 ? 2 : 1}`;
    }
  }

  enviarMensajeChatSala() {
    if (this.online.mode !== 'player' || !dom.inputRoomChat) return;
    if (!this.online.hostConn || !this.online.hostConn.open) {
      this.mostrarToast('Sin conexión activa con la sala', 'toast-combo-lost');
      return;
    }
    const cleanText = dom.inputRoomChat.value.trim().replace(/\s+/g, ' ').slice(0, 140);
    if (!cleanText) return;

    this.audio.desbloquear();
    const msgId = `${this.online.myId || 'p'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    dom.inputRoomChat.value = '';
    if (dom.btnChatSend) dom.btnChatSend.disabled = true;

    this.enviarAlHost({
      type: 'chat_message',
      id: msgId,
      text: cleanText,
    });
    dom.inputRoomChat.focus();
  }

  renderChatJugador(forceScroll = false) {
    const container = dom.playerChatList;
    if (!container) return;

    const wasNearBottom =
      forceScroll || container.scrollHeight - container.scrollTop - container.clientHeight < 36;

    container.innerHTML = '';
    const mensajes = this.online.chatLog || [];
    if (mensajes.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-empty';
      empty.textContent = 'Aún no hay mensajes. Saluda a tu equipo mientras inicia la carrera.';
      container.appendChild(empty);
      return;
    }

    for (const m of mensajes) {
      const esMio = m.senderId === this.online.myId;
      const teamNum = m.team === 2 ? 2 : 1;

      const item = document.createElement('div');
      item.className = `chat-msg team-${teamNum}${esMio ? ' is-mine' : ''}`;

      const head = document.createElement('div');
      head.className = 'chat-msg-head';

      const sender = document.createElement('span');
      sender.className = `chat-msg-sender team-${teamNum}`;
      sender.textContent = `${m.senderName || 'Repartidor'}${esMio ? ' (Tú)' : ''} · Eq.${teamNum}`;

      const time = document.createElement('span');
      time.className = 'chat-msg-time';
      time.textContent = m.time || '';

      head.append(sender, time);

      const textEl = document.createElement('div');
      textEl.className = 'chat-msg-text';
      textEl.textContent = m.text || '';

      item.append(head, textEl);
      container.appendChild(item);
    }

    if (wasNearBottom || forceScroll) {
      container.scrollTop = container.scrollHeight;
    }
  }

  salirDeSalaOnline(motivo = '') {
    this.limpiarSesionOnline();
    if (dom.modalOnlineHost) dom.modalOnlineHost.classList.add('hidden');
    if (dom.modalOnlineJoin) dom.modalOnlineJoin.classList.add('hidden');
    if (dom.modalOnlineRoom) dom.modalOnlineRoom.classList.add('hidden');
    this.volverAlMenu();
    if (motivo) {
      this.mostrarToast(motivo, 'toast-weather');
    }
  }

  // ==========================================================================
  // 12. BUCLE PRINCIPAL CON CONTROL PARA SOFTWARE WEBGL
  // ==========================================================================

  afterDraw(cb) {
    const gl = this.renderer.getContext();
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  startLoop() {
    const tick = () => {
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = this.clock.elapsedTime;

      if (this.estado === ESTADOS.JUGANDO) {
        this.updatePlaying(dt, elapsed);
      }

      this.audio.actualizarAmbiente(
        this.currentWorldId,
        this.estado === ESTADOS.JUGANDO,
        this.speed || BASE_SPEED,
        dt,
        this.weatherId || 'despejado'
      );
      this.actualizarClima(dt, elapsed);
      this.actualizarParticulas(dt);
      this.actualizarCamara(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }
}

// Arranque de la PWA y del juego 3D
inicializarPWA();
new RepartidorGame();
