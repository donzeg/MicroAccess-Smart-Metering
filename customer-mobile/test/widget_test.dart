import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:microaccess_metering/api.dart';
import 'package:microaccess_metering/main.dart';
import 'package:microaccess_metering/session.dart';
import 'package:shared_preferences/shared_preferences.dart';

class MemoryStore extends DeviceStore {
  Json? record;
  @override
  Future<Json?> read() async => record;
  @override
  Future<void> save(Json value) async => record = value;
  @override
  Future<void> delete() async => record = null;
}

void main() {
  testWidgets('Registration requests a code for the issued meter', (
    tester,
  ) async {
    SharedPreferences.setMockInitialValues({});
    late Json sent;
    final api = CustomerApi(
      MockClient((request) async {
        sent = jsonDecode(request.body) as Json;
        return http.Response('{"sent":true}', 200);
      }),
      Uri.parse('https://example.test'),
    );
    final session = Session(
      api,
      await SharedPreferences.getInstance(),
      store: MemoryStore(),
    )..screen = Screen.email;
    await tester.pumpWidget(MeteringApp(session));
    await tester.tap(find.text('Register your meter'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextFormField).first, 'ab1234');
    await tester.enterText(
      find.byType(TextFormField).last,
      'Sample@example.test',
    );
    await tester.tap(find.text('Send verification code'));
    await tester.pumpAndSettle();
    expect(sent, {'email': 'sample@example.test', 'digitalNumber': 'AB1234'});
    expect(find.text('Verify email'), findsOneWidget);
  });

  test('Transient network failure keeps the device session until the server revokes it', () async {
    SharedPreferences.setMockInitialValues({});
    var status = 503;
    final api = CustomerApi(
      MockClient((request) async {
        if (request.url.path.endsWith('/branding')) {
          return http.Response('{"name":"MicroAccess","customLogo":false}', 200);
        }
        expect(request.url.path, endsWith('/mobile/refresh'));
        return http.Response('{"message":"Unavailable"}', status);
      }),
      Uri.parse('https://example.test'),
    );
    final store = MemoryStore();
    final session = Session(
      api,
      await SharedPreferences.getInstance(),
      store: store,
    );
    final data = <String, dynamic>{'device': 'fixture', 'biometrics': false};
    await store.setPin(data, '123456');
    await session.start();
    expect(session.screen, Screen.locked);
    await session.unlockPin('123456');
    expect(session.screen, Screen.locked);
    expect(store.record, isNotNull);
    status = 401;
    await session.unlockPin('123456');
    expect(session.screen, Screen.email);
    expect(store.record, isNull);
  });
}
