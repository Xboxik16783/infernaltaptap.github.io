// База данных для INFERNAL TAP TAP
// 10 уровней редкости, 35 уникальных существ, 5 улучшений алтаря и 9 тиров слуг

const RARITIES = [
  {
    id: 'common',
    index: 0,
    name: 'Обычный',
    color: '#9ca3af',
    glow: 'rgba(156, 163, 175, 0.55)',
    multiplier: 1,
    baseWeight: 5200
  },
  {
    id: 'uncommon',
    index: 1,
    name: 'Необычный',
    color: '#22c55e',
    glow: 'rgba(34, 197, 94, 0.65)',
    multiplier: 2.5,
    baseWeight: 2600
  },
  {
    id: 'rare',
    index: 2,
    name: 'Редкий',
    color: '#3b82f6',
    glow: 'rgba(59, 130, 246, 0.75)',
    multiplier: 6,
    baseWeight: 1200
  },
  {
    id: 'epic',
    index: 3,
    name: 'Эпический',
    color: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.82)',
    multiplier: 15,
    baseWeight: 540
  },
  {
    id: 'mythic',
    index: 4,
    name: 'Мифический',
    color: '#f97316',
    glow: 'rgba(249, 115, 22, 0.88)',
    multiplier: 40,
    baseWeight: 240
  },
  {
    id: 'legendary',
    index: 5,
    name: 'Легендарный',
    color: '#eab308',
    glow: 'rgba(234, 179, 8, 0.92)',
    multiplier: 120,
    baseWeight: 110
  },
  {
    id: 'demonic',
    index: 6,
    name: 'Демонический',
    color: '#dc2626',
    glow: 'rgba(220, 38, 38, 0.95)',
    multiplier: 350,
    baseWeight: 52
  },
  {
    id: 'abyssal',
    index: 7,
    name: 'Бездны',
    color: '#06b6d4',
    glow: 'rgba(6, 182, 212, 0.98)',
    multiplier: 1000,
    baseWeight: 24
  },
  {
    id: 'celestial_fallen',
    index: 8,
    name: 'Небесно-Падший',
    color: '#f8fafc',
    glow: 'rgba(248, 250, 252, 1.0)',
    multiplier: 3500,
    baseWeight: 10
  },
  {
    id: 'primordial_chaos',
    index: 9,
    name: 'Первородный Хаос',
    color: '#ffd700',
    glow: 'rgba(255, 215, 0, 1.0)',
    multiplier: 12000,
    baseWeight: 4
  }
];

// 35 Уникальных видов шариков-существ
const CREATURES = [
  { id: 1, key: 'imp', name: 'Бесёнок', title: 'Мелкий озорник из серных ям с острыми рожками', weight: 100, baseValue: 1, bodyColor: '#c83232', accentColor: '#ff9e44', eyeColor: '#ffea00' },
  { id: 2, key: 'hellhound_pup', name: 'Адский Щенок', title: 'Висячие ушки, угольный носик и пылающий язычок', weight: 92, baseValue: 1.4, bodyColor: '#3b2826', accentColor: '#ff5722', eyeColor: '#ffab00' },
  { id: 3, key: 'cat_demon', name: 'Кото-демон', title: 'Мурлычет на частоте, вызывающей мелкие землетрясения', weight: 86, baseValue: 1.8, bodyColor: '#2d233d', accentColor: '#e040fb', eyeColor: '#00e676' },
  { id: 4, key: 'abyss_slime', name: 'Слизень Бездны', title: 'Пульсирующий сгусток эфирной слизи с ядром внутри', weight: 82, baseValue: 2.2, bodyColor: '#0d7a6f', accentColor: '#64ffda', eyeColor: '#ffffff' },
  { id: 5, key: 'cyclops', name: 'Циклопчик', title: 'Одноглазый наблюдатель подземных перекрёстков', weight: 76, baseValue: 2.8, bodyColor: '#6b4c8c', accentColor: '#d1b3ff', eyeColor: '#ff3d00' },
  { id: 6, key: 'hell_bat', name: 'Летучая Мышь', title: 'Бесшумно порхает над рунами в поисках тёплых искр', weight: 72, baseValue: 3.4, bodyColor: '#3a2e4f', accentColor: '#ff4081', eyeColor: '#ffeb3b' },
  { id: 7, key: 'ember_skull', name: 'Черепок', title: 'Весёлый череп, внутри которого горит вечный уголёк', weight: 68, baseValue: 4.2, bodyColor: '#d6cfc2', accentColor: '#ff5252', eyeColor: '#ff6d00' },
  { id: 8, key: 'horned_rabbit', name: 'Рогатый Кролик', title: 'Милый вольпертингер из пепельных лесов преисподней', weight: 64, baseValue: 5.0, bodyColor: '#8d6e63', accentColor: '#ffccbc', eyeColor: '#ff1744' },
  { id: 9, key: 'pumpkin_head', name: 'Тыквоголовый', title: 'Светильник Джека, впитавший пламя девятого круга', weight: 60, baseValue: 6.2, bodyColor: '#e65100', accentColor: '#4caf50', eyeColor: '#fff176' },
  { id: 10, key: 'shadow_raven', name: 'Теневой Ворон', title: 'Собирает блестящие осколки душ в своё гнездо', weight: 56, baseValue: 7.5, bodyColor: '#1e222d', accentColor: '#7c4dff', eyeColor: '#ffab40' },
  { id: 11, key: 'gargoyle', name: 'Горгулья', title: 'Оживший страж обсидиановых шпилей Цитадели', weight: 52, baseValue: 9.0, bodyColor: '#546e7a', accentColor: '#ff7043', eyeColor: '#ff5252' },
  { id: 12, key: 'baphomet_kid', name: 'Козлик Бафомет', title: 'Юный адепт тёмных ритуалов с витыми рожками', weight: 48, baseValue: 11, bodyColor: '#4e342e', accentColor: '#ffd54f', eyeColor: '#ff1744' },
  { id: 13, key: 'wraith', name: 'Призрак', title: 'Бесплотный шёпот забытых клятв и холодного тумана', weight: 45, baseValue: 13.5, bodyColor: '#4dd0e1', accentColor: '#e0f7fa', eyeColor: '#1a237e' },
  { id: 14, key: 'hell_spider', name: 'Адский Паук', title: 'Плетёт паутину из раскалённых нитей обсидиана', weight: 42, baseValue: 16, bodyColor: '#211824', accentColor: '#d50000', eyeColor: '#ff1744' },
  { id: 15, key: 'salamander', name: 'Саламандра', title: 'Купается в лавовых озёрах, словно в утренней росе', weight: 39, baseValue: 19, bodyColor: '#d84315', accentColor: '#ffd600', eyeColor: '#1b5e20' },
  { id: 16, key: 'mecha_imp', name: 'Меха-бес', title: 'Паровой гомункул из адских кузниц с латунным визором', weight: 36, baseValue: 23, bodyColor: '#8d6e2f', accentColor: '#00e5ff', eyeColor: '#00e5ff' },
  { id: 17, key: 'mimic', name: 'Мимик', title: 'Притворяется сундуком с сокровищами, пока не моргнёт', weight: 33, baseValue: 28, bodyColor: '#6d4c41', accentColor: '#ffc107', eyeColor: '#ff3d00' },
  { id: 18, key: 'plague_doctor', name: 'Чумной Ворон', title: 'Алхимик миазмов, перегоняющий эфир в чистые души', weight: 30, baseValue: 34, bodyColor: '#263238', accentColor: '#76ff03', eyeColor: '#76ff03' },
  { id: 19, key: 'basilisk', name: 'Василиск', title: 'Змеиный царёк, чей взгляд превращает сомнения в пепел', weight: 28, baseValue: 41, bodyColor: '#2e7d32', accentColor: '#c6ff00', eyeColor: '#ffea00' },
  { id: 20, key: 'wyrmling', name: 'Дракончик', title: 'Маленький крылатый ящер с большим запасом огненного дыхания', weight: 25, baseValue: 50, bodyColor: '#b71c1c', accentColor: '#ffb300', eyeColor: '#fff59d' },
  { id: 21, key: 'magma_golem', name: 'Магмовый Голем', title: 'Сфера из треснувшего базальта с пульсирующей магмой', weight: 23, baseValue: 60, bodyColor: '#2b2629', accentColor: '#ff3d00', eyeColor: '#ffea00' },
  { id: 22, key: 'banshee', name: 'Банши', title: 'Её серебристый плач резонирует с кристаллами пентаграммы', weight: 21, baseValue: 72, bodyColor: '#7e57c2', accentColor: '#e1bee7', eyeColor: '#ffffff' },
  { id: 23, key: 'blood_slime', name: 'Кровавый Симбиот', title: 'Живой рубиновый паразит с подвижными щупальцами', weight: 19, baseValue: 86, bodyColor: '#880e4f', accentColor: '#ff4081', eyeColor: '#ffd740' },
  { id: 24, key: 'bone_knight', name: 'Костяной Рыцарь', title: 'Павший паладин в рогатом шлеме проклятого легиона', weight: 17, baseValue: 105, bodyColor: '#455a64', accentColor: '#eceff1', eyeColor: '#00b0ff' },
  { id: 25, key: 'hell_jester', name: 'Адский Шут', title: 'Жонглирует блуждающими огоньками при дворе Архидемона', weight: 15, baseValue: 125, bodyColor: '#6a1b9a', accentColor: '#ffca28', eyeColor: '#00e676' },
  { id: 26, key: 'succubus_orb', name: 'Суккуб-шар', title: 'Очаровательная демонесса с сердечком на кончике хвоста', weight: 13.5, baseValue: 150, bodyColor: '#ad1457', accentColor: '#ff80ab', eyeColor: '#fff176' },
  { id: 27, key: 'void_moth', name: 'Мотылёк Пустоты', title: 'Летящий на свет рун мотылёк с узором всевидящих глаз', weight: 12, baseValue: 180, bodyColor: '#311b92', accentColor: '#b388ff', eyeColor: '#64ffda' },
  { id: 28, key: 'wendigo', name: 'Вендиго', title: 'Древний дух голодных пустошей с ветвистыми рогами', weight: 10.5, baseValue: 220, bodyColor: '#37474f', accentColor: '#80deea', eyeColor: '#00e5ff' },
  { id: 29, key: 'cerberus', name: 'Цербер', title: 'Трёхглавый страж врат Аида в миниатюрном облике', weight: 9.2, baseValue: 265, bodyColor: '#3e2723', accentColor: '#ff6e40', eyeColor: '#ffab00' },
  { id: 30, key: 'beholder', name: 'Созерцатель', title: 'Парящий шар с главным оком и десятком магических стебельков', weight: 8.0, baseValue: 320, bodyColor: '#4a148c', accentColor: '#ea80fc', eyeColor: '#ffea00' },
  { id: 31, key: 'kitsune', name: 'Огненный Лис', title: 'Девятихвостый дух инфернального пламени и иллюзий', weight: 6.8, baseValue: 390, bodyColor: '#ef6c00', accentColor: '#fff9c4', eyeColor: '#00e5ff' },
  { id: 32, key: 'hydra_orb', name: 'Гидра', title: 'Трёхголовая змея серных болот, регенерирующая ману', weight: 5.6, baseValue: 480, bodyColor: '#00695c', accentColor: '#a7ffeb', eyeColor: '#ff5252' },
  { id: 33, key: 'archdemon', name: 'Архидемон', title: 'Властелин легиона с короной из раскалённых углей', weight: 4.5, baseValue: 600, bodyColor: '#7f0000', accentColor: '#ffd740', eyeColor: '#ffffff' },
  { id: 34, key: 'fallen_seraph', name: 'Падший Серафим', title: 'Шестикрылое око с треснувшим нимбом небесного изгнанника', weight: 3.5, baseValue: 780, bodyColor: '#eceff1', accentColor: '#ffd54f', eyeColor: '#ff1744' },
  { id: 35, key: 'leviathan', name: 'Левиафан Бездны', title: 'Древнейший змей первозданных глубин, пожиратель звёзд', weight: 2.5, baseValue: 1050, bodyColor: '#004d40', accentColor: '#18ffff', eyeColor: '#ffd740' }
];

// 5 Улучшений Алтаря
const ALTAR_UPGRADES = [
  {
    id: 'spawn_rate',
    name: 'Зов Бездны',
    icon: '⏱️',
    desc: 'Уменьшает интервал призыва новых сфер на пентаграмме.',
    baseCost: 15,
    costScale: 1.55,
    maxLevel: 60,
    getEffectText: (lvl) => {
      const interval = Math.max(0.22, 2.2 * Math.pow(0.945, lvl));
      return `Интервал спавна: ${interval.toFixed(2)} сек`;
    }
  },
  {
    id: 'luck',
    name: 'Инфернальная Удача',
    icon: '🍀',
    desc: 'Повышает шанс появления редких видов существ и высоких редкостей.',
    baseCost: 35,
    costScale: 1.65,
    maxLevel: 100,
    getEffectText: (lvl) => `Бонус удачи: +${(lvl * 12).toFixed(0)}%`
  },
  {
    id: 'soul_value',
    name: 'Алхимия Душ',
    icon: '💎',
    desc: 'Увеличивает ценность каждой собранной сферы для вас и ваших слуг.',
    baseCost: 25,
    costScale: 1.52,
    maxLevel: 200,
    getEffectText: (lvl) => {
      const mult = Math.pow(1.22, lvl);
      return `Множитель душ: x${mult < 100 ? mult.toFixed(2) : Math.round(mult)}`;
    }
  },
  {
    id: 'capacity',
    name: 'Вместимость Алтаря',
    icon: '🔮',
    desc: 'Увеличивает максимальное число сфер, одновременно ждущих на арене.',
    baseCost: 40,
    costScale: 1.72,
    maxLevel: 42,
    getEffectText: (lvl) => `Макс. сфер на поле: ${8 + lvl}`
  },
  {
    id: 'magnet',
    name: 'Магнит Касания',
    icon: '🧲',
    desc: 'Расширяет ауру сбора вокруг пальца при проведении по экрану.',
    baseCost: 30,
    costScale: 1.62,
    maxLevel: 35,
    getEffectText: (lvl) => `Радиус захвата: ${36 + lvl * 5} px`
  }
];

// 9 Тиров Работников (Автосборщиков)
const WORKERS_DATA = [
  {
    id: 'sinner_net',
    name: 'Грешник с сачком',
    icon: '🥅',
    desc: 'Неуклюже бегает по кругу и ловит сферы сачком.',
    unlockCost: 50,
    rankBaseCost: 75,
    speedBaseCost: 60,
    multiBaseCost: 140,
    baseInterval: 3.4,
    orbitRadiusRatio: 0.96,
    color: '#a1a1aa'
  },
  {
    id: 'minor_imp',
    name: 'Мелкий Бес',
    icon: '😈',
    desc: 'Шустрый бесёнок, пикирующий на ближайшие сферы.',
    unlockCost: 350,
    rankBaseCost: 480,
    speedBaseCost: 400,
    multiBaseCost: 900,
    baseInterval: 2.8,
    orbitRadiusRatio: 0.84,
    color: '#f87171'
  },
  {
    id: 'hellhound',
    name: 'Адская Гончая',
    icon: '🐕',
    desc: 'Стремительный зверь, выслеживающий самые сочные сферы.',
    unlockCost: 2200,
    rankBaseCost: 2900,
    speedBaseCost: 2500,
    multiBaseCost: 5400,
    baseInterval: 2.3,
    orbitRadiusRatio: 0.72,
    color: '#fb923c'
  },
  {
    id: 'shadow_witch',
    name: 'Теневая Ведьма',
    icon: '🧙‍♀️',
    desc: 'Притягивает сферы тёмными чарами прямо с рун.',
    unlockCost: 14000,
    rankBaseCost: 18500,
    speedBaseCost: 16000,
    multiBaseCost: 34000,
    baseInterval: 1.95,
    orbitRadiusRatio: 0.90,
    color: '#c084fc'
  },
  {
    id: 'bone_collector',
    name: 'Костяной Собиратель',
    icon: '💀',
    desc: 'Многорукий конструкт из костей, сгребающий души пачками.',
    unlockCost: 85000,
    rankBaseCost: 112000,
    speedBaseCost: 96000,
    multiBaseCost: 210000,
    baseInterval: 1.65,
    orbitRadiusRatio: 0.62,
    color: '#e2e8f0'
  },
  {
    id: 'succubus_envoy',
    name: 'Искусительница',
    icon: '💋',
    desc: 'Очаровывает целые группы существ одним взмахом крыльев.',
    unlockCost: 520000,
    rankBaseCost: 680000,
    speedBaseCost: 590000,
    multiBaseCost: 1250000,
    baseInterval: 1.4,
    orbitRadiusRatio: 0.78,
    color: '#f472b6'
  },
  {
    id: 'soul_reaper',
    name: 'Жнец Душ',
    icon: '⚰️',
    desc: 'Рассекает пространство косой, мгновенно пожиная сферы.',
    unlockCost: 3400000,
    rankBaseCost: 4400000,
    speedBaseCost: 3800000,
    multiBaseCost: 8200000,
    baseInterval: 1.15,
    orbitRadiusRatio: 0.52,
    color: '#38bdf8'
  },
  {
    id: 'archdemon_general',
    name: 'Архидемон',
    icon: '👹',
    desc: 'Полководец Пекла, обрушивающий вихрь огня на пентаграмму.',
    unlockCost: 24000000,
    rankBaseCost: 31000000,
    speedBaseCost: 27000000,
    multiBaseCost: 58000000,
    baseInterval: 0.95,
    orbitRadiusRatio: 0.66,
    color: '#ef4444'
  },
  {
    id: 'lord_of_hell',
    name: 'Владыка Пекла',
    icon: '👑',
    desc: 'Верховный повелитель преисподней, пожинающий души роями.',
    unlockCost: 180000000,
    rankBaseCost: 235000000,
    speedBaseCost: 205000000,
    multiBaseCost: 440000000,
    baseInterval: 0.78,
    orbitRadiusRatio: 0.42,
    color: '#facc15'
  }
];
