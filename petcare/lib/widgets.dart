import 'package:flutter/material.dart';

import 'dates.dart';
import 'models.dart';
import 'screens/forms.dart';
import 'store.dart';

String joinInfo(List<String?> parts) =>
    parts.where((s) => s != null && s.isNotEmpty).join(' · ');

IconData kindIcon(Kind k) => switch (k) {
  Kind.feed => Icons.restaurant,
  Kind.care => Icons.spa_outlined,
  Kind.vet => Icons.medical_services_outlined,
};

void openPage(BuildContext context, Widget page) =>
    Navigator.push(context, MaterialPageRoute<void>(builder: (_) => page));

class PetAvatar extends StatelessWidget {
  const PetAvatar(this.pet, {super.key, this.radius = 26});
  final Pet pet;
  final double radius;

  @override
  Widget build(BuildContext context) => CircleAvatar(
    radius: radius,
    backgroundColor: Theme.of(context).colorScheme.secondaryContainer,
    foregroundImage: pet.photo == null ? null : MemoryImage(pet.photo!),
    child: Text(pet.species.emoji, style: TextStyle(fontSize: radius)),
  );
}

/// White rounded card with its rows separated by lines.
class CardList extends StatelessWidget {
  const CardList(this.children, {super.key});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Card(
    child: Column(
      children: [
        for (final (i, w) in children.indexed) ...[
          if (i > 0) const Divider(height: 1),
          w,
        ],
      ],
    ),
  );
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key, this.onAdd});
  final String text;
  final VoidCallback? onAdd;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 20, bottom: 8),
    child: Row(
      children: [
        Expanded(
          child: Text(text, style: Theme.of(context).textTheme.titleMedium),
        ),
        if (onAdd != null)
          TextButton(onPressed: onAdd, child: const Text('Ավելացնել')),
      ],
    ),
  );
}

class EmptyNote extends StatelessWidget {
  const EmptyNote(this.text, {super.key});
  final String text;

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: SizedBox(width: double.infinity, child: Text(text)),
    ),
  );
}

/// Chips that limit a screen to one pet. Hidden while there is only one.
class PetFilter extends StatelessWidget {
  const PetFilter({super.key, required this.selected, required this.onChanged});
  final String? selected;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) => store.pets.length < 2
      ? const SizedBox.shrink()
      : Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Wrap(
            spacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Բոլորը'),
                selected: selected == null,
                onSelected: (_) => onChanged(null),
              ),
              for (final p in store.pets)
                ChoiceChip(
                  label: Text(p.name),
                  selected: selected == p.id,
                  onSelected: (_) => onChanged(p.id),
                ),
            ],
          ),
        );
}

class VetTile extends StatelessWidget {
  const VetTile(this.v, {super.key, this.showPet = true});
  final VetEvent v;
  final bool showPet;

  @override
  Widget build(BuildContext context) {
    final done = store.isVetDone(v.id);
    final late = !done && v.date.isBefore(today());
    return ListTile(
      leading: Icon(
        v.type == VetType.vaccine
            ? Icons.vaccines_outlined
            : Icons.medical_services_outlined,
      ),
      title: Text(v.title),
      subtitle: Text(
        joinInfo([
          if (showPet) store.pet(v.petId)?.name,
          formatDay(v.date),
          v.time,
          v.clinic,
        ]),
      ),
      trailing: Text(
        done ? 'Կատարված' : relativeDay(v.date),
        style: TextStyle(
          fontWeight: FontWeight.w700,
          color: late ? Theme.of(context).colorScheme.error : null,
        ),
      ),
      onTap: () => openPage(context, VetForm(old: v)),
    );
  }
}
