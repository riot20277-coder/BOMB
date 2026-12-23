// Dates are local DateTime values at midnight; times are "HH:MM" strings.

String _two(int n) => n.toString().padLeft(2, '0');

DateTime dayOf(DateTime d) => DateTime(d.year, d.month, d.day);
DateTime today() => dayOf(DateTime.now());
String dayKey(DateTime d) => '${d.year}-${_two(d.month)}-${_two(d.day)}';
DateTime parseDay(String s) => dayOf(DateTime.parse(s));
String clock(int hour, int minute) => '${_two(hour)}:${_two(minute)}';
String clockOf(DateTime d) => clock(d.hour, d.minute);

DateTime at(DateTime day, String time) {
  final p = time.split(':').map(int.parse).toList();
  return DateTime(day.year, day.month, day.day, p[0], p[1]);
}

DateTime addDays(DateTime d, int n) => DateTime(d.year, d.month, d.day + n);

/// 31 January + 1 month is the last day of February, not 3 March.
DateTime addMonths(DateTime d, int n) {
  final lastDay = DateTime(d.year, d.month + n + 1, 0).day;
  return DateTime(d.year, d.month + n, d.day < lastDay ? d.day : lastDay);
}

/// Counted in UTC, so days with a clock change still count as one day.
int daysBetween(DateTime a, DateTime b) => DateTime.utc(
  b.year,
  b.month,
  b.day,
).difference(DateTime.utc(a.year, a.month, a.day)).inDays;

const _months = [
  'հունվարի', 'փետրվարի', 'մարտի', 'ապրիլի', 'մայիսի', 'հունիսի', //
  'հուլիսի', 'օգոստոսի', 'սեպտեմբերի', 'հոկտեմբերի', 'նոյեմբերի', 'դեկտեմբերի',
];
const weekdays = [
  'Երկուշաբթի', 'Երեքշաբթի', 'Չորեքշաբթի', 'Հինգշաբթի', //
  'Ուրբաթ', 'Շաբաթ', 'Կիրակի',
];

String formatDay(DateTime d) {
  final year = d.year == DateTime.now().year ? '' : ' ${d.year}';
  return '${d.day} ${_months[d.month - 1]}$year';
}

String relativeDay(DateTime d) => switch (daysBetween(today(), d)) {
  0 => 'Այսօր',
  1 => 'Վաղը',
  -1 => 'Երեկ',
  final n when n < 0 => '${-n} օր առաջ',
  final n => '$n օրից',
};

String ageText(DateTime? birth, DateTime now) {
  if (birth == null) return '';
  final m =
      (now.year - birth.year) * 12 +
      now.month -
      birth.month -
      (now.day < birth.day ? 1 : 0);
  if (m < 1) return 'Մինչև 1 ամսական';
  if (m < 12) return '$m ամսական';
  if (m % 12 != 0 && m < 36) return '${m ~/ 12} տարեկան ${m % 12} ամսական';
  return '${m ~/ 12} տարեկան';
}
