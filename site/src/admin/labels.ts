/** Russian captions for the operator console. Anything not listed is shown under its own key. */
export const SECTIONS: Record<string, string> = {
  person: 'Профиль',
  products: 'Проекты (меню пицц)',
  stats: 'Цифры',
  stack: 'Стек',
  fuelRods: 'Reactor Oven: стержни',
  aiWorkflow: 'AI Chef',
  dataScience: 'Data Lab',
  about: 'О себе',
  experience: 'Опыт',
  education: 'Образование',
  sceneText: 'Надписи в сцене',
};

export const FIELDS: Record<string, string> = {
  name: 'Название / имя', nickname: 'Ник', title: 'Должность', tagline: 'Строка под вывеской', slogan: 'Слоган на билборде',
  pitch: 'Питч одной фразой', location: 'Город', languages: 'Языки', email: 'Email', links: 'Ссылки', github: 'GitHub',
  linkedin: 'LinkedIn', x: 'X (Twitter)', oldSite: 'Старый сайт', cvPdf: 'Файл CV', path: 'Карьерный путь', current: 'Сейчас',
  openTo: 'Открыт к предложениям', id: 'ID (латиница; пусто: возьмётся из названия)', kind: 'Тип', status: 'Статус', url: 'Ссылка',
  blurb: 'Описание', role: 'Моя роль', proud: 'Чем горжусь', stack: 'Стек', art: 'Постер (4:3)', artAlt: 'Описание постера для незрячих',
  pizza: 'Картинка пиццы (вид сверху, квадрат)', toppings: 'Топпинги (падают на пиццу)', secret: 'Секретная: открывается после просмотра остальных',
  value: 'Число', suffix: 'Суффикс', label: 'Подпись', note: 'Примечание', headline: 'Заголовок', steps: 'Шаги', text: 'Текст',
  robotLines: 'Реплики робота', pineappleLine: 'Реплика про ананас', intro: 'Вступление', projects: 'Проекты', tools: 'Инструменты',
  series: 'Числа для осциллографа', paragraphs: 'Абзацы', stories: 'Истории', company: 'Компания', period: 'Период', school: 'Учебное заведение',
  sign: 'Вывеска', roadSign: 'Дорожный знак', billboardChef: 'Имя шефа на билборде', criticalLamp: 'Табличка у лампы', classified: 'Надпись «засекречено»',
  loading: 'Текст загрузки', lever: 'Подпись рычага', stable: 'Сообщение после перегрузки', bugFixed: 'Сообщение «баг починен»',
  earlier: 'Раньше', design: 'Дизайн',
};

/** Fields that get a multi-line box. */
export const LONG = new Set(['blurb', 'proud', 'text', 'pitch', 'intro', 'artAlt', 'role', 'roadSign']);
/** Fields that hold a picture. */
export const IMAGES: Record<string, [number, number]> = { art: [1024, 768], pizza: [512, 512] };

/** A line of guidance under a section's title. */
export const HINTS: Record<string, string> = {
  person: 'Имя, контакты и ссылки: их показывают Delivery, About и страница /cv.',
  products: 'Каждый проект: пицца под колпаком в киоске и карточка в меню. В киоске помещается до 7.',
  stats: 'Крупные цифры в Reactor Oven и на странице /cv.',
  fuelRods: 'Стержни в печи: от 1 до 12, по одному на технологию.',
  aiWorkflow: 'Шаги процесса и реплики робота-повара.',
  dataScience: 'Терминал Data Lab: проекты, инструменты и числа для осциллографа.',
  sceneText: 'Надписи на вывеске, знаках и экранах. Вывеска: последнее слово идёт второй строкой крупно, остальное первой. В подписи дорожного знака перенос строки сохраняется.',
};
