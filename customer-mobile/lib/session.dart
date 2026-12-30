import 'dart:convert';

import 'package:cryptography/cryptography.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:local_auth/local_auth.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';

enum Screen { loading, email, code, setup, locked, changePin, home }

class DeviceStore {
  const DeviceStore([this.storage = const FlutterSecureStorage()]);
  final FlutterSecureStorage storage;
  static const key = 'customer_device_v1';

  Future<Json?> read() async {
    final value = await storage.read(key: key);
    return value == null ? null : jsonDecode(value) as Json;
  }

  Future<void> save(Json record) =>
      storage.write(key: key, value: jsonEncode(record));
  Future<void> delete() => storage.delete(key: key);

  Future<SecretKeyData> _derive(String pin, List<int> salt) async {
    final algorithm = Pbkdf2(
      macAlgorithm: Hmac.sha256(),
      iterations: 210000,
      bits: 256,
    );
    return (await algorithm.deriveKeyFromPassword(
      password: pin,
      nonce: salt,
    )).extract();
  }

  Future<void> setPin(Json record, String pin) async {
    final salt = SecretKeyData.random(length: 16).bytes;
    final proof = await _derive(pin, salt);
    record.addAll({
      'salt': base64Encode(salt),
      'proof': base64Encode(proof.bytes),
      'attempts': 0,
    });
    await save(record);
  }

  Future<bool> accepts(Json record, String pin) async {
    final proof = await _derive(pin, base64Decode(record['salt'] as String));
    return proof == SecretKeyData(base64Decode(record['proof'] as String));
  }
}

class Session extends ChangeNotifier {
  Session(
    this.api,
    this.preferences, {
    this.store = const DeviceStore(),
    LocalAuthentication? auth,
  }) : auth = auth ?? LocalAuthentication();

  final CustomerApi api;
  final SharedPreferences preferences;
  final DeviceStore store;
  final LocalAuthentication auth;
  Screen screen = Screen.loading;
  ThemeMode theme = ThemeMode.system;
  String name = 'MicroAccess';
  Uint8List? logo;
  String email = '';
  String meter = '';
  Json? account;
  bool busy = false;
  bool biometricAvailable = false;
  bool get biometrics => _record?['biometrics'] == true;
  String? error;
  Json? _record;
  String? _verifiedToken;
  int _generation = 0;
  int currentTab = 0;
  String? currentMeter;

  Future<void> start() async {
    theme = ThemeMode.values.firstWhere(
      (mode) => mode.name == preferences.getString('theme'),
      orElse: () => ThemeMode.system,
    );
    try {
      _record = await store.read();
      screen = _record == null ? Screen.email : Screen.locked;
      if ((_record?['attempts'] as int? ?? 0) >= 5) await signOut();
    } on Exception {
      error = 'Secure storage is unavailable. Reopen the app to try again.';
      screen = Screen.email;
    }
    notifyListeners();
    await Future.wait([loadBrand(), checkBiometrics()]);
  }

  Future<void> loadBrand() async {
    try {
      final brand = await api.brand();
      name = brand['name'] as String;
      if (brand['customLogo'] == true) logo = await api.logo();
      notifyListeners();
    } on ApiError {
      // The bundled logo is also available when the server is offline.
    }
  }

  Future<void> checkBiometrics() async {
    try {
      biometricAvailable = (await auth.getAvailableBiometrics()).isNotEmpty;
    } on Exception {
      biometricAvailable = false;
    }
    notifyListeners();
  }

  void setTheme(ThemeMode mode) {
    theme = mode;
    preferences.setString('theme', mode.name);
    notifyListeners();
  }

  Future<void> run(Future<void> Function() work) async {
    if (busy) return;
    busy = true;
    error = null;
    notifyListeners();
    try {
      await work();
    } on ApiError catch (failure) {
      error = failure.message;
      if (failure.status == 401 && _record != null) {
        await clearDevice();
        error = 'Your session has ended. Verify your email again.';
      }
    } on Exception {
      error = 'Could not complete this action. Please try again.';
    } finally {
      busy = false;
      notifyListeners();
    }
  }

  Future<void> send(String address, String number) => run(() async {
    email = address.trim().toLowerCase();
    meter = number.trim().toUpperCase();
    await api.requestCode(email, meter);
    screen = Screen.code;
  });

  void changeEmail() {
    screen = Screen.email;
    error = null;
    notifyListeners();
  }

  Future<void> verify(String code) => run(() async {
    _verifiedToken = await api.verify(email, meter, code);
    screen = Screen.setup;
  });

  Future<void> setup(String pin, bool useBiometrics) => run(() async {
    final record = <String, dynamic>{
      'device': _verifiedToken,
      'biometrics': false,
    };
    if (useBiometrics) {
      record['biometrics'] = await authenticate();
      if (record['biometrics'] != true) return;
    }
    await store.setPin(record, pin);
    _record = record;
    _verifiedToken = null;
    screen = Screen.locked;
    await open();
  });

  Future<bool> authenticate() async {
    try {
      if (await auth.authenticate(
        localizedReason: 'Unlock MicroAccess',
        biometricOnly: true,
      )) {
        return true;
      }
    } on Exception {
      // A cancelled prompt or a temporarily locked sensor can fall back to PIN.
    }
    error = 'Biometric verification was not completed. Use your app PIN.';
    return false;
  }

  Future<void> unlockBiometrics() => run(() async {
    if (biometrics && await authenticate()) {
      _record!['attempts'] = 0;
      await store.save(_record!);
      await open();
    }
  });

  Future<void> unlockPin(String pin) => run(() async {
    if (await checkPin(pin)) await open();
  });

  Future<bool> checkPin(String pin) async {
    final record = _record!;
    if (!await store.accepts(record, pin)) {
      final attempts = (record['attempts'] as int) + 1;
      record['attempts'] = attempts;
      await store.save(record);
      if (attempts >= 5) {
        await signOut();
        error = 'Too many incorrect PINs. Verify your email again.';
      } else {
        error = 'Incorrect PIN. ${5 - attempts} attempts remaining.';
      }
      return false;
    }
    record['attempts'] = 0;
    await store.save(record);
    return true;
  }

  Future<void> open() async {
    final generation = _generation;
    await api.unlock(_record!['device'] as String);
    final data = await api.get('account');
    if (_generation != generation) {
      api.clear();
      return;
    }
    account = data;
    screen = Screen.home;
  }

  void lock() {
    _generation++;
    if (_record == null) return;
    api.clear();
    account = null;
    screen = Screen.locked;
    error = null;
    notifyListeners();
  }

  void showPinChange(bool changing) {
    screen = changing ? Screen.changePin : Screen.home;
    error = null;
    notifyListeners();
  }

  Future<void> changePin(String oldPin, String newPin) => run(() async {
    if (!await checkPin(oldPin)) return;
    await store.setPin(_record!, newPin);
    lock();
  });

  Future<void> setBiometrics(bool enabled) => run(() async {
    if (enabled && !await authenticate()) return;
    _record!['biometrics'] = enabled;
    await store.save(_record!);
  });

  Future<void> clearDevice() async {
    await store.delete();
    _generation++;
    api.clear();
    account = null;
    _record = null;
    _verifiedToken = null;
    email = '';
    meter = '';
    currentTab = 0;
    currentMeter = null;
    screen = Screen.email;
    error = null;
    notifyListeners();
  }

  Future<void> signOut() async {
    final token = _record?['device'] as String? ?? _verifiedToken;
    await clearDevice();
    if (token != null) {
      try {
        await api.signOut(token);
      } on ApiError {
        error = 'Signed out on this phone. Server confirmation is unavailable.';
      }
    }
  }

  Future<Json> fetch(String path, {Json? body}) async {
    final generation = _generation;
    try {
      return await api.get(path, body: body);
    } on ApiError catch (e) {
      if (generation == _generation && e.status == 401) {
        await clearDevice();
        error = 'Your session has ended. Verify your email again.';
        notifyListeners();
      }
      rethrow;
    }
  }
}
