export const PILLARS = [
  {
    id: "physical",
    code: "PHY",
    label: "Физический тонус",
    short: "Физика",
    desc: "Тренировки, режим сна, питание и тонус тела",
    color: "#10B981",
    bg: "rgba(16, 185, 129, 0.12)",
  },
  {
    id: "mental",
    code: "MNT",
    label: "Ментальная ясность",
    short: "Менталка",
    desc: "Глубокий фокус, обучение, когнитивный ресурс",
    color: "#3B82F6",
    bg: "rgba(59, 130, 246, 0.12)",
  },
  {
    id: "energy",
    code: "NRG",
    label: "Энергия и Ресурс",
    short: "Энергия",
    desc: "Защита от выгорания, баланс нагрузки и отдыха",
    color: "#F59E0B",
    bg: "rgba(245, 158, 11, 0.12)",
  },
];

export const TASK_DIFFICULTIES = [
  {
    id: "routine",
    label: "Лёгкая",
    xp: 15,
    gold: 5,
    pillarDelta: 2,
    bossDmg: 15,
  },
  {
    id: "focus",
    label: "Обычная",
    xp: 30,
    gold: 12,
    pillarDelta: 4,
    bossDmg: 25,
  },
  {
    id: "sprint",
    label: "Рывок",
    xp: 50,
    gold: 25,
    pillarDelta: 7,
    bossDmg: 40,
  },
];

export const ACHIEVEMENTS = [
  {
    id: "first_blood",
    title: "Точка отсчета",
    desc: "Выполни первую задачу по системе",
    icon: "⚡",
    condition: (user) => (user.totalTasks || 0) >= 1,
  },
  {
    id: "level_5",
    title: "Системный подход",
    desc: "Достигни 5-го ранга дисциплины",
    icon: "🛡️",
    condition: (user) => (user.level || 1) >= 5,
  },
  {
    id: "rich",
    title: "Резервный капитал",
    desc: "Накопи 500 единиц золота в казне",
    icon: "🪙",
    condition: (user) => (user.gold || 0) >= 500,
  },
  {
    id: "phy_80",
    title: "Атлетизм",
    desc: "Доведи Физический тонус до 80%",
    icon: "💪",
    condition: (user) =>
      (user.pillars?.physical || 0) >= 80 || (user.stats?.str || 0) >= 10,
  },
  {
    id: "mnt_80",
    title: "Ясный разум",
    desc: "Доведи Ментальную ясность до 80%",
    icon: "🧠",
    condition: (user) =>
      (user.pillars?.mental || 0) >= 80 || (user.stats?.int || 0) >= 10,
  },
  {
    id: "nrg_85",
    title: "Анти-выгорание",
    desc: "Удерживай Энергию на уровне 85%+",
    icon: "🔋",
    condition: (user) =>
      (user.pillars?.energy || 0) >= 85 || (user.stats?.end || 0) >= 10,
  },
  {
    id: "streak_7",
    title: "Неделя в ритме",
    desc: "Удерживай серию активности 7 дней",
    icon: "🔥",
    condition: (user) =>
      (user.streak || 0) >= 7 || (user.stats?.cha || 0) >= 10,
  },
];

export const SHOP_ITEMS = [
  {
    id: "cs2",
    title: "1 час игровой сессии",
    price: 100,
    icon: "🎮",
    desc: "Осознанный отдых без ущерба режиму",
  },
  {
    id: "movie",
    title: "Просмотр фильма / аниме",
    price: 80,
    icon: "🍿",
    desc: "Вечерняя разгрузка после закрытия задач",
  },
  {
    id: "pastry",
    title: "Любимый десерт / кофе",
    price: 60,
    icon: "☕",
    desc: "Приятный бонус за выполненный план",
  },
  {
    id: "day_off",
    title: "Вечер без гаджетов и учебы",
    price: 150,
    icon: "🌿",
    desc: "Полная перезагрузка нервной системы",
  },
];

export const BAD_HABITS = [
  {
    id: "scroll",
    title: "Соцсети > 1 ч",
    damage: 12,
    mentalDrain: 6,
    icon: "📱",
  },
  {
    id: "skip_sleep",
    title: "Сон < 6 ч",
    damage: 18,
    mentalDrain: 8,
    icon: "🌙",
  },
  {
    id: "junk_food",
    title: "Фастфуд / сахар",
    damage: 10,
    physicalDrain: 5,
    icon: "🍔",
  },
  {
    id: "lazy",
    title: "Пропустил нагрузку",
    damage: 15,
    physicalDrain: 6,
    icon: "🛋️",
  },
];

export const INITIAL_MARATHONS = [
  {
    id: "frontend_master",
    title: "Инженерный фокус: Frontend (60 дней)",
    desc: "Ежедневная практика архитектуры, чистого кода и проектирования интерфейсов.",
    progress: 0,
    maxProgress: 60,
    xpPerStep: 40,
    finalXp: 1500,
    finalGold: 500,
    icon: "💻",
    pillar: "mental",
  },
  {
    id: "clean_code",
    title: "Алгоритмы и Системный дизайн (60 дней)",
    desc: "Разбор сложных задач, оптимизация структуры данных и работа без отвлечений.",
    progress: 0,
    maxProgress: 60,
    xpPerStep: 50,
    finalXp: 2000,
    finalGold: 700,
    icon: "🧠",
    pillar: "mental",
  },
  {
    id: " athletic_base",
    title: "Физическая форма и Режим (45 дней)",
    desc: "Силовые тренировки, контроль сна и дисциплина восстановления.",
    progress: 0,
    maxProgress: 45,
    xpPerStep: 35,
    finalXp: 1200,
    finalGold: 450,
    icon: "🏋️",
    pillar: "physical",
  },
];

export const JOURNAL_STATES = [
  {
    id: "flow",
    icon: "⚡",
    label: "Поток",
    color: "#10B981",
    mentalDelta: 10,
    energyDelta: 6,
  },
  {
    id: "calm",
    icon: "🛡️",
    label: "Ровный фон",
    color: "#3B82F6",
    mentalDelta: 8,
    energyDelta: 5,
  },
  {
    id: "scattered",
    icon: "🌫️",
    label: "Рассеянность",
    color: "#8B95A5",
    mentalDelta: 8,
    energyDelta: 4,
  },
  {
    id: "anxiety",
    icon: "⚠️",
    label: "Тревога",
    color: "#F59E0B",
    mentalDelta: 12,
    energyDelta: 8,
  },
  {
    id: "burnout",
    icon: "🔋",
    label: "Истощение",
    color: "#E11D48",
    mentalDelta: 10,
    energyDelta: 12,
  },
];

export const JOURNAL_TRIGGERS = [
  "Учеба и Проекты",
  "Финансы и Бюджет",
  "Режим и Сон",
  "Прокрастинация",
  "Окружение и Семья",
  "Здоровье и Спорт",
];

export const SMART_PROMPTS = {
  flow: [
    "Какие условия сегодня помогли войти в состояние глубокой концентрации?",
    "Какое решение сегодня сэкономило максимум времени и сил?",
    "Как зафиксировать этот рабочий ритм на завтрашнее утро?",
  ],
  calm: [
    "Что сегодня прошло именно так, как было запланировано?",
    "Какая базовая привычка сегодня удержала день в порядке?",
    "Какую одну главную задачу стоит спокойно закрыть завтра до обеда?",
  ],
  scattered: [
    "На какие внешние раздражители (уведомления, соцсети, мелкие дела) сегодня уходило внимание?",
    "Какую задачу ты сегодня откладывал, потому что она казалась слишком большой?",
    "Если разбить самую сложную задачу завтрашнего дня на 10-минутный шаг — с чего именно начать?",
  ],
  anxiety: [
    "Какая конкретная неопределенность сейчас вызывает больше всего фонового напряжения?",
    "Что находится в зоне твоего прямого контроля прямо сейчас, а что — нет?",
    "Какое одно простое действие снизит эту тревогу хотя бы на 20%?",
  ],
  burnout: [
    "Какое обязательство или ожидание сегодня истощило твой ресурс сильнее всего?",
    "Что можно безболезненно отменить или перенести завтра, чтобы дать нервной системе восстановиться?",
    "Во сколько сегодня реально лечь спать, чтобы вернуть физический и ментальный тонус?",
  ],
};

export const JOURNAL_PROMPTS = [
  "Какой главный вывод можно сделать по итогам сегодняшнего дня?",
  "Что сегодня отнимало энергию, а что — восстанавливало её?",
  "Какое одно действие сделает завтрашний день спокойнее и продуктивнее?",
];
