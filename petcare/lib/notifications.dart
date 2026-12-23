import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest.dart' as tz_data;
import 'package:timezone/timezone.dart' as tz;

import 'dates.dart';
import 'models.dart';

/// When to notify about [v]: at 9:00 on the chosen day before the visit, and on
/// the day itself at 9:00, or two hours ahead if the visit is before 11:00.
List<DateTime> reminderTimes(VetEvent v) {
  final morning = at(v.date, '09:00');
  var sameDay = morning;
  if (v.time.isNotEmpty) {
    final twoHoursBefore = at(
      v.date,
      v.time,
    ).subtract(const Duration(hours: 2));
    if (twoHoursBefore.isBefore(morning)) sameDay = twoHoursBefore;
  }
  return [
    if (v.remindDays > 0) at(addDays(v.date, -v.remindDays), '09:00'),
    sameDay,
  ];
}

/// Reminders are handed to the phone, so they arrive with the app closed.
class Reminders {
  static final _plugin = FlutterLocalNotificationsPlugin();
  static bool _ready = false;
  static Future<void> _queue = Future.value();

  static Future<void> init() async {
    if (kIsWeb) return; // browsers cannot schedule notifications
    try {
      tz_data.initializeTimeZones();
      await _plugin.initialize(
        settings: const InitializationSettings(
          android: AndroidInitializationSettings('@mipmap/ic_launcher'),
          iOS: DarwinInitializationSettings(
            requestAlertPermission: false,
            requestBadgePermission: false,
            requestSoundPermission: false,
          ),
        ),
      );
      _ready = true;
    } catch (e) {
      debugPrint('Notifications are unavailable: $e');
    }
  }

  /// Asks for permission; the system shows its question only the first time.
  static Future<void> askPermission() async {
    if (!_ready) return;
    await _plugin
        .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin
        >()
        ?.requestNotificationsPermission();
    await _plugin
        .resolvePlatformSpecificImplementation<
          IOSFlutterLocalNotificationsPlugin
        >()
        ?.requestPermissions(alert: true, sound: true);
  }

  /// Replaces everything scheduled earlier. Calls run one after another.
  static Future<void> sync(
    List<VetEvent> visits,
    String Function(String petId) petName,
  ) {
    if (!_ready) return Future.value();
    return _queue = _queue.then((_) => _schedule(visits, petName));
  }

  static Future<void> _schedule(
    List<VetEvent> visits,
    String Function(String petId) petName,
  ) async {
    try {
      await _plugin.cancelAllPendingNotifications();
      final now = DateTime.now();
      final all = [
        for (final v in visits)
          for (final t in reminderTimes(v))
            if (t.isAfter(now)) (t, v),
      ]..sort((a, b) => a.$1.compareTo(b.$1));
      // iOS keeps at most 64 scheduled notifications
      for (final (i, (time, v)) in all.take(60).indexed) {
        await _plugin.zonedSchedule(
          id: i,
          title: '${petName(v.petId)}. ${v.title}',
          body: [
            formatDay(v.date),
            v.time,
            v.clinic,
          ].where((s) => s.isNotEmpty).join(' · '),
          scheduledDate: tz.TZDateTime.from(time, tz.UTC),
          notificationDetails: const NotificationDetails(
            android: AndroidNotificationDetails(
              'vet',
              'Այցեր և պատվաստումներ',
              importance: Importance.high,
              priority: Priority.high,
            ),
            iOS: DarwinNotificationDetails(),
          ),
          androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
        );
      }
    } catch (e) {
      debugPrint('Could not schedule reminders: $e');
    }
  }
}
