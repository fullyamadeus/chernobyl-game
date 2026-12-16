// Job sheet tasks (DESIGN §11). Times are sim seconds since 23:10:00; windows are design
// choices tuned to give roughly 30–90 real seconds each. Readings are checked against the
// timeline at the moment the value is entered (±5 %).

const at = (h, m) => ((h + 24 - 23) % 24) * 3600 + m * 60 - 600;

export function taskDefs(times) {
  return [
    { id: 'program', kind: 'take', from: 0, to: times.regulator_fault,
      title: { ru: 'Взять программу испытаний со стола НСБ', en: 'Take the test program from the shift supervisor desk' } },
    { id: 'call1', kind: 'phone', from: at(23, 12), ring: at(23, 35), to: at(23, 50),
      title: { ru: 'Ответить на звонок, передать по интеркому', en: 'Answer the phone, relay on the intercom' },
      call: { ru: 'Диспетчер Киевэнерго: снижение мощности разрешаю. Выводите блок по графику.',
        en: 'Kievenergo dispatcher: power reduction approved. Take the unit down on schedule.' },
      relay: { ru: 'Внимание, БЩУ: диспетчер разрешил снижение мощности.',
        en: 'Attention, control room: the dispatcher has approved the power reduction.' } },
    { id: 'r1', kind: 'reading', field: 'P', from: at(23, 40), to: at(0, 15),
      title: { ru: 'Записать мощность реактора, МВт (стол СИУР)', en: 'Log reactor power, MW (reactor operator desk)' } },
    { id: 'call2', kind: 'phone', from: at(0, 5), ring: at(0, 15), to: at(0, 25),
      title: { ru: 'Ответить на звонок, передать по интеркому', en: 'Answer the phone, relay on the intercom' },
      call: { ru: 'Машзал: ТГ-8 и аппаратура к испытаниям готовы.',
        en: 'Turbine hall: turbine 8 and the test equipment are ready.' },
      relay: { ru: 'БЩУ, машзал докладывает: ТГ-8 к испытаниям готов.',
        en: 'Control room, the turbine hall reports: turbine 8 is ready for the test.' } },
    { id: 'r2', kind: 'reading', field: 'patm', from: at(0, 20), to: at(0, 45),
      title: { ru: 'Записать давление в барабанах, ата (стол СИБ)', en: 'Log steam drum pressure, atm (unit operator desk)' } },
    { id: 'r3', kind: 'reading', field: 'flow', from: at(0, 50), to: at(1, 10),
      title: { ru: 'Записать расход теплоносителя, кг/с (стол СИБ)', en: 'Log coolant flow, kg/s (unit operator desk)' } },
    { id: 'call3', kind: 'phone', from: at(1, 10), ring: at(1, 15), to: at(1, 20),
      title: { ru: 'Ответить на звонок, передать по интеркому', en: 'Answer the phone, relay on the intercom' },
      call: { ru: 'Электроцех: регистрирующая аппаратура выбега подключена.',
        en: 'Electrical shop: the rundown recording equipment is connected.' },
      relay: { ru: 'БЩУ, электроцех подключил аппаратуру выбега.',
        en: 'Control room, the electrical shop has connected the rundown equipment.' } },
    { id: 'r4', kind: 'reading', field: 'orm', from: at(1, 15), to: at(1, 22),
      title: { ru: 'Записать ОЗР, стержней (терминал СКАЛА)', en: 'Log ORM, rods (SKALA terminal)' } },
    { id: 'printout', kind: 'printout', from: times.orm_printout, to: times.az5,
      title: { ru: 'Оторвать распечатку СКАЛА, отнести на стол НСБ', en: 'Tear off the SKALA printout, take it to the supervisor desk' } },
    { id: 'oscillo', kind: 'oscillo', from: times.test_start, to: times.az5,
      title: { ru: 'Включить осциллограф на столе СИТ', en: 'Start the oscillograph on the turbine desk' } },
  ];
}
