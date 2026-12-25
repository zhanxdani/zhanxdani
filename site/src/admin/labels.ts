import { MAX_PRODUCTS } from '../content';
import { SAME as ALIKE } from '../content-overrides';

/** Russian captions for the operator console. Anything not listed is shown under its own key. */
export const SECTIONS: Record<string, string> = {
  person: 'Профиль',
  products: 'Проекты (меню пицц)',
  stats: 'Цифры',
  stack: 'Стек',
  fuelRods: 'Печь-реактор: стержни',
  aiWorkflow: 'ИИ-повар',
  dataScience: 'Лаборатория данных',
  about: 'О себе',
  experience: 'Опыт',
  education: 'Образование',
  tableText: 'Надписи на столе',
  tourText: 'Экскурсия по 3D',
  sceneText: 'Надписи в сцене',
};

export const FIELDS: Record<string, string> = {
  name: 'Название / имя', nickname: 'Ник', title: 'Должность', tagline: 'Строка под вывеской', slogan: 'Слоган на билборде',
  pitch: 'Питч одной фразой', location: 'Город', timeZone: 'Часовой пояс (как Europe/Prague)', languages: 'Языки', email: 'Email', links: 'Ссылки', github: 'GitHub',
  linkedin: 'LinkedIn', x: 'X (Twitter)', cvPdf: 'Файл CV', path: 'Карьерный путь', current: 'Сейчас',
  openTo: 'Открыт к предложениям', id: 'ID (латиница; пусто: возьмётся из названия)', kind: 'Тип', status: 'Статус', url: 'Ссылка',
  blurb: 'Описание', role: 'Моя роль', proud: 'Чем горжусь', highlights: 'Ещё факты для /cv', stack: 'Стек', art: 'Постер (4:3)', artAlt: 'Описание постера для незрячих',
  shot: 'Скриншот для /cv (широкий)', shotPhone: 'Скриншот с телефона для /cv', shotAlt: 'Описание скриншотов для незрячих',
  pizza: 'Картинка пиццы (вид сверху, квадрат)', toppings: 'Топпинги (падают на пиццу)', secret: 'Секретная: открывается после просмотра остальных',
  value: 'Число', suffix: 'Суффикс', label: 'Подпись', short: 'Короткая подпись для /cv', note: 'Примечание', headline: 'Заголовок', steps: 'Шаги', text: 'Текст',
  robotLines: 'Реплики робота', pineappleLine: 'Реплика про ананас', intro: 'Вступление', projects: 'Проекты', tools: 'Инструменты',
  figures: 'Крупные цифры', series: 'Числа для самописца', paragraphs: 'Абзацы', stories: 'Истории', company: 'Компания', period: 'Период', school: 'Учебное заведение',
  sign: 'Вывеска', roadSign: 'Дорожный знак', billboardChef: 'Имя шефа на билборде', criticalLamp: 'Табличка у лампы', fuelBoard: 'Заголовок табло у печи', classified: 'Надпись «засекречено»',
  loading: 'Текст загрузки', lever: 'Подпись рычага', stable: 'Сообщение после перегрузки', bugFixed: 'Сообщение «баг починен»',
  earlier: 'Раньше', design: 'Дизайн',
  menu: 'Заголовок над коробками', menuHint: 'Подсказка под ним', openMe: 'Реплика курсора у первой коробки', viewer: 'Название стереоочков', ready: 'Сообщение «3D готово»', readyText: 'Пояснение к нему',
  inside: 'Реплика курсора, когда стол изучен', tour: 'Экскурсия по столу', at: 'Куда', say: 'Что сказать',
  invite: 'Приглашение', inviteText: 'Пояснение к нему', begin: 'Кнопка «начать»', resume: 'Кнопка «продолжить»', heading: 'Заголовок карточки', way: 'Ссылка внутрь',
  front: 'Фасад', stand: 'Киоск', world: 'Мини-мир в пицце', oven: 'Печь', cook: 'Повар', lab: 'Лаборатория', tv: 'Телевизор', contact: 'Машина и контакты',
};

/** Fields that get a multi-line box. */
export const LONG = new Set(['blurb', 'proud', 'text', 'pitch', 'intro', 'artAlt', 'shotAlt', 'role', 'roadSign']);
/** Fields that hold a picture. */
export const IMAGES: Record<string, [number, number]> = { art: [1024, 768], pizza: [512, 512], shot: [1520, 784], shotPhone: [460, 920] };

/** Fields that are the same in every language. (One of the links is not: the résumé to download is another file. The site sees to that.) */
export const SAME = new Set([...ALIKE, 'links']);

/** A line of guidance under a section's title. */
export const HINTS: Record<string, string> = {
  person: 'Имя, контакты и ссылки: их показывают «Доставка», «Обо мне» и страница /cv.',
  products: `Каждый проект: пицца под колпаком в киоске и карточка в меню. В киоске помещается до ${MAX_PRODUCTS}. На странице /cv первый проект показан крупно, остальные списком.`,
  stats: 'Крупные цифры: ИИ-повар, стол и страница /cv.',
  fuelRods: 'Стержни в печи: от 1 до 12, по одному на технологию.',
  aiWorkflow: 'Шаги процесса и реплики робота-повара.',
  dataScience: 'Терминал лаборатории: проекты, инструменты, крупные цифры и числа, которые рисует самописец.',
  tableText: 'Стол на главной странице. Экскурсия: остановки по порядку. «Куда»: placemat, tickets, notes, menu, check, receipt, datalab, napkin, viewer, ID проекта, boxes (все коробки) или box (первая). Незнакомое место пропускается.',
  tourText: 'Экскурсия на минуту: камера идёт за прокруткой. Факты на карточках берутся из других разделов, здесь только названия остановок на дороге, заголовки и ссылки.',
  sceneText: 'Надписи на вывеске, знаках и экранах. Вывеска: последнее слово идёт второй строкой крупно, остальное первой. В подписи дорожного знака перенос строки сохраняется.',
};
