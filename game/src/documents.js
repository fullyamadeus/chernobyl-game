// Readable documents (DESIGN §14), keyed by props.js spot id, plus the task documents.
// Cosmetic only: no plant readings, so no numbers the sim would have to supply.
// Markup in body: ~~text~~ is crossed out, a line starting with "* " is handwritten.
// classified: true means it doesn't open; the player only hears "classified".

const ORG = {
  ru: 'МИНЭНЕРГО СССР · ЧЕРНОБЫЛЬСКАЯ АЭС им. В.И. ЛЕНИНА',
  en: 'USSR MINISTRY OF ENERGY · V.I. LENIN CHERNOBYL NPP',
};

export const DOCS = {
  'clip-sup': {
    label: { ru: 'Распоряжение по смене', en: 'Shift order' },
    ru: {
      org: ORG.ru, title: 'РАСПОРЯЖЕНИЕ ПО СМЕНЕ', meta: '№ 14 · 25.04.1986',
      body: `1. Всему оперативному персоналу ознакомиться с программой испытаний ТГ-8 под роспись.
2. Посторонним лицам находиться на БЩУ-4 запрещается. Представители ~~Донтехэнерго~~ сторонних организаций — только по списку.
3. Записи в оперативных журналах вести разборчиво, без помарок.
* помарки — см. п. 3`,
      sign: 'Зам. гл. инженера по эксплуатации', stamp: 'ОЗНАКОМЛЕН',
    },
    en: {
      org: ORG.en, title: 'SHIFT ORDER', meta: 'No. 14 · 25.04.1986',
      body: `1. All operating staff are to read the turbine generator 8 test program and sign for it.
2. Unauthorised persons are not allowed in unit 4 control room. Representatives of ~~Dontekhenergo~~ outside organisations: by list only.
3. Entries in the operating logs must be legible and free of corrections.
* corrections: see item 3`,
      sign: 'Deputy chief engineer (operations)', stamp: 'READ AND NOTED',
    },
  },
  'clip-sit': {
    label: { ru: 'Отчёт об испытаниях выбега (1985)', en: 'Rundown test report (1985)' },
    ru: {
      org: ORG.ru, title: 'ОТЧЁТ ОБ ИСПЫТАНИЯХ ВЫБЕГА ТГ', meta: 'Блок 3 · 1985 г.',
      body: `Испытания режима выбега турбогенератора с нагрузкой собственных нужд проведены.
Результат: напряжение генератора на выбеге снижалось быстрее ~~расчётного~~ ожидаемого. Цель испытаний не достигнута.
Причина: недостатки регулятора возбуждения.
Решение: доработать регулятор, повторить испытания при ближайшем останове.
* повторяем на 4-м блоке`,
      sign: 'Начальник электроцеха', stamp: 'КОПИЯ',
    },
    en: {
      org: ORG.en, title: 'TURBINE GENERATOR RUNDOWN TEST REPORT', meta: 'Unit 3 · 1985',
      body: `The turbine generator rundown test with the station's own load has been carried out.
Result: generator voltage fell faster than ~~calculated~~ expected during rundown. Test objective not met.
Cause: shortcomings of the excitation regulator.
Decision: modify the regulator and repeat the test at the next shutdown.
* repeating it on unit 4`,
      sign: 'Head of the electrical shop', stamp: 'COPY',
    },
  },
  'log-siur': {
    label: { ru: 'Оперативный журнал СИУР', en: 'Reactor operator log' },
    ru: {
      org: ORG.ru, title: 'ОПЕРАТИВНЫЙ ЖУРНАЛ СИУР', meta: 'Блок 4 · апрель 1986',
      body: `24.04 ночь. Режим стабильный. Замечаний нет.
25.04 утро. Начато снижение мощности по программе останова.
25.04 день. Снижение задержано по требованию диспетчера Киевэнерго.
~~Сдал~~ Смену сдал. Замечаний ~~нет~~ нет.
* проверить лампу на панели 7`,
      sign: 'СИУР', stamp: '',
    },
    en: {
      org: ORG.en, title: 'REACTOR OPERATOR LOG', meta: 'Unit 4 · April 1986',
      body: `24.04 night. Steady state. No remarks.
25.04 morning. Power reduction started under the shutdown program.
25.04 day. Reduction held at the request of the Kievenergo dispatcher.
~~Handed~~ Shift handed over. Remarks: ~~none~~ none.
* check the lamp on panel 7`,
      sign: 'Reactor operator', stamp: '',
    },
  },
  'log-sib': {
    label: { ru: 'Журнал СИБ', en: 'Unit operator log' },
    ru: {
      org: ORG.ru, title: 'ЖУРНАЛ СТАРШЕГО ИНЖЕНЕРА УПРАВЛЕНИЯ БЛОКОМ', meta: 'Блок 4',
      body: `Переключения ГЦН — по распоряжению НСБ.
Уровень в барабан-сепараторах — в пределах нормы.
Питательные насосы — ~~ПЭН-3~~ ПЭН-4 в резерве.
* вибрация на ГЦН-23 — сообщить в ЦЦР`,
      sign: 'СИБ', stamp: '',
    },
    en: {
      org: ORG.en, title: 'UNIT OPERATOR LOG', meta: 'Unit 4',
      body: `Main circulation pump switching: on the unit shift supervisor's order.
Steam drum level: within limits.
Feed pumps: ~~FP-3~~ FP-4 on standby.
* vibration on pump 23: report to the maintenance shop`,
      sign: 'Unit operator', stamp: '',
    },
  },
  'book-sit': {
    label: { ru: 'Журнал дефектов', en: 'Defect log' },
    ru: {
      org: ORG.ru, title: 'ЖУРНАЛ ДЕФЕКТОВ ОБОРУДОВАНИЯ', meta: 'БЩУ-4',
      body: `— Не горит табло на панели 12. ~~Устранено~~ Не устранено, нет ламп на складе.
— Течь сальника арматуры на линии питательной воды. Заявка подана.
— Самописец мощности: заедает лентопротяжка.
— Кресло СИТ: отломан подлокотник.
* кресло — не дефект оборудования (НСБ)`,
      sign: 'Дежурный электрослесарь', stamp: '',
    },
    en: {
      org: ORG.en, title: 'EQUIPMENT DEFECT LOG', meta: 'Unit 4 control room',
      body: `— Tile on panel 12 not lit. ~~Fixed~~ Not fixed, no lamps in the store.
— Valve gland leak on the feedwater line. Request filed.
— Power chart recorder: paper feed sticks.
— Turbine operator's chair: armrest broken off.
* the chair is not equipment (shift supervisor)`,
      sign: 'Duty electrician', stamp: '',
    },
  },
  'book-sup': {
    label: { ru: 'Приказ о трудовой дисциплине', en: 'Order on labour discipline' },
    ru: {
      org: ORG.ru, title: 'ПРИКАЗ', meta: '№ 112 · 03.03.1986 · О трудовой дисциплине',
      body: `Отмечены случаи приготовления пищи и использования электрочайников на рабочих местах.
ПРИКАЗЫВАЮ:
1. Использование электронагревательных приборов на БЩУ ~~запретить~~ категорически запретить.
2. Чай — только в комнате приёма пищи.
* чайник перенесён в шкаф СКАЛА`,
      sign: 'Директор ЧАЭС', stamp: 'КОПИЯ ВЕРНА',
    },
    en: {
      org: ORG.en, title: 'ORDER', meta: 'No. 112 · 03.03.1986 · On labour discipline',
      body: `Cases of cooking and the use of electric kettles at workplaces have been noted.
I ORDER:
1. Electric heating appliances in control rooms are ~~prohibited~~ strictly prohibited.
2. Tea only in the canteen room.
* kettle moved to the SKALA cabinet`,
      sign: 'Plant director', stamp: 'TRUE COPY',
    },
  },
  'book-sup-green': {
    classified: true,
    label: { ru: 'Папка «Секретно»', en: 'Folder marked "Secret"' },
  },
  'clip-skala': {
    classified: true,
    label: { ru: 'Инструкция СКАЛА (ДСП)', en: 'SKALA manual (restricted)' },
  },
};

// Task documents. The printout value comes from the timeline (see tasks.js).
export const TEST_PROGRAM = {
  label: { ru: 'Программа испытаний', en: 'Test program' },
  ru: {
    org: ORG.ru, title: 'ПРОГРАММА ИСПЫТАНИЙ ТУРБОГЕНЕРАТОРА № 8',
    meta: 'в режиме совместного выбега с нагрузкой собственных нужд',
    body: `1. Цель: проверить, обеспечит ли выбег ТГ-8 питание собственных нужд блока до запуска дизель-генераторов.
2. Мощность реактора перед испытанием: 700–1000 МВт (тепл.).
3. Закрыть стопорные клапаны ТГ-8. Включить осциллограф. Регистрировать параметры выбега.
4. По окончании испытаний — ~~продолжить работу~~ заглушить реактор кнопкой АЗ-5.
* САОР отключена (по программе)`,
    sign: 'Утверждаю: главный инженер ЧАЭС', stamp: 'УТВЕРЖДАЮ',
  },
  en: {
    org: ORG.en, title: 'TEST PROGRAM FOR TURBINE GENERATOR No. 8',
    meta: 'rundown together with the unit\'s own load',
    body: `1. Purpose: check whether turbine 8 coasting down can power the unit's own needs until the diesel generators start.
2. Reactor power before the test: 700–1000 MW (thermal).
3. Close turbine 8 stop valves. Start the oscillograph. Record the rundown parameters.
4. After the test, ~~continue operation~~ shut the reactor down with the AZ-5 button.
* emergency core cooling disconnected (per the program)`,
    sign: 'Approved: chief engineer of the plant', stamp: 'APPROVED',
  },
};

// Last page of the test program (hidden sequence, step S1). Historical: the program was not
// approved by the reactor's chief designer or the state regulator.
TEST_PROGRAM.next = {
  label: TEST_PROGRAM.label,
  ru: {
    org: ORG.ru, title: 'СОГЛАСОВАНИЯ', meta: 'к программе испытаний ТГ-8 · стр. 2',
    body: `Главный инженер ЧАЭС:
* /подпись/
Главный конструктор реактора (НИКИЭТ):
________________________
Госатомэнергонадзор СССР:
________________________`,
    sign: '', stamp: '',
  },
  en: {
    org: ORG.en, title: 'APPROVALS', meta: 'for the turbine 8 test program · page 2',
    body: `Chief engineer of the plant:
* /signed/
Chief designer of the reactor (NIKIET):
________________________
USSR State Nuclear Power Inspectorate:
________________________`,
    sign: '', stamp: '',
  },
};

export function printoutDoc(orm, clock) {
  const body = (l) => `${l === 'ru' ? 'ПРОГРАММА ПРИЗМА · РАСЧЁТ ЗАПАСА РЕАКТИВНОСТИ' : 'PRIZMA PROGRAM · REACTIVITY MARGIN'}

  ОЗР = ${orm.toFixed(1)} ${l === 'ru' ? 'СТ. РР' : 'ROD EQ.'}

${l === 'ru' ? '* меньше 15 — реактор глушить немедленно (регламент)' : '* below 15: shut the reactor down at once (regulations)'}`;
  return {
    label: { ru: 'Распечатка СКАЛА', en: 'SKALA printout' },
    printout: true,
    ru: { org: 'СКАЛА · БЛОК 4', title: 'РАСПЕЧАТКА', meta: clock, body: body('ru'), sign: '', stamp: '' },
    en: { org: 'SKALA · UNIT 4', title: 'PRINTOUT', meta: clock, body: body('en'), sign: '', stamp: '' },
  };
}
