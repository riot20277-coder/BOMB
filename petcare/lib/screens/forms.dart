import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../dates.dart';
import '../models.dart';
import '../notifications.dart';
import '../store.dart';

// ---------- shared parts ----------

/// Page around every form: title, delete button, fields and the save button.
class _FormPage extends StatefulWidget {
  const _FormPage({
    required this.title,
    required this.children,
    required this.onSave,
    this.onDelete,
    this.deleteQuestion = 'Ջնջե՞լ այս գրառումը։',
  });
  final String title, deleteQuestion;
  final List<Widget> children;
  final Future<void> Function() onSave;
  final Future<void> Function()? onDelete;

  @override
  State<_FormPage> createState() => _FormPageState();
}

class _FormPageState extends State<_FormPage> {
  final _form = GlobalKey<FormState>();
  bool _busy = false;

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
      if (mounted) Navigator.pop(context);
    } catch (e) {
      debugPrint('$e');
      if (!mounted) return;
      setState(() => _busy = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Չհաջողվեց պահպանել, փորձիր նորից')),
      );
    }
  }

  Future<void> _delete() async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        content: Text(widget.deleteQuestion),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Չեղարկել'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Ջնջել'),
          ),
        ],
      ),
    );
    if (yes == true) await _run(widget.onDelete!);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(widget.title),
      actions: [
        if (widget.onDelete != null)
          IconButton(
            onPressed: _delete,
            icon: const Icon(Icons.delete_outline),
            tooltip: 'Ջնջել',
          ),
      ],
    ),
    body: SafeArea(
      child: Form(
        key: _form,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 16,
            children: [
              ...widget.children,
              FilledButton(
                onPressed: _busy
                    ? null
                    : () {
                        if (_form.currentState!.validate()) _run(widget.onSave);
                      },
                child: const Text('Պահպանել'),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

Widget _text(
  TextEditingController c,
  String label, {
  bool required = false,
  bool number = false,
  int lines = 1,
}) => TextFormField(
  controller: c,
  decoration: InputDecoration(labelText: label),
  minLines: 1,
  maxLines: lines,
  textCapitalization: TextCapitalization.sentences,
  keyboardType: number
      ? const TextInputType.numberWithOptions(decimal: true)
      : null,
  validator: (v) {
    final s = v!.trim();
    if (required && s.isEmpty) return 'Լրացրու այս դաշտը';
    if (number && s.isNotEmpty) {
      final n = double.tryParse(s.replaceAll(',', '.'));
      if (n == null || n <= 0) return 'Գրիր թիվ, օր.՝ 4.5';
    }
    return null;
  },
);

/// Ready-made titles that fill the text field when tapped.
Widget _suggestions(TextEditingController c, List<String> values) => Wrap(
  spacing: 8,
  children: [
    for (final v in values)
      ActionChip(label: Text(v), onPressed: () => c.text = v),
  ],
);

Widget _choice<T>(
  String label,
  T value,
  Map<T, String> options,
  ValueChanged<T> onChanged,
) => DropdownButtonFormField<T>(
  initialValue: value,
  isExpanded: true,
  decoration: InputDecoration(labelText: label),
  items: [
    for (final MapEntry(:key, :value) in options.entries)
      DropdownMenuItem(
        value: key,
        child: Builder(
          builder: (context) =>
              Text(value, style: Theme.of(context).textTheme.bodyLarge),
        ),
      ),
  ],
  onChanged: (v) => onChanged(v as T),
);

Widget _petChoice(String value, ValueChanged<String> onChanged) => _choice(
  'Կենդանի',
  value,
  {for (final p in store.pets) p.id: p.name},
  onChanged,
);

/// Looks like a text field, opens a picker.
class _PickerField extends StatelessWidget {
  const _PickerField({
    required this.label,
    required this.value,
    required this.icon,
    required this.onTap,
    this.onClear,
  });
  final String label, value;
  final IconData icon;
  final VoidCallback onTap;
  final VoidCallback? onClear;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    borderRadius: BorderRadius.circular(4),
    child: InputDecorator(
      isEmpty: value.isEmpty,
      decoration: InputDecoration(
        labelText: label,
        suffixIcon: value.isNotEmpty && onClear != null
            ? IconButton(
                onPressed: onClear,
                icon: const Icon(Icons.close),
                tooltip: 'Մաքրել',
              )
            : Icon(icon),
      ),
      child: value.isEmpty ? null : Text(value),
    ),
  );
}

Future<DateTime?> _pickDate(
  BuildContext context,
  DateTime? initial, {
  DateTime? last,
}) => showDatePicker(
  context: context,
  initialDate: initial ?? today(),
  firstDate: DateTime(1980),
  lastDate: last ?? DateTime(today().year + 20),
);

Future<String?> _pickTime(BuildContext context, String initial) async {
  final p = (initial.isEmpty ? '09:00' : initial).split(':');
  final t = await showTimePicker(
    context: context,
    initialTime: TimeOfDay(hour: int.parse(p[0]), minute: int.parse(p[1])),
  );
  return t == null ? null : clock(t.hour, t.minute);
}

// ---------- pet profile ----------

class PetForm extends StatefulWidget {
  const PetForm({super.key, this.old});
  final Pet? old;

  @override
  State<PetForm> createState() => _PetFormState();
}

class _PetFormState extends State<PetForm> {
  late final _name = TextEditingController(text: widget.old?.name);
  late final _breed = TextEditingController(text: widget.old?.breed);
  late final _weight = TextEditingController(text: widget.old?.weight);
  late final _note = TextEditingController(text: widget.old?.note);
  late Species _species = widget.old?.species ?? Species.dog;
  late Sex _sex = widget.old?.sex ?? Sex.unknown;
  late DateTime? _birth = widget.old?.birth;
  late Uint8List? _photo = widget.old?.photo;

  @override
  void dispose() {
    for (final c in [_name, _breed, _weight, _note]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _pickPhoto() async {
    try {
      final file = await ImagePicker().pickImage(
        source: ImageSource.gallery,
        maxWidth: 480,
        maxHeight: 480,
        imageQuality: 85,
      );
      final bytes = await file?.readAsBytes();
      if (bytes != null && mounted) setState(() => _photo = bytes);
    } catch (e) {
      debugPrint('$e');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Լուսանկարը չբացվեց, ընտրիր ուրիշը')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final old = widget.old;
    return _FormPage(
      title: old == null ? 'Նոր կենդանի' : 'Խմբագրել պրոֆիլը',
      deleteQuestion: 'Ջնջե՞լ պրոֆիլը և ամբողջ պատմությունը։',
      onDelete: old == null ? null : () => store.deletePet(old.id),
      onSave: () => store.savePet(
        Pet(
          id: old?.id ?? newId(),
          name: _name.text.trim(),
          species: _species,
          sex: _sex,
          breed: _breed.text.trim(),
          birth: _birth,
          weight: _weight.text.trim().replaceAll(',', '.'),
          note: _note.text.trim(),
          photo: _photo,
        ),
      ),
      children: [
        Center(
          child: CircleAvatar(
            radius: 52,
            foregroundImage: _photo == null ? null : MemoryImage(_photo!),
            child: Text(_species.emoji, style: const TextStyle(fontSize: 48)),
          ),
        ),
        Wrap(
          alignment: WrapAlignment.center,
          children: [
            TextButton.icon(
              onPressed: _pickPhoto,
              icon: const Icon(Icons.photo_outlined),
              label: const Text('Ընտրել լուսանկար'),
            ),
            if (_photo != null)
              TextButton(
                onPressed: () => setState(() => _photo = null),
                child: const Text('Հեռացնել'),
              ),
          ],
        ),
        _text(_name, 'Անուն', required: true),
        _choice('Տեսակ', _species, {
          for (final s in Species.values) s: s.label,
        }, (v) => setState(() => _species = v)),
        _text(_breed, 'Ցեղատեսակ'),
        _choice('Սեռ', _sex, {
          for (final s in Sex.values) s: s.label,
        }, (v) => _sex = v),
        _PickerField(
          label: 'Ծննդյան օր',
          value: _birth == null ? '' : formatDay(_birth!),
          icon: Icons.cake_outlined,
          onClear: () => setState(() => _birth = null),
          onTap: () async {
            final d = await _pickDate(context, _birth, last: today());
            if (d != null && mounted) setState(() => _birth = d);
          },
        ),
        _text(_weight, 'Քաշ, կգ', number: true),
        _text(_note, 'Նշումներ (ալերգիա, չիպի համար…)', lines: 4),
      ],
    );
  }
}

// ---------- feeding ----------

class FeedingForm extends StatefulWidget {
  const FeedingForm({super.key, this.old, this.petId});
  final Feeding? old;
  final String? petId;

  @override
  State<FeedingForm> createState() => _FeedingFormState();
}

class _FeedingFormState extends State<FeedingForm> {
  late final _food = TextEditingController(text: widget.old?.food);
  late final _amount = TextEditingController(text: widget.old?.amount);
  late String _petId = widget.old?.petId ?? widget.petId ?? store.pets.first.id;
  late final List<String> _times = [...?widget.old?.times];

  @override
  void initState() {
    super.initState();
    if (_times.isEmpty) _times.add('08:00');
  }

  @override
  void dispose() {
    _food.dispose();
    _amount.dispose();
    super.dispose();
  }

  Future<void> _addTime() async {
    final t = await _pickTime(context, _times.last);
    if (t == null || _times.contains(t) || !mounted) return;
    setState(
      () => _times
        ..add(t)
        ..sort(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final old = widget.old;
    return _FormPage(
      title: old == null ? 'Նոր կերակրում' : 'Խմբագրել կերակրումը',
      onDelete: old == null ? null : () => store.delete(old.id),
      onSave: () => store.saveFeeding(
        Feeding(
          id: old?.id ?? newId(),
          petId: _petId,
          food: _food.text.trim(),
          amount: _amount.text.trim(),
          times: _times,
        ),
      ),
      children: [
        _petChoice(_petId, (v) => _petId = v),
        _text(_food, 'Կեր', required: true),
        _text(_amount, 'Չափաբաժին (օր.՝ 80 գ)'),
        const Text('Կերակրման ժամերը'),
        Wrap(
          spacing: 8,
          children: [
            for (final t in _times)
              InputChip(
                label: Text(t),
                deleteButtonTooltipMessage: 'Հեռացնել ժամը',
                // At least one time has to stay
                onDeleted: _times.length == 1
                    ? null
                    : () => setState(() => _times.remove(t)),
              ),
            ActionChip(
              avatar: const Icon(Icons.add),
              label: const Text('Ավելացնել ժամ'),
              onPressed: _addTime,
            ),
          ],
        ),
      ],
    );
  }
}

// ---------- care ----------

class CareForm extends StatefulWidget {
  const CareForm({super.key, this.old, this.petId});
  final Care? old;
  final String? petId;

  @override
  State<CareForm> createState() => _CareFormState();
}

class _CareFormState extends State<CareForm> {
  late final _title = TextEditingController(text: widget.old?.title);
  late final _note = TextEditingController(text: widget.old?.note);
  late String _petId = widget.old?.petId ?? widget.petId ?? store.pets.first.id;
  late Repeat _repeat = widget.old?.repeat ?? Repeat.daily;
  late DateTime _date = widget.old?.date ?? today();
  late String _time = widget.old?.time ?? '';

  @override
  void dispose() {
    _title.dispose();
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final old = widget.old;
    return _FormPage(
      title: old == null ? 'Նոր խնամքի գործ' : 'Խմբագրել գործը',
      onDelete: old == null ? null : () => store.delete(old.id),
      onSave: () => store.saveCare(
        Care(
          id: old?.id ?? newId(),
          petId: _petId,
          title: _title.text.trim(),
          date: _date,
          repeat: _repeat,
          time: _time,
          note: _note.text.trim(),
        ),
      ),
      children: [
        _petChoice(_petId, (v) => _petId = v),
        _text(_title, 'Գործողություն', required: true),
        _suggestions(_title, const [
          'Զբոսանք',
          'Լոգանք',
          'Սանրում',
          'Ճանկերի կտրում',
          'Մաքրություն',
          'Դեղ',
        ]),
        _choice('Կրկնություն', _repeat, {
          for (final r in Repeat.values) r: r.label,
        }, (v) => setState(() => _repeat = v)),
        _PickerField(
          label: _repeat == Repeat.once ? 'Ամսաթիվ' : 'Սկսած',
          value: formatDay(_date),
          icon: Icons.event,
          onTap: () async {
            final d = await _pickDate(context, _date);
            if (d != null && mounted) setState(() => _date = d);
          },
        ),
        _PickerField(
          label: 'Ժամ',
          value: _time,
          icon: Icons.schedule,
          onClear: () => setState(() => _time = ''),
          onTap: () async {
            final t = await _pickTime(context, _time);
            if (t != null && mounted) setState(() => _time = t);
          },
        ),
        _text(_note, 'Նշում', lines: 4),
      ],
    );
  }
}

// ---------- vaccinations and vet visits ----------

class VetForm extends StatefulWidget {
  const VetForm({super.key, this.old, this.petId});
  final VetEvent? old;
  final String? petId;

  @override
  State<VetForm> createState() => _VetFormState();
}

class _VetFormState extends State<VetForm> {
  late final _title = TextEditingController(text: widget.old?.title);
  late final _clinic = TextEditingController(text: widget.old?.clinic);
  late final _note = TextEditingController(text: widget.old?.note);
  late String _petId = widget.old?.petId ?? widget.petId ?? store.pets.first.id;
  late VetType _type = widget.old?.type ?? VetType.vaccine;
  late DateTime _date = widget.old?.date ?? today();
  late String _time = widget.old?.time ?? '';
  late int _remind = widget.old?.remindDays ?? 1;
  late int _again = widget.old?.againMonths ?? 0;
  late bool _done = widget.old != null && store.isVetDone(widget.old!.id);

  @override
  void dispose() {
    for (final c in [_title, _clinic, _note]) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final old = widget.old;
    return _FormPage(
      title: old == null ? 'Նոր պատվաստում կամ այց' : 'Խմբագրել գրառումը',
      onDelete: old == null ? null : () => store.delete(old.id),
      onSave: () async {
        if (!_done) await Reminders.askPermission();
        await store.saveVet(
          VetEvent(
            id: old?.id ?? newId(),
            petId: _petId,
            title: _title.text.trim(),
            date: _date,
            type: _type,
            time: _time,
            clinic: _clinic.text.trim(),
            note: _note.text.trim(),
            remindDays: _remind,
            againMonths: _again,
          ),
          done: _done,
        );
      },
      children: [
        _petChoice(_petId, (v) => _petId = v),
        _choice('Տեսակ', _type, {
          for (final t in VetType.values) t: t.label,
        }, (v) => setState(() => _type = v)),
        _text(_title, 'Անվանում', required: true),
        _suggestions(
          _title,
          _type == VetType.vaccine
              ? const ['Կատաղության պատվաստում', 'Համալիր պատվաստում']
              : const ['Տարեկան զննում', 'Ատամների մաքրում'],
        ),
        _PickerField(
          label: 'Ամսաթիվ',
          value: formatDay(_date),
          icon: Icons.event,
          onTap: () async {
            final d = await _pickDate(context, _date);
            if (d != null && mounted) setState(() => _date = d);
          },
        ),
        _PickerField(
          label: 'Ժամ',
          value: _time,
          icon: Icons.schedule,
          onClear: () => setState(() => _time = ''),
          onTap: () async {
            final t = await _pickTime(context, _time);
            if (t != null && mounted) setState(() => _time = t);
          },
        ),
        _text(_clinic, 'Կլինիկա կամ բժիշկ'),
        _choice('Հիշեցնել', _remind, const {
          0: 'Նույն օրը',
          1: '1 օր առաջ',
          3: '3 օր առաջ',
          7: '1 շաբաթ առաջ',
        }, (v) => _remind = v),
        _choice('Կատարելուց հետո նշանակել հաջորդը', _again, const {
          0: 'Ոչ',
          1: '1 ամսից',
          6: '6 ամսից',
          12: '1 տարուց',
        }, (v) => _again = v),
        _text(_note, 'Նշում', lines: 4),
        SwitchListTile(
          contentPadding: EdgeInsets.zero,
          title: const Text('Արդեն կատարված է'),
          value: _done,
          onChanged: (v) => setState(() => _done = v),
        ),
      ],
    );
  }
}
