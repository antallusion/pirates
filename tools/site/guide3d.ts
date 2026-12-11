// The encyclopedia's own first section (owner, 2026-12-11: «энциклопедия тоже 3д… больше никакого 2д»): how the 3D game
// is played, written from the 3D client itself (gravetide-3d src/live: ring.js — a tap and the ring of actions; hud.js —
// the captain's plate, the dial, the wheel, the sails and the guns, the windows' keys; port.js and harbour.js; win-chart.js;
// board.js; homeisle.js and win-isle.js; win-captain.js, win-gear.js, win-fit.js, ev-book.js, win-shop.js) and shown in
// its own pictures: the live client photographed in a headless browser on a local 3D server (site/img/g3d/*.webp).
// The rest of the book is the 3D game's «Лоция» (gravetide-nd shared/src/data/guide, the same text its book window reads).

type Tr = [string, string];
export interface Slide3d { img: string; text: Tr }
export interface Article3d { id: string; title: Tr; summary: Tr; tags: string[]; slides: Slide3d[]; related?: string[] }

/** A 3D photograph of the site's: /site/img/g3d/<name>.webp. */
export const g3dImg = (name: string) => `/site/img/g3d/${name}.webp`;

export const SECTION_3D: Tr = ['Playing in 3D', 'Как играть в 3D'];

export const GUIDE_3D: Article3d[] = [
  {
    id: 'g3d-start', title: ['First voyage', 'Первый выход в море'],
    summary: ['Choose a captain, name her and the ship, and put to sea: the game opens in your home port.', 'Выберите капитана, назовите его и корабль — и в море: игра начинается в родном порту.'],
    tags: ['start', 'captain', 'name', 'старт', 'начало', 'капитан', 'ник'],
    slides: [
      { img: 'start', text: ['The start: the captains on the left, the chosen one as a 3D figure in the middle with the school, the gift and four orders. A tap on an order opens its card.', 'Старт: слева капитаны, выбранный стоит 3D-фигурой в центре — его школа, дар и четыре приказа. Тап по приказу открывает его карточку.'] },
      { img: 'start', text: ['Type the captain’s name and the ship’s, then press «To sea». The name is how other captains, the rating and the website’s shop know you.', 'Впишите имя капитана и название корабля и нажмите «В море». По имени вас знают другие капитаны, рейтинг и магазин сайта.'] },
      { img: 'port', text: ['You come aboard in port: the port’s window is open. Trade, hire and take a quest, then «To sea».', 'Вы появляетесь в порту, его окно уже открыто. Торгуйте, нанимайте, возьмите задание — и «В море».'] },
    ],
    related: ['g3d-ring', 'g3d-port'],
  },
  {
    id: 'g3d-ring', title: ['A tap and the ring of actions', 'Тап и круг действий'],
    summary: ['Everything is ordered one way: tap a thing — a ship, a port, an island, the sea — and choose in the ring of round buttons about it.', 'Всё делается одним способом: коснитесь предмета — корабля, порта, острова или моря — и выберите действие в круге кнопок вокруг него.'],
    tags: ['ring', 'tap', 'order', 'круг', 'тап', 'приказ', 'действия', 'управление'],
    slides: [
      { img: 'ring', text: ['A tap on the open sea puts a mark there and opens the ring: «Sail here». The ship sets the course and the sails by herself.', 'Тап по открытому морю ставит там метку и открывает круг: «Плыть сюда». Корабль сам ляжет на курс и поставит паруса.'] },
      { img: 'sea', text: ['A tap on another ship: «Fire», «Board her», «Sail alongside», the talks (a ceasefire, a hire). On a port: «Enter port»; on a sign on the sea: «Sail to the sign».', 'Тап по чужому кораблю: «Огонь», «На абордаж», «Плыть рядом», переговоры (перемирие, найм). По порту — «Войти в порт», по знаку на море — «Плыть к знаку».'] },
      { img: 'ring-ship', text: ['A tap on your own ship: the guns and the shot, the watch, the manoeuvres (a dash, heave to, over the side), fishing, the fleet, the captain’s orders and talents.', 'Тап по своему кораблю: пушки и снаряды, вахта, манёвры (рывок, лечь в дрейф, за борт), рыбалка, флот, приказы и таланты капитана.'] },
      { img: 'sea', text: ['A button with a ring of its own opens it in its place; the brass button in the middle steps back. A tap anywhere else, or Esc, closes the ring.', 'Кнопка со своим кругом открывает его на месте прежнего, латунная кнопка в центре — шаг назад. Тап мимо или Esc закрывает круг.'] },
    ],
    related: ['g3d-helm', 'g3d-hud'],
  },
  {
    id: 'g3d-helm', title: ['Wheel, sails and guns', 'Штурвал, паруса и пушки'],
    summary: ['Bottom left the wheel and the sail lever, bottom right the guns: steer by hand when the course by a tap is not enough.', 'Слева внизу штурвал и рычаг парусов, справа внизу пушки: правьте вручную, когда курса по тапу мало.'],
    tags: ['wheel', 'sails', 'guns', 'keys', 'штурвал', 'паруса', 'пушки', 'клавиши', 'руль'],
    slides: [
      { img: 'sea', text: ['The wheel turns the rudder: drag it round, or hold A and D. The lever beside it sets the sails in five steps: drag it, or W and S.', 'Штурвал поворачивает руль: потяните его по кругу или держите A и D. Рычаг рядом ставит паруса в пять ступеней: тяните его или жмите W и S.'] },
      { img: 'sea', text: ['The guns fire with the round button bottom right or Space; the arcs round it show how ready the port and the starboard batteries are.', 'Пушки стреляют круглой кнопкой справа внизу или Пробелом; дуги вокруг неё показывают готовность левого и правого борта.'] },
      { img: 'ring-ship', text: ['The shot (round, chain, grape and the rest), a broadside or rolling fire, the chasers — in the ring of your own ship, under «Guns».', 'Снаряды (ядра, книппели, картечь и другие), залп бортом или беглый огонь, погонные — в круге своего корабля, кнопка «Пушки».'] },
    ],
    related: ['g3d-ring', 'g3d-board'],
  },
  {
    id: 'g3d-hud', title: ['The screen at sea', 'Экран в море'],
    summary: ['Icons and numbers instead of words: the captain’s plate, the dial with the windows’ buttons, the quest’s ribbon.', 'Иконки и числа вместо слов: табличка капитана, круглая карта с кнопками окон, лента задания.'],
    tags: ['hud', 'screen', 'windows', 'экран', 'окна', 'интерфейс', 'горячие клавиши'],
    slides: [
      { img: 'sea', text: ['Top left — the captain’s plate: the face in the brass bezel, the level ring, silver and doubloons, the crew and the hull.', 'Слева вверху — табличка капитана: лицо в латунной оправе, кольцо уровня, серебро и дублоны, команда и корпус.'] },
      { img: 'sea', text: ['Top right — the dial: the sea about you, the fog, the ships and your goals; beside it the round buttons of the windows. The middle of the top band is the quest’s ribbon.', 'Справа вверху — круглая карта: море вокруг, туман, корабли и ваши цели; рядом — круглые кнопки окон. В середине верхней полосы — лента задания.'] },
      { img: 'chart', text: ['The windows have keys: M the chart, K the captain, J the quests, Enter the chat, I the island, G the gear, H the ship, O the looks, P the mail, B the shop, N the season card, U the society. Esc closes a window.', 'У окон есть клавиши: M — карта, K — капитан, J — задания, Enter — чат, I — остров, G — снаряжение, H — корабль, O — облик, P — почта, B — магазин, N — сезонная карта, U — общество. Esc закрывает окно.'] },
    ],
    related: ['g3d-chart', 'g3d-windows'],
  },
  {
    id: 'g3d-port', title: ['The port and the harbour', 'Порт и гавань'],
    summary: ['In port one window does everything: the market, the yard, the tavern, the quests and the services. Close it to look round the harbour.', 'В порту всё делается в одном окне: рынок, верфь, таверна, задания и службы. Закройте его, чтобы осмотреть гавань.'],
    tags: ['port', 'market', 'yard', 'tavern', 'harbour', 'порт', 'рынок', 'верфь', 'таверна', 'гавань'],
    slides: [
      { img: 'port', text: ['The buttons on the left switch the port’s parts: «Market» — goods with today’s prices and the arrows of their trend, the stores, the exchange and the auction.', 'Кнопки слева переключают части порта: «Рынок» — товары с сегодняшней ценой и стрелкой её хода, припасы, биржа и аукцион.'] },
      { img: 'port-yard', text: ['«Yard» — repairs, guns and shot, the ships for sale and the tree of hulls; «Tavern» — hands, officers and rumours.', '«Верфь» — ремонт, пушки и снаряды, корабли на продажу и дерево корпусов; «Таверна» — команда, офицеры и слухи.'] },
      { img: 'port-board', text: ['«Quests» — the harbour master’s tasks and the contracts. The head shows your silver, the hull, the crew and the hold, and «To sea».', '«Задания» — поручения начальника порта и контракты. В шапке — ваше серебро, корпус, команда и трюм, и кнопка «В море».'] },
      { img: 'port-services', text: ['«Services»: the treasury (the bank and the insurance), the warehouse, the law and the flag, the caravans, the harbour and the charts.', '«Службы»: казна (банк и страховка), склад, закон и флаг, караваны, гавань и карты.'] },
      { img: 'harbour', text: ['The cross closes the window: the ship stays at the quay and the harbour is yours to turn and pinch. Bottom right «Port» brings the window back, «To sea» casts off.', 'Крестик закрывает окно: корабль остаётся у причала, гавань можно вращать и приближать. Справа внизу «Порт» возвращает окно, «В море» — отчаливает.'] },
    ],
    related: ['g3d-start', 'g3d-ring'],
  },
  {
    id: 'g3d-chart', title: ['The chart', 'Карта'],
    summary: ['The dial in the corner and the big chart (M): the islands, the ports, the fog of what you have not sailed and the marks of your quests.', 'Круглая карта в углу и большая карта (M): острова, порты, туман неизведанного и метки ваших заданий.'],
    tags: ['chart', 'map', 'fog', 'карта', 'туман', 'курс'],
    slides: [
      { img: 'chart', text: ['The big chart shows the whole sea, the regions by name and the ships near you. The fog lifts square by square where you have sailed.', 'Большая карта показывает всё море, области по именам и корабли рядом. Туман уходит квадрат за квадратом там, где вы прошли.'] },
      { img: 'chart', text: ['A tap on the chart puts a point and opens the ring: «Sail here», or «Sail to port» near a port. The window closes and the ship goes.', 'Тап по карте ставит точку и открывает круг: «Плыть сюда», а у порта — «Плыть в порт». Окно закроется, и корабль пойдёт.'] },
    ],
    related: ['g3d-ring', 'g3d-hud'],
  },
  {
    id: 'g3d-board', title: ['Boarding in 3D', 'Абордаж в 3D'],
    summary: ['Two grappled hulls, planks between them and hexes on the decks: a turn-based battle of your stacks against theirs.', 'Два сцепленных корпуса, сходни между ними и гексы на палубах: пошаговый бой ваших отрядов против чужих.'],
    tags: ['boarding', 'battle', 'hex', 'абордаж', 'бой', 'гексы', 'отряды'],
    slides: [
      { img: 'board', text: ['«Board her» from another ship’s ring grapples the hulls. Your deck is always on the left; the stacks stand as rigged 3D figures on the hexes.', '«На абордаж» из круга чужого корабля сцепляет корпуса. Ваша палуба всегда слева, отряды стоят на гексах 3D-фигурами.'] },
      { img: 'board', text: ['The band on top is the order of turns: whose stack moves now and who is next. On your stack’s turn tap a hex to walk there or an enemy to strike; the round buttons at the edge are the battle’s actions.', 'Полоса сверху — очередь ходов: чей отряд ходит сейчас и кто следующий. В ход вашего отряда коснитесь гекса, чтобы пойти, или врага, чтобы ударить; круглые кнопки у края — действия боя.'] },
      { img: 'board2', text: ['The book’s button opens the ring of the captain’s orders: a volley, a rally, healing and the rest of her school, each for its will. A tap on a stack opens its card; the battle ends with the reckoning and the prize.', 'Кнопка книги открывает круг приказов капитана: залп, сплочение, лечение и другие приказы его школы — каждый за свою волю. Тап по отряду открывает его карточку; в конце боя — итог и добыча.'] },
    ],
    related: ['g3d-helm', 'army-stacks'],
  },
  {
    id: 'g3d-isle', title: ['Your island in 3D', 'Свой остров в 3D'],
    summary: ['Your island stands in the 3D sea and grows as you build: the town of the Heroes and the plots of the base on its dry ground.', 'Ваш остров стоит в 3D-море и растёт вместе со стройкой: город «Героев» и участки базы на его суше.'],
    tags: ['island', 'build', 'town', 'остров', 'стройка', 'город', 'жилища'],
    slides: [
      { img: 'isle', text: ['The island’s window (I): its level, the stores and their yield, the builders and every plot — what stands there, the work under way and its clock, the next level.', 'Окно острова (I): уровень, склады и доход, строители и каждый участок — что стоит, что строится и сколько ждать, какой следующий уровень.'] },
      { img: 'recruit', text: ['The town: the hall, the keep, the market, the guild and the seven dwellings. «Hire» opens the dwellings: each tier’s men this week and their price.', 'Город: ратуша, крепость, рынок, гильдия и семь жилищ. «Найм» открывает жилища: бойцы каждого уровня на этой неделе и их цена.'] },
      { img: 'isle-3d', text: ['Near the island a tap on a spot opens its ring: the building’s card, its next level, the hiring at a dwelling. A plot free to build on is a frame of beams on cleared ground.', 'У острова тап по месту открывает его круг: карточка постройки, её следующий уровень, найм в жилище. Свободный участок — рама из брусьев на расчищенной земле.'] },
    ],
    related: ['island-claim', 'army-hire'],
  },
  {
    id: 'g3d-windows', title: ['The captain’s windows', 'Окна капитана'],
    summary: ['The captain and the army, the gear as a paper doll, the ship’s hold and fittings, the book of the campaign and the Pilot’s Book, the shop.', 'Капитан и армия, снаряжение «куклой», трюм и оснащение корабля, книга кампании и лоции, магазин.'],
    tags: ['captain', 'gear', 'ship', 'book', 'shop', 'капитан', 'снаряжение', 'корабль', 'книга', 'магазин', 'лоция'],
    slides: [
      { img: 'captain', text: ['«Captain» (K): the level and experience, the skills (two offered at a level-up, take one), the talents tree by tree, the army’s stacks and the ship.', '«Капитан» (K): уровень и опыт, навыки (на новом уровне предлагают два — берите один), таланты по ветвям, отряды армии и корабль.'] },
      { img: 'gear', text: ['«Gear» (G): your face between ten square slots, the ship’s own slots and the locker. A tap on a piece shows how it weighs against what is worn; «Wear the best» fills every slot.', '«Снаряжение» (G): ваше лицо между десятью квадратными слотами, слоты корабля и сундук. Тап по вещи сравнит её с надетой; «Надеть лучшее» заполнит все слоты.'] },
      { img: 'book', text: ['The book: the campaign, the day’s orders and gift, the saga, the legends, the glory — and the Pilot’s Book, this encyclopedia’s articles. Reading a whole section pays its silver once.', 'Книга: кампания, поручения и подарок дня, сага, легенды, слава — и «Лоция», статьи этой энциклопедии. За прочитанный целиком раздел лоцман платит серебром один раз.'] },
      { img: 'shop', text: ['«Shop» (B): doubloons, offers, the sea, boarding and island shelves, looks, captains and the season card. The same goods are on this site’s shop — by your captain’s name.', '«Магазин» (B): дублоны, акции, полки моря, абордажа и острова, облик, капитаны и сезонная карта. Те же товары — в магазине этого сайта, по имени капитана.'] },
    ],
    related: ['g3d-hud', 'progress-skills'],
  },
];
