import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:petid/api.dart';
import 'package:petid/pet_registration.dart';
import 'package:provider/provider.dart';

void main() {
  testWidgets('selecciona especie y raza sin romper el modal', (tester) async {
    tester.view.physicalSize = const Size(480, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final client = MockClient((request) async {
      final data = switch (request.url.path) {
        '/api/catalogos/especies' => [
          {'id_especie': 1, 'nombre': 'Perro'},
          {'id_especie': 2, 'nombre': 'Gato'},
        ],
        '/api/catalogos/razas' => [
          {'id_raza': 10, 'nombre': 'Labrador'},
          {'id_raza': 11, 'nombre': 'Golden retriever'},
        ],
        _ => throw StateError('Solicitud inesperada: ${request.url}'),
      };
      return http.Response(
        jsonEncode({'success': true, 'data': data}),
        200,
        headers: {'content-type': 'application/json'},
      );
    });
    addTearDown(client.close);

    await tester.pumpWidget(
      Provider.value(
        value: PetIdApi(client),
        child: const MaterialApp(home: PetRegistrationPage()),
      ),
    );
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull, reason: 'al abrir el formulario');

    await tester.tap(find.text('Seleccionar').first);
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull, reason: 'al abrir las especies');
    await tester.tap(find.text('Perro'));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull, reason: 'al seleccionar la especie');

    await tester.tap(find.byKey(const Key('pet-breed-select')));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull, reason: 'al abrir las razas');
    expect(find.text('Selecciona la raza'), findsOneWidget);

    await tester.tap(find.text('Labrador'));
    await tester.pumpAndSettle();

    expect(find.text('Labrador'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
