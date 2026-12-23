import 'dart:async';

import 'package:flutter/material.dart';

import '../dates.dart';
import '../models.dart';
import '../store.dart';
import '../widgets.dart';
import 'forms.dart';
import 'pet_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  int _tab = 0;
  String? _petId; // pet filter shared by the tabs
  Kind? _kind; // history filter
  late final Timer _timer;

  @override
  void initState() {
    super.initState();
    // Keeps "late" marks and the date right while the app stays open
    _timer = Timer.periodic(const Duration(minutes: 1), (_) => setState(() {}));
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) setState(() {});
  }

  @override
  void dispose() {
    _timer.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) {
      if (store.pets.isEmpty) return const _Welcome();
      if (_petId != null && store.pet(_petId!) == null) _petId = null;
      final active = store.activeReminders().length;
      return Scaffold(
        body: SafeArea(
          child: ListView(
            key: PageStorageKey(_tab),
            padding: const EdgeInsets.all(16),
            children: switch (_tab) {
              0 => _today(),
              1 => _pets(),
              2 => _reminders(),
              _ => _history(),
            },
          ),
        ),
        bottomNavigationBar: NavigationBar(
          selectedIndex: _tab,
          onDestinationSelected: (i) => setState(() => _tab = i),
          destinations: [
            const NavigationDestination(
              icon: Icon(Icons.today_outlined),
              label: 'Այսօր',
            ),
            const NavigationDestination(
              icon: Icon(Icons.pets),
              label: 'Կենդանիներ',
            ),
            NavigationDestination(
              icon: Badge(
                isLabelVisible: active > 0,
                label: Text('$active'),
                child: const Icon(Icons.notifications_outlined),
              ),
              label: 'Հիշեցումներ',
            ),
            const NavigationDestination(
              icon: Icon(Icons.history),
              label: 'Պատմություն',
            ),
          ],
        ),
      );
    },
  );

  Widget _filter() => PetFilter(
    selected: _petId,
    onChanged: (id) => setState(() => _petId = id),
  );

  Widget _title(String text, {VoidCallback? onAdd}) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: Row(
      children: [
        Expanded(
          child: Text(text, style: Theme.of(context).textTheme.headlineMedium),
        ),
        if (onAdd != null)
          IconButton.filled(
            onPressed: onAdd,
            icon: const Icon(Icons.add),
            tooltip: 'Ավելացնել',
          ),
      ],
    ),
  );

  List<Widget> _today() {
    final now = DateTime.now();
    final all = store.tasks(now, _petId);
    final open = all.where((t) => !t.done).toList();
    final done = all.where((t) => t.done).toList();
    final soon = store
        .activeReminders(_petId)
        .where((v) => v.date.isAfter(today()));
    return [
      Text(weekdays[now.weekday - 1]),
      _title(formatDay(now)),
      _filter(),
      if (all.isNotEmpty) ...[
        Text('Կատարված է ${done.length}-ը ${all.length}-ից'),
        const SizedBox(height: 8),
        LinearProgressIndicator(
          value: done.length / all.length,
          minHeight: 8,
          borderRadius: BorderRadius.circular(4),
          color: Theme.of(context).colorScheme.tertiary,
        ),
      ],
      if (soon.isNotEmpty) ...[
        const SectionTitle('Մոտենում է'),
        CardList([for (final v in soon) VetTile(v)]),
      ],
      const SectionTitle('Անելիքներ'),
      if (open.isNotEmpty)
        CardList([for (final t in open) _TaskTile(t)])
      else
        EmptyNote(
          all.isEmpty
              ? 'Այսօր գործ չկա։ Կերակրման կամ խնամքի ժամերն ավելացրու կենդանու էջում։'
              : 'Այսօրվա բոլոր գործերն արված են։',
        ),
      if (done.isNotEmpty) ...[
        const SectionTitle('Կատարված'),
        CardList([for (final t in done) _TaskTile(t)]),
      ],
    ];
  }

  List<Widget> _pets() => [
    _title('Կենդանիներ', onAdd: () => openPage(context, const PetForm())),
    CardList([
      for (final p in store.pets)
        ListTile(
          contentPadding: const EdgeInsets.symmetric(
            horizontal: 16,
            vertical: 8,
          ),
          leading: PetAvatar(p),
          title: Text(p.name),
          subtitle: Text(
            joinInfo([
              p.breed.isEmpty ? p.species.label : p.breed,
              ageText(p.birth, DateTime.now()),
            ]),
          ),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => openPage(context, PetScreen(p.id)),
        ),
    ]),
  ];

  List<Widget> _reminders() {
    final open = store.openVets(_petId);
    List<Widget> group(String title, bool Function(int days) test) {
      final list = open
          .where((v) => test(daysBetween(today(), v.date)))
          .toList();
      return [
        if (list.isNotEmpty) ...[
          SectionTitle(title),
          CardList([for (final v in list) VetTile(v)]),
        ],
      ];
    }

    return [
      _title(
        'Հիշեցումներ',
        onAdd: () => openPage(context, VetForm(petId: _petId)),
      ),
      _filter(),
      if (open.isEmpty) const EmptyNote('Նշանակված այց կամ պատվաստում չկա։'),
      ...group('Ժամկետն անցել է', (d) => d < 0),
      ...group('Այսօր', (d) => d == 0),
      ...group('Առաջիկա', (d) => d > 0),
    ];
  }

  List<Widget> _history() {
    final items =
        store.log
            .where(
              (l) =>
                  (_petId == null || l.petId == _petId) &&
                  (_kind == null || l.kind == _kind),
            )
            .toList()
          ..sort((a, b) => b.doneAt.compareTo(a.doneAt));
    final days = <DateTime, List<LogEntry>>{};
    for (final l in items) {
      days.putIfAbsent(dayOf(l.doneAt), () => []).add(l);
    }
    const kinds = {
      null: 'Ամեն ինչ',
      Kind.feed: 'Կերակրում',
      Kind.care: 'Խնամք',
      Kind.vet: 'Բժիշկ',
    };
    return [
      _title('Պատմություն'),
      _filter(),
      Wrap(
        spacing: 8,
        runSpacing: 8,
        children: [
          for (final MapEntry(:key, :value) in kinds.entries)
            ChoiceChip(
              label: Text(value),
              selected: _kind == key,
              onSelected: (_) => setState(() => _kind = key),
            ),
        ],
      ),
      const SizedBox(height: 8),
      if (items.isEmpty)
        const EmptyNote(
          'Դեռ գրառում չկա։ Երբ գործը նշես կատարված, այն կհայտնվի այստեղ։',
        ),
      for (final MapEntry(key: day, value: list) in days.entries) ...[
        SectionTitle(
          daysBetween(day, today()) < 2 ? relativeDay(day) : formatDay(day),
        ),
        CardList([
          for (final l in list)
            ListTile(
              leading: Icon(kindIcon(l.kind)),
              title: Text(l.title),
              subtitle: Text(joinInfo([store.pet(l.petId)?.name, l.details])),
              trailing: Text(clockOf(l.doneAt)),
            ),
        ]),
      ],
    ];
  }
}

class _TaskTile extends StatelessWidget {
  const _TaskTile(this.t);
  final Task t;

  @override
  Widget build(BuildContext context) {
    final error = Theme.of(context).colorScheme.error;
    final old = t.date.isBefore(today());
    return CheckboxListTile(
      value: t.done,
      onChanged: (_) => store.toggle(t),
      checkboxShape: const CircleBorder(),
      checkboxScaleFactor: 1.4,
      secondary: SizedBox(
        width: 46,
        child: t.time.isEmpty
            ? Icon(kindIcon(t.kind))
            : Text(
                t.time,
                softWrap: false,
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: t.late ? error : null,
                ),
              ),
      ),
      title: Text(
        t.title,
        style: t.done
            ? const TextStyle(decoration: TextDecoration.lineThrough)
            : null,
      ),
      subtitle: Text.rich(
        TextSpan(
          text: joinInfo([store.pet(t.petId)?.name, t.details]),
          children: [
            if (t.late)
              TextSpan(
                text: '\nՈւշացած է${old ? ', ${formatDay(t.date)}' : ''}',
                style: TextStyle(color: error),
              ),
          ],
        ),
      ),
    );
  }
}

class _Welcome extends StatelessWidget {
  const _Welcome();

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 60, 20, 20),
        children: [
          const Text('🐶 🐱 🐰', style: TextStyle(fontSize: 52)),
          const SizedBox(height: 16),
          Text('PetCare', style: Theme.of(context).textTheme.headlineMedium),
          const SizedBox(height: 12),
          const Text(
            'Կերակրում, խնամք, պատվաստումներ և այցեր անասնաբույժի՝ քո բոլոր կենդանիների համար մեկ տեղում։',
            style: TextStyle(fontSize: 16),
          ),
          const SizedBox(height: 28),
          FilledButton(
            onPressed: () => openPage(context, const PetForm()),
            child: const Text('Ավելացնել կենդանի'),
          ),
          const SizedBox(height: 10),
          FilledButton.tonal(
            onPressed: store.loadDemo,
            child: const Text('Բացել օրինակով'),
          ),
        ],
      ),
    ),
  );
}
