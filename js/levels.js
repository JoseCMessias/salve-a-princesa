// Definição das 3 fases e diálogos de "Salve a Princesa"
window.GameLevels = (() => {
  const GROUND_Y = 148;

  function buildStage(stageNum, princessName) {
    if (stageNum === 1) {
      return {
        num: 1,
        name: 'FASE 1: FLORESTA DOS GOBLINS',
        theme: 'forest',
        width: 1420,
        spawn: { x: 28, y: GROUND_Y - 16 },
        portalX: 1350,
        introDialogue: [
          {
            speaker: `Princesa ${princessName}`,
            portrait: 'princess',
            text: `Socorro! Lorde Malakor me raptou e me levou para a Torre Sombria!`
          },
          {
            speaker: 'Herói',
            portrait: 'knight',
            text: `Aguente firme, ${princessName}! Minha espada abrirá caminho pela floresta!`
          }
        ],
        platforms: [
          // Chão contínuo com um pequeno fosso raso
          { x: 0, y: GROUND_Y, w: 560, h: 32, kind: 'grass' },
          { x: 615, y: GROUND_Y, w: 805, h: 32, kind: 'grass' },
          // Plataformas elevadas
          { x: 240, y: 112, w: 72, h: 10, kind: 'wood' },
          { x: 430, y: 106, w: 80, h: 10, kind: 'wood' },
          { x: 565, y: 122, w: 48, h: 10, kind: 'wood' },
          { x: 750, y: 108, w: 88, h: 10, kind: 'wood' },
          { x: 960, y: 98, w: 92, h: 10, kind: 'wood' },
          { x: 1120, y: 114, w: 68, h: 10, kind: 'wood' }
        ],
        spikes: [
          { x: 560, y: GROUND_Y + 12, w: 55, h: 16 }
        ],
        crates: [
          { x: 268, y: 98, drop: 'gem' },
          { x: 465, y: 92, drop: 'potion' },
          { x: 785, y: 94, drop: 'gem' },
          { x: 1145, y: 100, drop: 'potion' }
        ],
        items: [
          { x: 160, y: 132, type: 'gem' },
          { x: 583, y: 106, type: 'gem' },
          { x: 998, y: 82, type: 'gem' }
        ],
        torches: [],
        enemies: [
          { type: 'slime', x: 210, y: GROUND_Y - 10, patrol: [170, 290] },
          { type: 'goblin', x: 350, y: GROUND_Y - 14, patrol: [300, 440] },
          { type: 'goblin', x: 460, y: 92, patrol: [435, 495] },
          { type: 'slime', x: 690, y: GROUND_Y - 10, patrol: [640, 760] },
          { type: 'archer', x: 790, y: 94, patrol: [760, 820] },
          { type: 'goblin', x: 880, y: GROUND_Y - 14, patrol: [820, 960] },
          { type: 'archer', x: 1000, y: 84, patrol: [965, 1035] },
          { type: 'goblin', x: 1160, y: GROUND_Y - 14, patrol: [1080, 1240] },
          { type: 'goblin_elite', x: 1265, y: GROUND_Y - 16, patrol: [1200, 1325] }
        ]
      };
    }

    if (stageNum === 2) {
      return {
        num: 2,
        name: 'FASE 2: MASMORRA DAS SOMBRAS',
        theme: 'dungeon',
        width: 1560,
        spawn: { x: 28, y: GROUND_Y - 16 },
        portalX: 1490,
        introDialogue: [
          {
            speaker: 'Herói',
            portrait: 'knight',
            text: `A Masmorra do Castelo... Os esqueletos bloqueiam frontalmente — apare seus golpes com o escudo!`
          }
        ],
        platforms: [
          { x: 0, y: GROUND_Y, w: 340, h: 32, kind: 'stone' },
          { x: 405, y: GROUND_Y, w: 310, h: 32, kind: 'stone' },
          { x: 785, y: GROUND_Y, w: 330, h: 32, kind: 'stone' },
          { x: 1180, y: GROUND_Y, w: 380, h: 32, kind: 'stone' },
          // Pontes e degraus de pedra
          { x: 190, y: 114, w: 68, h: 10, kind: 'stone_plat' },
          { x: 350, y: 124, w: 46, h: 10, kind: 'stone_plat' },
          { x: 520, y: 106, w: 90, h: 10, kind: 'stone_plat' },
          { x: 725, y: 120, w: 50, h: 10, kind: 'stone_plat' },
          { x: 890, y: 104, w: 96, h: 10, kind: 'stone_plat' },
          { x: 1122, y: 122, w: 50, h: 10, kind: 'stone_plat' },
          { x: 1260, y: 108, w: 72, h: 10, kind: 'stone_plat' }
        ],
        spikes: [
          { x: 340, y: GROUND_Y + 12, w: 65, h: 16 },
          { x: 715, y: GROUND_Y + 12, w: 70, h: 16 },
          { x: 1115, y: GROUND_Y + 12, w: 65, h: 16 }
        ],
        crates: [
          { x: 215, y: 100, drop: 'gem' },
          { x: 555, y: 92, drop: 'potion' },
          { x: 925, y: 90, drop: 'gem' },
          { x: 1290, y: 94, drop: 'potion' }
        ],
        items: [
          { x: 368, y: 108, type: 'gem' },
          { x: 745, y: 104, type: 'gem' },
          { x: 1142, y: 106, type: 'gem' }
        ],
        torches: [100, 280, 480, 660, 860, 1060, 1250, 1430],
        enemies: [
          { type: 'skeleton', x: 245, y: GROUND_Y - 16, patrol: [170, 315] },
          { type: 'bat', x: 380, y: 66, patrol: [330, 470] },
          { type: 'skeleton', x: 560, y: GROUND_Y - 16, patrol: [440, 680] },
          { type: 'archer', x: 580, y: 92, patrol: [530, 600] },
          { type: 'bat', x: 750, y: 62, patrol: [690, 840] },
          { type: 'skeleton', x: 930, y: GROUND_Y - 16, patrol: [820, 1060] },
          { type: 'goblin', x: 930, y: 90, patrol: [895, 970] },
          { type: 'bat', x: 1150, y: 60, patrol: [1090, 1230] },
          { type: 'skeleton_warden', x: 1360, y: GROUND_Y - 18, patrol: [1250, 1450] }
        ]
      };
    }

    // FASE 3: TORRE DO LORDE SOMBRIO + CHEFÃO
    return {
      num: 3,
      name: 'FASE 3: TORRE DO LORDE SOMBRIO',
      theme: 'tower',
      width: 1440,
      spawn: { x: 28, y: GROUND_Y - 16 },
      portalX: null, // Vitória ocorre ao derrotar o chefão!
      bossArena: {
        triggerX: 1090,
        lockLeft: 1100,
        lockRight: 1420,
        princessPos: { x: 1388, y: GROUND_Y - 16 }
      },
      introDialogue: [
        {
          speaker: 'Herói',
          portrait: 'knight',
          text: `A Torre do Lorde Sombrio! A Princesa ${princessName} está na sala do trono logo adiante!`
        }
      ],
      bossDialogue: [
        {
          speaker: 'Lorde Malakor',
          portrait: 'malakor',
          text: `Você ousou invadir minha torre? A Princesa ${princessName} nunca sairá daqui!`
        },
        {
          speaker: `Princesa ${princessName}`,
          portrait: 'princess',
          text: `Cuidado com a espada negra dele! Use a esquiva ou apare os golpes no momento exato!`
        }
      ],
      platforms: [
        { x: 0, y: GROUND_Y, w: 460, h: 32, kind: 'obsidian' },
        { x: 525, y: GROUND_Y, w: 320, h: 32, kind: 'obsidian' },
        { x: 905, y: GROUND_Y, w: 535, h: 32, kind: 'obsidian' },
        // Plataformas da subida
        { x: 230, y: 112, w: 74, h: 10, kind: 'obsidian_plat' },
        { x: 470, y: 120, w: 48, h: 10, kind: 'obsidian_plat' },
        { x: 640, y: 106, w: 84, h: 10, kind: 'obsidian_plat' },
        { x: 850, y: 120, w: 48, h: 10, kind: 'obsidian_plat' },
        // Plataformas táticas na arena do chefão
        { x: 1150, y: 108, w: 54, h: 9, kind: 'obsidian_plat' },
        { x: 1295, y: 108, w: 54, h: 9, kind: 'obsidian_plat' }
      ],
      spikes: [
        { x: 460, y: GROUND_Y + 12, w: 65, h: 16 },
        { x: 845, y: GROUND_Y + 12, w: 60, h: 16 }
      ],
      crates: [
        { x: 260, y: 98, drop: 'gem' },
        { x: 675, y: 92, drop: 'potion' },
        { x: 1030, y: GROUND_Y - 14, drop: 'potion' }
      ],
      items: [
        { x: 490, y: 104, type: 'gem' },
        { x: 870, y: 104, type: 'gem' },
        { x: 1065, y: GROUND_Y - 14, type: 'potion' }
      ],
      torches: [90, 280, 560, 760, 980, 1140, 1260, 1380],
      enemies: [
        { type: 'skeleton', x: 250, y: GROUND_Y - 16, patrol: [170, 390] },
        { type: 'bat', x: 485, y: 60, patrol: [410, 560] },
        { type: 'archer', x: 675, y: 92, patrol: [645, 710] },
        { type: 'skeleton_warden', x: 730, y: GROUND_Y - 18, patrol: [590, 820] },
        { type: 'bat', x: 870, y: 58, patrol: [810, 950] },
        { type: 'boss', x: 1320, y: GROUND_Y - 24, patrol: [1120, 1360] }
      ]
    };
  }

  return { buildStage, GROUND_Y };
})();
