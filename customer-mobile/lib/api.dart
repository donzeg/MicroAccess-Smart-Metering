import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:http/http.dart' as http;
import 'package:http/io_client.dart';

typedef Json = Map<String, dynamic>;

class ApiError implements Exception {
  const ApiError(this.message, {this.status});
  final String message;
  final int? status;
}

class CustomerApi {
  CustomerApi(this.client, this.origin);

  factory CustomerApi.configured() {
    const server = String.fromEnvironment('MSM_API_ORIGIN');
    const certificate = String.fromEnvironment('MSM_TEST_CERT');
    final uri = Uri.parse(server);
    if (uri.scheme != 'https' || uri.host.isEmpty || uri.userInfo.isNotEmpty) {
      throw StateError('A secure customer API address is required.');
    }
    final context = SecurityContext(withTrustedRoots: certificate.isEmpty);
    if (certificate.isNotEmpty) {
      context.setTrustedCertificatesBytes(base64Decode(certificate));
    }
    return CustomerApi(IOClient(HttpClient(context: context)), uri);
  }

  final http.Client client;
  final Uri origin;
  String? _access;
  String? _device;
  DateTime? _expiry;
  Future<void>? _renewing;

  void clear() {
    _access = null;
    _device = null;
    _expiry = null;
    _renewing = null;
  }

  Future<http.Response> _request(
    String path, {
    Json? body,
    String? token,
  }) async {
    final url = origin.resolve('/api/v1/customer-portal/$path');
    final request = http.Request(body == null ? 'GET' : 'POST', url)
      ..followRedirects = false;
    if (token != null) request.headers['Authorization'] = 'Bearer $token';
    if (body != null) {
      request.headers['Content-Type'] = 'application/json';
      request.body = jsonEncode(body);
    }
    try {
      final result = await client
          .send(request)
          .then(http.Response.fromStream)
          .timeout(const Duration(seconds: 20));
      if (result.statusCode == 429) {
        throw const ApiError(
          'Too many attempts. Wait a minute and try again.',
          status: 429,
        );
      }
      if (result.statusCode >= 500 ||
          result.statusCode < 200 ||
          result.statusCode >= 300) {
        String message = 'Service temporarily unavailable. Try again.';
        if (result.statusCode >= 400 && result.statusCode < 500) {
          final data = jsonDecode(result.body);
          if (data is Json && data['message'] is String) {
            message = data['message'];
          }
        }
        throw ApiError(message, status: result.statusCode);
      }
      return result;
    } on ApiError {
      rethrow;
    } on Exception {
      throw const ApiError(
        'Cannot reach MicroAccess. Check your connection and Tailscale, then retry.',
      );
    }
  }

  Future<Json> _json(String path, {Json? body, String? token}) async {
    final response = await _request(path, body: body, token: token);
    try {
      return jsonDecode(utf8.decode(response.bodyBytes)) as Json;
    } on FormatException {
      throw const ApiError('The server returned an unexpected response.');
    }
  }

  Future<Json> brand() => _json('branding');
  Future<Uint8List> logo() async => (await _request('logo')).bodyBytes;

  Future<void> requestCode(String email, String meter) async {
    await _json(
      'email/request',
      body: {'email': email, 'digitalNumber': meter},
    );
  }

  Future<String> verify(String email, String meter, String code) async {
    final data = await _json(
      'mobile/verify',
      body: {'email': email, 'digitalNumber': meter, 'code': code},
    );
    return data['deviceToken'] as String;
  }

  Future<void> signOut(String device) async {
    clear();
    await _json('mobile/sign-out', body: {'deviceToken': device});
  }

  Future<void> unlock(String device) async {
    clear();
    _device = device;
    await _refresh();
  }

  Future<void> _refresh() async {
    final device = _device;
    if (device == null) throw const ApiError('Unlock the app first.');
    final data = await _json('mobile/refresh', body: {'deviceToken': device});
    if (_device != device) return;
    _access = data['token'] as String;
    _expiry = DateTime.now().add(
      Duration(seconds: (data['expiresIn'] as int) - 30),
    );
  }

  Future<Json> get(String path, {Json? body}) async {
    if (_expiry == null || !_expiry!.isAfter(DateTime.now())) {
      final renewal = _renewing ??= _refresh();
      try {
        await renewal;
      } finally {
        if (identical(renewal, _renewing)) _renewing = null;
      }
    }
    final token = _access;
    if (token == null) throw const ApiError('Unlock the app first.');
    return _json(path, token: token, body: body);
  }
}
