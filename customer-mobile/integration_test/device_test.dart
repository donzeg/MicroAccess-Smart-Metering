import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:microaccess_metering/api.dart';
import 'package:microaccess_metering/main.dart';
import 'package:microaccess_metering/session.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets('Private test account, device lock, themes and sign-out', (
    tester,
  ) async {
    tester.testTextInput.register();
    addTearDown(tester.testTextInput.unregister);
    final api = CustomerApi.configured();
    if (api.origin.host != '127.0.0.1') {
      fail('Run this test only against an isolated local fixture.');
    }
    final preferences = await SharedPreferences.getInstance();
    Future<Session> start() async {
      final session = Session(api, preferences);
      await tester.pumpWidget(MeteringApp(session, key: UniqueKey()));
      await session.start();
      await tester.pumpAndSettle();
      return session;
    }

    Future<void> tap(String text) async {
      final target = find.text(text).last;
      await tester.ensureVisible(target);
      await tester.pumpAndSettle();
      await tester.tap(target);
      await tester.pumpAndSettle();
    }

    Future<void> waitFor(Screen screen, Session session) async {
      for (int i = 0; i < 160; i++) {
        await tester.pump(const Duration(milliseconds: 100));
        if (session.screen == screen && !session.busy) break;
        await Future<void>.delayed(const Duration(milliseconds: 75));
      }
      expect(session.screen, screen, reason: session.error);
      await tester.pumpAndSettle();
    }

    var session = await start();
    if (session.screen == Screen.locked) await session.signOut();
    await tester.pumpAndSettle();
    await tap('Register your meter');
    await tester.enterText(find.byType(TextFormField).first, '9000099999');
    await tester.enterText(
      find.byType(TextFormField).last,
      'android@example.test',
    );
    await tap('Send verification code');
    await waitFor(Screen.code, session);
    final response = await api.client.get(
      api.origin.resolve('/test-only/code'),
    );
    await tester.enterText(
      find.byType(TextFormField),
      utf8.decode(response.bodyBytes),
    );
    await tap('Verify email');
    await waitFor(Screen.setup, session);
    await tester.enterText(find.byType(TextFormField).first, '162834');
    await tester.enterText(find.byType(TextFormField).last, '162834');
    await tap('Save PIN and continue');
    await waitFor(Screen.home, session);
    expect(find.text('41.82 kWh'), findsOneWidget);
    expect(find.text('Buy credit'), findsOneWidget);
    expect(find.text('Usage'), findsOneWidget);
    if (find.text('Announcements').evaluate().isNotEmpty) {
      await tap('Read and reply');
      expect(find.text('Send reply'), findsOneWidget);
      await tap('Meters');
      await tester.pumpAndSettle();
    }
    await tester.tap(find.byTooltip('Previous period'));
    await tester.pumpAndSettle();
    expect(find.text('Recorded usage'), findsOneWidget);
    await tester.tap(find.text('7 days'));
    await tester.pumpAndSettle();
    await tap('6 months');
    expect(find.text('Recorded usage'), findsOneWidget);
    await tester.tap(find.byTooltip('Next period'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Messages'));
    await tester.pumpAndSettle();
    await tap('New message');
    await tester.enterText(find.byType(TextFormField).first, 'Meter question');
    await tester.enterText(
      find.byType(TextFormField).last,
      'How do I view my readings?',
    );
    await tap('Send message');
    await tester.pumpAndSettle();
    expect(find.text('How do I view my readings?'), findsOneWidget);
    await tester.enterText(
      find.byType(TextFormField),
      'Please check the latest reading.',
    );
    await tap('Send reply');
    await tester.pumpAndSettle();
    expect(find.text('Please check the latest reading.'), findsOneWidget);
    await tap('All conversations');
    expect(find.text('Meter question'), findsWidgets);
    await tap('More');
    await tester.tap(find.byTooltip('Appearance').first);
    await tester.pumpAndSettle();
    await tester.tap(
      find.byWidgetPredicate(
        (widget) =>
            widget is CheckedPopupMenuItem<ThemeMode> &&
            widget.value == ThemeMode.dark,
      ),
    );
    await tester.pumpAndSettle();
    expect(session.theme, ThemeMode.dark);
    await tap('Lock app');
    await waitFor(Screen.locked, session);
    session = await start();
    expect(session.screen, Screen.locked);
    expect(session.theme, ThemeMode.dark);
    await tester.enterText(find.byType(TextFormField), '000000');
    await tap('Unlock');
    await waitFor(Screen.locked, session);
    expect(session.error, contains('4 attempts remaining'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField), '162834');
    await tester.pumpAndSettle();
    expect(
      tester.widget<TextFormField>(find.byType(TextFormField)).controller!.text,
      '162834',
    );
    await tap('Unlock');
    await waitFor(Screen.home, session);
    await tap('More');
    await tap('Change app PIN');
    await waitFor(Screen.changePin, session);
    await tester.enterText(find.byType(TextFormField).at(0), '162834');
    await tester.enterText(find.byType(TextFormField).at(1), '935721');
    await tester.enterText(find.byType(TextFormField).at(2), '935721');
    await tester.pumpAndSettle();
    await tap('Save new PIN');
    await waitFor(Screen.locked, session);
    await tester.enterText(find.byType(TextFormField), '935721');
    await tap('Unlock');
    await waitFor(Screen.home, session);
    await tap('History');
    await tap('Reports');
    await tap('Buy credit');
    await tap('Meters');
    await tap('More');
    await tap('Sign out');
    await waitFor(Screen.email, session);
    expect(await session.store.read(), isNull);
  });
}
