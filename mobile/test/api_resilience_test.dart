import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:petid/api.dart';

void main() {
  test('precalienta el backend con la ruta de salud', () async {
    Uri? requested;
    final client = MockClient((request) async {
      requested = request.url;
      return http.Response(
        '{"success":true}',
        200,
        headers: {'content-type': 'application/json'},
      );
    });
    addTearDown(client.close);

    await PetIdApi(client).warmUp();

    expect(requested?.path, '/api/health');
  });

  test('convierte la falta de internet en un mensaje recuperable', () async {
    final client = MockClient((_) async {
      throw const SocketException('offline');
    });
    addTearDown(client.close);

    await expectLater(
      PetIdApi(client).request('GET', '/health'),
      throwsA(
        isA<ApiError>()
            .having((error) => error.temporary, 'temporary', isTrue)
            .having(
              (error) => error.message,
              'message',
              contains('Revisa tu internet'),
            ),
      ),
    );
  });

  test('explica cuando Render todavía está preparando el servicio', () async {
    final client = MockClient(
      (_) async => http.Response('<html>upstream unavailable</html>', 503),
    );
    addTearDown(client.close);

    await expectLater(
      PetIdApi(client).request('POST', '/auth/login', body: const {}),
      throwsA(
        isA<ApiError>()
            .having((error) => error.status, 'status', 503)
            .having((error) => error.temporary, 'temporary', isTrue)
            .having(
              (error) => error.message,
              'message',
              contains('se está preparando'),
            ),
      ),
    );
  });

  test('el precalentamiento nunca bloquea la apertura de la app', () async {
    final client = MockClient((_) async {
      throw const SocketException('offline');
    });
    addTearDown(client.close);

    await expectLater(PetIdApi(client).warmUp(), completes);
  });
}
