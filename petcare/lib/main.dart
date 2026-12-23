import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'notifications.dart';
import 'screens/home.dart';
import 'store.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Reminders.init();
  await store.load();
  runApp(const PetCareApp());
  store.syncReminders();
}

class PetCareApp extends StatelessWidget {
  const PetCareApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'PetCare',
    debugShowCheckedModeBanner: false,
    locale: const Locale('hy'),
    supportedLocales: const [Locale('hy')],
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    // Armenian users read 24-hour time
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
      child: child!,
    ),
    theme: _theme(Brightness.light),
    darkTheme: _theme(Brightness.dark),
    home: const HomeScreen(),
  );
}

ThemeData _theme(Brightness b) {
  final light = b == Brightness.light;
  final colors =
      ColorScheme.fromSeed(
        seedColor: const Color(0xFF17594A),
        brightness: b,
      ).copyWith(
        primary: light ? const Color(0xFF17594A) : const Color(0xFF7FCDB3),
        onPrimary: light ? Colors.white : const Color(0xFF0C211A),
        surface: light ? const Color(0xFFEDF2EE) : const Color(0xFF0F1A17),
        surfaceContainerLow: light ? Colors.white : const Color(0xFF182621),
        surfaceContainer: light ? Colors.white : const Color(0xFF182621),
        secondaryContainer: light
            ? const Color(0xFFD9E9E1)
            : const Color(0xFF22392F),
        tertiary: const Color(0xFFF3C04D),
        error: light ? const Color(0xFFB23A1E) : const Color(0xFFFF9D80),
      );
  final base = ThemeData(
    colorScheme: colors,
    fontFamily: 'ArmSans', // Latin letters and digits fall back to Roboto
    fontFamilyFallback: const ['Roboto'],
  );
  TextStyle? serif(TextStyle? s, double size) => s?.copyWith(
    fontFamily: 'ArmSerif',
    fontWeight: FontWeight.w700,
    fontSize: size,
  );
  return base.copyWith(
    textTheme: base.textTheme.copyWith(
      headlineMedium: serif(base.textTheme.headlineMedium, 26),
      titleLarge: serif(base.textTheme.titleLarge, 20),
      titleMedium: serif(base.textTheme.titleMedium, 18),
    ),
    cardTheme: CardThemeData(
      elevation: 0,
      margin: EdgeInsets.zero,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
    inputDecorationTheme: const InputDecorationTheme(
      border: OutlineInputBorder(),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(64, 48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      labelTextStyle: WidgetStatePropertyAll(
        base.textTheme.labelMedium?.copyWith(fontSize: 11),
      ),
    ),
  );
}
