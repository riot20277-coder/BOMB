import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:petcare/dates.dart';
import 'package:petcare/main.dart';
import 'package:petcare/models.dart';
import 'package:petcare/notifications.dart';
import 'package:petcare/store.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() => SharedPreferences.setMockInitialValues({}));

  Care care(Repeat r, DateTime d) =>
      Care(id: 'c', petId: 'p', title: 'x', date: d, repeat: r);

  test('months keep to the last day', () {
    expect(addMonths(DateTime(2027, 1, 31), 1), DateTime(2027, 2, 28));
    expect(addMonths(DateTime(2026, 12, 15), 12), DateTime(2027, 12, 15));
  });

  test('last occurrence of repeating care', () {
    final day = DateTime(2026, 12, 23);
    expect(
      lastOccurrence(care(Repeat.weekly, DateTime(2026, 12, 1)), day),
      DateTime(2026, 12, 22),
    );
    expect(
      lastOccurrence(care(Repeat.monthly, DateTime(2026, 1, 31)), day),
      DateTime(2026, 11, 30),
    );
    expect(lastOccurrence(care(Repeat.daily, addDays(day, 1)), day), isNull);
  });

  test('reminder times', () {
    final v = VetEvent(
      id: 'v',
      petId: 'p',
      title: 'x',
      date: DateTime(2026, 12, 25),
      time: '10:00',
      remindDays: 3,
    );
    expect(reminderTimes(v), [
      DateTime(2026, 12, 22, 9),
      DateTime(2026, 12, 25, 8),
    ]);
  });

  test('finishing a vaccination plans the next one; undo removes it', () async {
    final s = Store();
    await s.savePet(Pet(id: 'p', name: 'Ռեքս'));
    await s.saveVet(
      VetEvent(id: 'v', petId: 'p', title: 'x', date: today(), againMonths: 12),
      done: false,
    );
    await s.toggle(s.tasks(DateTime.now()).single);
    expect(s.openVets().single.date, addMonths(today(), 12));
    await s.toggle(s.tasks(DateTime.now()).single);
    expect(s.vets.single.id, 'v');
    expect(s.log, isEmpty);
  });

  test('data survives a restart, deleting a pet clears it', () async {
    await Store().loadDemo();
    final s = Store();
    await s.load();
    expect((s.pets.length, s.vets.length, s.log.length), (2, 3, 1));
    for (final p in [...s.pets]) {
      await s.deletePet(p.id);
    }
    expect([...s.feedings, ...s.cares, ...s.vets, ...s.log], isEmpty);
  });

  testWidgets('add a pet and a feeding, mark it done, see it in history', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 1400); // a narrow phone
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    Future<void> tap(Finder f) async {
      await tester.tap(f);
      await tester.pumpAndSettle();
    }

    final save = find.text('Պահպանել');
    await tester.pumpWidget(const PetCareApp());
    await tap(find.text('Ավելացնել կենդանի'));
    await tap(save);
    expect(find.text('Լրացրու այս դաշտը'), findsOneWidget);
    await tester.enterText(find.byType(TextFormField).first, 'Բիմ');
    await tap(save);

    await tap(find.text('Կենդանիներ'));
    await tap(find.text('Բիմ'));
    await tap(find.text('Ավելացնել').first);
    await tester.enterText(find.byType(TextFormField).first, 'Չոր կեր');
    await tap(save);
    expect(find.text('Չոր կեր'), findsOneWidget);
    await tap(find.byType(BackButton));

    await tap(find.text('Այսօր'));
    await tap(find.byType(Checkbox));
    expect(find.text('Կատարված է 1-ը 1-ից'), findsOneWidget);
    await tap(find.text('Պատմություն'));
    expect(find.text('Չոր կեր'), findsOneWidget);

    // The vet form with its date picker
    await tap(find.text('Հիշեցումներ'));
    await tap(find.byTooltip('Ավելացնել'));
    await tap(find.text('Կատաղության պատվաստում'));
    await tap(find.byIcon(Icons.event));
    await tap(find.text(DateTime.now().day.toString()).first);
    await tap(find.byType(TextButton).last);
    await tap(save);
    expect(find.text('Կատաղության պատվաստում'), findsOneWidget);
    await tester.pumpWidget(const SizedBox()); // stops the minute timer
  });
}
