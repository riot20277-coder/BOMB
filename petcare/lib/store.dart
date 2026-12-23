import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'dates.dart';
import 'models.dart';
import 'notifications.dart';

/// One line of the "Today" list.
class Task {
  Task({
    required this.kind,
    required this.refId,
    required this.petId,
    required this.date,
    required this.time,
    required this.title,
    required this.details,
    required this.done,
    required this.late,
  });
  final Kind kind;
  final String refId, petId, time, title, details;
  final DateTime date;
  final bool done, late;
}

/// The latest occurrence of [c] on or before [day], or null if none yet.
DateTime? lastOccurrence(Care c, DateTime day) {
  if (c.date.isAfter(day)) return null;
  switch (c.repeat) {
    case Repeat.once:
      return c.date;
    case Repeat.daily:
      return day;
    case Repeat.weekly:
      return addDays(c.date, daysBetween(c.date, day) ~/ 7 * 7);
    case Repeat.monthly:
      final n = (day.year - c.date.year) * 12 + day.month - c.date.month;
      final d = addMonths(c.date, n);
      return d.isAfter(day) ? addMonths(c.date, n - 1) : d;
  }
}

String newId() =>
    '${DateTime.now().microsecondsSinceEpoch.toRadixString(36)}${Random().nextInt(1 << 20).toRadixString(36)}';

/// All data of the app. Screens listen to it and rebuild on every change.
class Store extends ChangeNotifier {
  static const _key = 'petcare';

  List<Pet> pets = [];
  List<Feeding> feedings = [];
  List<Care> cares = [];
  List<VetEvent> vets = [];
  List<LogEntry> log = [];

  Future<void> load() async {
    final text = (await SharedPreferences.getInstance()).getString(_key);
    if (text == null) return;
    final j = jsonDecode(text) as Json;
    List<T> read<T>(String k, T Function(Json) f) => [
      for (final x in j[k] as List) f(x as Json),
    ];
    pets = read('pets', Pet.fromJson);
    feedings = read('feedings', Feeding.fromJson);
    cares = read('cares', Care.fromJson);
    vets = read('vets', VetEvent.fromJson);
    log = read('log', LogEntry.fromJson);
    notifyListeners();
  }

  Future<void> _changed() async {
    notifyListeners();
    final text = jsonEncode({
      'pets': pets,
      'feedings': feedings,
      'cares': cares,
      'vets': vets,
      'log': log,
    });
    await (await SharedPreferences.getInstance()).setString(_key, text);
    await syncReminders();
  }

  Future<void> syncReminders() =>
      Reminders.sync(openVets(), (id) => pet(id)?.name ?? '');

  Pet? pet(String id) => pets.where((p) => p.id == id).firstOrNull;

  void _put<T extends Item>(List<T> list, T item) {
    final i = list.indexWhere((x) => x.id == item.id);
    i < 0 ? list.add(item) : list[i] = item;
  }

  Future<void> savePet(Pet p) {
    _put(pets, p);
    return _changed();
  }

  Future<void> saveFeeding(Feeding f) {
    _put(feedings, f);
    return _changed();
  }

  Future<void> saveCare(Care c) {
    _put(cares, c);
    return _changed();
  }

  /// [done] tells whether the visit has already taken place.
  Future<void> saveVet(VetEvent v, {required bool done}) {
    _put(vets, v);
    final i = log.indexWhere((l) => l.refId == v.id);
    if (done && i < 0) {
      _complete(Kind.vet, v.id, v.date, v.time, doneAt: _visitTime(v));
    } else if (done) {
      final old = log[i];
      // The date was edited: move the history entry along with it
      final same = old.date == v.date && old.time == v.time;
      log[i] = _entry(
        Kind.vet,
        v.id,
        v.date,
        v.time,
        same ? old.doneAt : _visitTime(v),
        old.nextId,
      );
    } else if (i >= 0) {
      _undo(log[i]);
    }
    return _changed();
  }

  DateTime _visitTime(VetEvent v) => v.date.isBefore(today())
      ? at(v.date, v.time.isEmpty ? '12:00' : v.time)
      : DateTime.now();

  /// Deletes a schedule; what was already done stays in the history.
  Future<void> delete(String id) {
    feedings.removeWhere((x) => x.id == id);
    cares.removeWhere((x) => x.id == id);
    vets.removeWhere((x) => x.id == id);
    return _changed();
  }

  Future<void> deletePet(String id) {
    pets.removeWhere((x) => x.id == id);
    feedings.removeWhere((x) => x.petId == id);
    cares.removeWhere((x) => x.petId == id);
    vets.removeWhere((x) => x.petId == id);
    log.removeWhere((x) => x.petId == id);
    return _changed();
  }

  LogEntry? _find(String refId, DateTime date, String time) => log
      .where((l) => l.refId == refId && l.date == date && l.time == time)
      .firstOrNull;

  Future<void> toggle(Task t) {
    final l = _find(t.refId, t.date, t.time);
    l == null ? _complete(t.kind, t.refId, t.date, t.time) : _undo(l);
    return _changed();
  }

  LogEntry _entry(
    Kind kind,
    String refId,
    DateTime date,
    String time,
    DateTime doneAt,
    String? nextId,
  ) {
    final (petId, title, details) = switch (kind) {
      Kind.feed => () {
        final f = feedings.firstWhere((x) => x.id == refId);
        return (f.petId, f.food, f.amount);
      }(),
      Kind.care => () {
        final c = cares.firstWhere((x) => x.id == refId);
        return (c.petId, c.title, c.note);
      }(),
      Kind.vet => () {
        final v = vets.firstWhere((x) => x.id == refId);
        return (v.petId, v.title, v.clinic);
      }(),
    };
    return LogEntry(
      id: newId(),
      petId: petId,
      kind: kind,
      refId: refId,
      date: date,
      time: time,
      doneAt: doneAt,
      title: title,
      details: details,
      nextId: nextId,
    );
  }

  void _complete(
    Kind kind,
    String refId,
    DateTime date,
    String time, {
    DateTime? doneAt,
  }) {
    String? nextId;
    if (kind == Kind.vet) {
      final v = vets.firstWhere((x) => x.id == refId);
      if (v.againMonths > 0) {
        nextId = newId();
        vets.add(
          VetEvent(
            id: nextId,
            petId: v.petId,
            title: v.title,
            date: addMonths(date, v.againMonths),
            type: v.type,
            clinic: v.clinic,
            note: v.note,
            remindDays: v.remindDays,
            againMonths: v.againMonths,
          ),
        );
      }
    }
    log.add(_entry(kind, refId, date, time, doneAt ?? DateTime.now(), nextId));
  }

  void _undo(LogEntry l) {
    log.remove(l);
    if (l.nextId != null && !log.any((x) => x.refId == l.nextId)) {
      vets.removeWhere((v) => v.id == l.nextId);
    }
  }

  bool isVetDone(String id) => log.any((l) => l.refId == id);

  /// Visits and vaccinations still ahead (or missed), soonest first.
  List<VetEvent> openVets([String? petId]) =>
      vets
          .where((v) => !isVetDone(v.id) && (petId == null || v.petId == petId))
          .toList()
        ..sort((a, b) => _order(a.date, a.time, b.date, b.time));

  /// Open visits whose reminder period has started.
  List<VetEvent> activeReminders([String? petId]) =>
      openVets(petId)
          .where((v) => daysBetween(today(), v.date) <= v.remindDays)
          .toList();

  static int _order(DateTime d1, String t1, DateTime d2, String t2) {
    final c = d1.compareTo(d2);
    // Items without a time go to the end of their day
    return c != 0
        ? c
        : (t1.isEmpty ? '99' : t1).compareTo(t2.isEmpty ? '99' : t2);
  }

  /// Today's tasks plus unfinished ones carried over from earlier days.
  List<Task> tasks(DateTime now, [String? petId]) {
    final day = dayOf(now), clockNow = clockOf(now), out = <Task>[];
    void add(
      Kind kind,
      String refId,
      String pet,
      DateTime date,
      String time,
      String title,
      String details,
    ) {
      if (petId != null && pet != petId) return;
      final l = _find(refId, date, time);
      final old = date.isBefore(day);
      if (old && l != null && dayOf(l.doneAt) != day) return;
      out.add(
        Task(
          kind: kind,
          refId: refId,
          petId: pet,
          date: date,
          time: time,
          title: title,
          details: details,
          done: l != null,
          late:
              l == null &&
              (old || (time.isNotEmpty && time.compareTo(clockNow) < 0)),
        ),
      );
    }

    for (final f in feedings) {
      for (final t in f.times) {
        add(Kind.feed, f.id, f.petId, day, t, f.food, f.amount);
      }
    }
    for (final c in cares) {
      final d = lastOccurrence(c, day);
      if (d != null) add(Kind.care, c.id, c.petId, d, c.time, c.title, c.note);
    }
    for (final v in vets) {
      if (!v.date.isAfter(day)) {
        add(Kind.vet, v.id, v.petId, v.date, v.time, v.title, v.clinic);
      }
    }
    return out..sort((a, b) => _order(a.date, a.time, b.date, b.time));
  }

  /// Example data for a first look or a demonstration.
  Future<void> loadDemo() {
    final t = today(), rex = newId(), piso = newId(), old = newId();
    pets = [
      Pet(
        id: rex,
        name: 'Ռեքս',
        sex: Sex.male,
        breed: 'Լաբրադոր',
        birth: addMonths(t, -40),
        weight: '28',
        note: 'Ալերգիա հավի մսից',
      ),
      Pet(
        id: piso,
        name: 'Փիսո',
        species: Species.cat,
        sex: Sex.female,
        breed: 'Վանա կատու',
        birth: addMonths(t, -14),
        weight: '3.8',
      ),
    ];
    feedings = [
      Feeding(
        id: newId(),
        petId: rex,
        food: 'Չոր կեր',
        amount: '250 գ',
        times: ['08:00', '19:00'],
      ),
      Feeding(
        id: newId(),
        petId: piso,
        food: 'Պաշտետ',
        amount: '80 գ',
        times: ['09:00', '20:00'],
      ),
    ];
    cares = [
      Care(id: newId(), petId: rex, title: 'Զբոսանք', date: t, time: '18:30'),
      Care(
        id: newId(),
        petId: rex,
        title: 'Լոգանք',
        date: addDays(t, 5),
        repeat: Repeat.monthly,
      ),
      Care(
        id: newId(),
        petId: piso,
        title: 'Ավազի փոխում',
        date: t,
        repeat: Repeat.weekly,
        time: '12:00',
      ),
    ];
    vets = [
      VetEvent(
        id: newId(),
        petId: rex,
        title: 'Կատաղության պատվաստում',
        date: addDays(t, 2),
        time: '11:30',
        remindDays: 3,
        againMonths: 12,
      ),
      VetEvent(
        id: newId(),
        petId: piso,
        title: 'Տարեկան զննում',
        type: VetType.visit,
        date: addDays(t, 12),
        time: '15:00',
        againMonths: 12,
      ),
    ];
    log = [];
    return saveVet(
      VetEvent(
        id: old,
        petId: piso,
        title: 'Համալիր պատվաստում',
        date: addDays(t, -60),
        time: '14:00',
      ),
      done: true,
    );
  }
}

final store = Store();
