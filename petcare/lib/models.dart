import 'dart:convert';
import 'dart:typed_data';

import 'dates.dart';

enum Species {
  dog('🐶', 'Շուն'),
  cat('🐱', 'Կատու'),
  bird('🦜', 'Թռչուն'),
  rabbit('🐰', 'Ճագար'),
  hamster('🐹', 'Համստեր'),
  fish('🐠', 'Ձուկ'),
  turtle('🐢', 'Կրիա'),
  other('🐾', 'Այլ');

  const Species(this.emoji, this.label);
  final String emoji, label;
}

enum Sex {
  unknown('Նշված չէ'),
  male('Արու'),
  female('Էգ');

  const Sex(this.label);
  final String label;
}

enum Repeat {
  once('Մեկ անգամ'),
  daily('Ամեն օր'),
  weekly('Ամեն շաբաթ'),
  monthly('Ամեն ամիս');

  const Repeat(this.label);
  final String label;
}

enum VetType {
  vaccine('Պատվաստում'),
  visit('Այց անասնաբույժի');

  const VetType(this.label);
  final String label;
}

enum Kind { feed, care, vet }

typedef Json = Map<String, dynamic>;

/// Anything that belongs to the saved lists and is found by its id.
abstract class Item {
  String get id;
  Json toJson();
}

/// Կենդանու պրոֆիլ
class Pet implements Item {
  Pet({
    required this.id,
    required this.name,
    this.species = Species.dog,
    this.sex = Sex.unknown,
    this.breed = '',
    this.birth,
    this.weight = '',
    this.note = '',
    this.photo,
  });

  @override
  final String id;
  final String name, breed, weight, note;
  final Species species;
  final Sex sex;
  final DateTime? birth;
  final Uint8List? photo;

  factory Pet.fromJson(Json j) => Pet(
    id: j['id'],
    name: j['name'],
    species: Species.values.byName(j['species']),
    sex: Sex.values.byName(j['sex']),
    breed: j['breed'],
    birth: j['birth'] == null ? null : parseDay(j['birth']),
    weight: j['weight'],
    note: j['note'],
    photo: j['photo'] == null ? null : base64Decode(j['photo']),
  );

  @override
  Json toJson() => {
    'id': id,
    'name': name,
    'species': species.name,
    'sex': sex.name,
    'breed': breed,
    'birth': birth == null ? null : dayKey(birth!),
    'weight': weight,
    'note': note,
    'photo': photo == null ? null : base64Encode(photo!),
  };
}

/// Սննդակարգ. ինչ, որքան և որ ժամերին
class Feeding implements Item {
  Feeding({
    required this.id,
    required this.petId,
    required this.food,
    this.amount = '',
    required this.times,
  });

  @override
  final String id;
  final String petId, food, amount;
  final List<String> times; // "HH:MM"

  factory Feeding.fromJson(Json j) => Feeding(
    id: j['id'],
    petId: j['petId'],
    food: j['food'],
    amount: j['amount'],
    times: List<String>.from(j['times']),
  );

  @override
  Json toJson() => {
    'id': id,
    'petId': petId,
    'food': food,
    'amount': amount,
    'times': times,
  };
}

/// Խնամքի գործողություն իր ժամանակացույցով
class Care implements Item {
  Care({
    required this.id,
    required this.petId,
    required this.title,
    required this.date,
    this.repeat = Repeat.daily,
    this.time = '',
    this.note = '',
  });

  @override
  final String id;
  final String petId, title, time, note;
  final DateTime date; // first day
  final Repeat repeat;

  factory Care.fromJson(Json j) => Care(
    id: j['id'],
    petId: j['petId'],
    title: j['title'],
    date: parseDay(j['date']),
    repeat: Repeat.values.byName(j['repeat']),
    time: j['time'],
    note: j['note'],
  );

  @override
  Json toJson() => {
    'id': id,
    'petId': petId,
    'title': title,
    'date': dayKey(date),
    'repeat': repeat.name,
    'time': time,
    'note': note,
  };
}

/// Պատվաստում կամ այց անասնաբույժի
class VetEvent implements Item {
  VetEvent({
    required this.id,
    required this.petId,
    required this.title,
    required this.date,
    this.type = VetType.vaccine,
    this.time = '',
    this.clinic = '',
    this.note = '',
    this.remindDays = 1,
    this.againMonths = 0,
  });

  @override
  final String id;
  final String petId, title, time, clinic, note;
  final VetType type;
  final DateTime date;
  final int remindDays; // how many days before to remind
  final int againMonths; // 0 = do not plan the next one

  factory VetEvent.fromJson(Json j) => VetEvent(
    id: j['id'],
    petId: j['petId'],
    title: j['title'],
    date: parseDay(j['date']),
    type: VetType.values.byName(j['type']),
    time: j['time'],
    clinic: j['clinic'],
    note: j['note'],
    remindDays: j['remindDays'],
    againMonths: j['againMonths'],
  );

  @override
  Json toJson() => {
    'id': id,
    'petId': petId,
    'title': title,
    'date': dayKey(date),
    'type': type.name,
    'time': time,
    'clinic': clinic,
    'note': note,
    'remindDays': remindDays,
    'againMonths': againMonths,
  };
}

/// Պատմության գրառում. ինչ է արվել և երբ
class LogEntry implements Item {
  LogEntry({
    required this.id,
    required this.petId,
    required this.kind,
    required this.refId,
    required this.date,
    required this.time,
    required this.doneAt,
    required this.title,
    required this.details,
    this.nextId,
  });

  @override
  final String id;
  final String petId, title, details;
  final Kind kind;

  /// The feeding, care or vet record this belongs to, and which occurrence.
  final String refId, time;
  final DateTime date;
  final DateTime doneAt;

  /// The follow-up vaccination that was planned automatically, if any.
  final String? nextId;

  factory LogEntry.fromJson(Json j) => LogEntry(
    id: j['id'],
    petId: j['petId'],
    kind: Kind.values.byName(j['kind']),
    refId: j['refId'],
    date: parseDay(j['date']),
    time: j['time'],
    doneAt: DateTime.parse(j['doneAt']),
    title: j['title'],
    details: j['details'],
    nextId: j['nextId'],
  );

  @override
  Json toJson() => {
    'id': id,
    'petId': petId,
    'kind': kind.name,
    'refId': refId,
    'date': dayKey(date),
    'time': time,
    'doneAt': doneAt.toIso8601String(),
    'title': title,
    'details': details,
    'nextId': nextId,
  };
}
