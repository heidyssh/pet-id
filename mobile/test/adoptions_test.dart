import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:petid/adoptions.dart';
import 'package:petid/api.dart';
import 'package:provider/provider.dart';

void main() {
  testWidgets('un ciudadano consulta y solicita una mascota en adopción', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    http.Request? adoptionRequest;
    final client = MockClient((request) async {
      if (request.method == 'GET' &&
          request.url.path.endsWith('/adopciones/publicaciones')) {
        return http.Response(
          jsonEncode({
            'success': true,
            // Mismo formato que devuelve el backend: data.items.
            'data': {
              'items': [
              {
                'id_publicacion': 7,
                'descripcion':
                    'Luna es tranquila, cariñosa y disfruta caminar.',
                'estado': 'disponible',
                'mascota': {
                  'id_mascota': 11,
                  'nombre': 'Luna',
                  'sexo': 'Hembra',
                  'tamano': 'Mediano',
                  'color_principal': 'Café',
                  'fecha_nacimiento': '2024-01-10',
                  'especie': {'nombre': 'Perro'},
                  'raza': {'nombre': 'Mestiza'},
                  'fotos': [],
                },
                'organizacion': {
                  'id_organizacion': 3,
                  'nombre': 'Refugio Huellitas',
                  'tipo': 'refugio',
                  'direccion': 'La Ceiba, Atlántida',
                },
              },
              ],
            },
          }),
          200,
          headers: {'content-type': 'application/json'},
        );
      }
      if (request.method == 'GET' &&
          request.url.path.endsWith('/adopciones/solicitudes/mias')) {
        return http.Response(
          '{"success":true,"data":{"items":[]}}',
          200,
          headers: {'content-type': 'application/json'},
        );
      }
      if (request.method == 'POST' &&
          request.url.path.endsWith(
            '/adopciones/publicaciones/7/solicitudes',
          )) {
        adoptionRequest = request;
        return http.Response(
          '{"success":true,"data":{"id_solicitud":9,"estado":"pendiente"}}',
          201,
          headers: {'content-type': 'application/json'},
        );
      }
      return http.Response(
        '{"success":true,"data":[]}',
        200,
        headers: {'content-type': 'application/json'},
      );
    });
    addTearDown(client.close);
    final api = PetIdApi(client);

    await tester.pumpWidget(
      Provider.value(
        value: api,
        child: ChangeNotifierProvider(
          create: (_) => Session(api),
          child: const MaterialApp(home: Scaffold(body: AdoptionsPage())),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Luna'), findsOneWidget);
    expect(find.text('Refugio Huellitas'), findsOneWidget);
    await tester.tap(find.text('Luna'));
    await tester.pumpAndSettle();

    expect(find.text('Sobre esta mascota'), findsOneWidget);
    await tester.tap(find.text('Quiero adoptar'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byType(TextField),
      'Tenemos un hogar seguro y experiencia con mascotas.',
    );
    await tester.tap(find.text('Enviar solicitud'));
    await tester.pumpAndSettle();

    expect(adoptionRequest, isNotNull);
    expect(jsonDecode(adoptionRequest!.body), {
      'mensaje': 'Tenemos un hogar seguro y experiencia con mascotas.',
    });
    await tester.pump(const Duration(seconds: 5));
    expect(tester.takeException(), isNull);
  });
}
