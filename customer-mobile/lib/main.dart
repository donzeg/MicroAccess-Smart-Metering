import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';
import 'auth.dart';
import 'home.dart';
import 'session.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final session = Session(
    CustomerApi.configured(),
    await SharedPreferences.getInstance(),
  );
  runApp(MeteringApp(session));
  await session.start();
}

ThemeData appTheme(Brightness brightness) {
  final dark = brightness == Brightness.dark;
  final colors = ColorScheme.fromSeed(
    seedColor: const Color(0xff0058d6),
    brightness: brightness,
    primary: dark ? const Color(0xff91beff) : const Color(0xff0058d6),
    onPrimary: dark ? const Color(0xff001d46) : Colors.white,
    surface: dark ? const Color(0xff112238) : Colors.white,
    onSurface: dark ? const Color(0xffeaf3ff) : const Color(0xff183356),
    outlineVariant: dark ? const Color(0xff36516f) : const Color(0xffd7e5f5),
  );
  return ThemeData(
    colorScheme: colors,
    scaffoldBackgroundColor: dark
        ? const Color(0xff0a1728)
        : const Color(0xfff5fafe),
    appBarTheme: AppBarTheme(
      backgroundColor: colors.surface,
      foregroundColor: colors.onSurface,
    ),
    cardTheme: CardThemeData(
      color: colors.surface,
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 14),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: colors.outlineVariant),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: dark ? const Color(0xff162b46) : const Color(0xfff2f7ff),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide.none,
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: colors.outlineVariant),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(0, 50),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
      ),
    ),
  );
}

class MeteringApp extends StatefulWidget {
  const MeteringApp(this.session, {super.key});
  final Session session;
  @override
  State<MeteringApp> createState() => _MeteringAppState();
}

class _MeteringAppState extends State<MeteringApp> with WidgetsBindingObserver {
  DateTime? pausedAt;
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) pausedAt = DateTime.now();
    if (state == AppLifecycleState.resumed && pausedAt != null) {
      if (DateTime.now().difference(pausedAt!) >= const Duration(seconds: 30)) {
        widget.session.lock();
      }
      pausedAt = null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final session = widget.session;
    return ListenableBuilder(
      listenable: session,
      builder: (context, _) {
        return MaterialApp(
          key: ValueKey(session.screen == Screen.home),
          title: 'MicroAccess Smart Metering',
          debugShowCheckedModeBanner: false,
          theme: appTheme(Brightness.light),
          darkTheme: appTheme(Brightness.dark),
          themeMode: session.theme,
          home: session.screen == Screen.home
              ? Home(session)
              : AuthScreen(session, key: ValueKey(session.screen)),
        );
      },
    );
  }
}
