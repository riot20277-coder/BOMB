import 'package:flutter/material.dart';

import '../dates.dart';
import '../models.dart';
import '../store.dart';
import '../widgets.dart';
import 'forms.dart';

/// Profile of one pet with its feeding, care and vet records.
class PetScreen extends StatelessWidget {
  const PetScreen(this.petId, {super.key});
  final String petId;

  static String _schedule(Care c) => joinInfo([
    c.repeat.label,
    switch (c.repeat) {
      Repeat.once => formatDay(c.date),
      Repeat.daily => '',
      Repeat.weekly => weekdays[c.date.weekday - 1].toLowerCase(),
      Repeat.monthly => 'ամսի ${c.date.day}-ին',
    },
    c.time,
  ]);

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) {
      final p = store.pet(petId);
      if (p == null) return const Scaffold(); // just deleted, page is closing
      final feedings = store.feedings.where((f) => f.petId == petId);
      final cares = store.cares.where((c) => c.petId == petId);
      final vets = store.vets.where((v) => v.petId == petId).toList()
        ..sort((a, b) => b.date.compareTo(a.date));
      final facts = {
        'Տեսակ': p.species.label,
        'Ցեղատեսակ': p.breed,
        'Տարիք': ageText(p.birth, DateTime.now()),
        'Ծննդյան օր': p.birth == null ? '' : formatDay(p.birth!),
        'Սեռ': p.sex == Sex.unknown ? '' : p.sex.label,
        'Քաշ': p.weight.isEmpty ? '' : '${p.weight} կգ',
        'Նշումներ': p.note,
      };
      return Scaffold(
        appBar: AppBar(
          title: Text(p.name),
          actions: [
            IconButton(
              icon: const Icon(Icons.edit_outlined),
              tooltip: 'Խմբագրել պրոֆիլը',
              onPressed: () => openPage(context, PetForm(old: p)),
            ),
          ],
        ),
        body: SafeArea(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Center(child: PetAvatar(p, radius: 56)),
              const SizedBox(height: 16),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    children: [
                      for (final MapEntry(:key, :value) in facts.entries)
                        if (value.isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 4),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                SizedBox(width: 120, child: Text(key)),
                                Expanded(
                                  child: Text(
                                    value,
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                    ],
                  ),
                ),
              ),
              SectionTitle(
                'Սննդակարգ',
                onAdd: () => openPage(context, FeedingForm(petId: petId)),
              ),
              if (feedings.isEmpty)
                const EmptyNote('Գրիր՝ ինչ է ուտում, որքան և որ ժամերին։')
              else
                CardList([
                  for (final f in feedings)
                    ListTile(
                      leading: Icon(kindIcon(Kind.feed)),
                      title: Text(f.food),
                      subtitle: Text(joinInfo([f.amount, f.times.join(', ')])),
                      onTap: () => openPage(context, FeedingForm(old: f)),
                    ),
                ]),
              SectionTitle(
                'Խնամք',
                onAdd: () => openPage(context, CareForm(petId: petId)),
              ),
              if (cares.isEmpty)
                const EmptyNote(
                  'Զբոսանք, լոգանք, սանրում, վանդակի մաքրում և այլն։',
                )
              else
                CardList([
                  for (final c in cares)
                    ListTile(
                      leading: Icon(kindIcon(Kind.care)),
                      title: Text(c.title),
                      subtitle: Text(_schedule(c)),
                      onTap: () => openPage(context, CareForm(old: c)),
                    ),
                ]),
              SectionTitle(
                'Պատվաստումներ և այցեր',
                onAdd: () => openPage(context, VetForm(petId: petId)),
              ),
              if (vets.isEmpty)
                const EmptyNote(
                  'Գրանցիր արված պատվաստումները և նշանակիր հաջորդ այցը։',
                )
              else
                CardList([for (final v in vets) VetTile(v, showPet: false)]),
            ],
          ),
        ),
      );
    },
  );
}
