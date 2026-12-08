import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:petid/api.dart';
import 'package:petid/home.dart';
import 'package:petid/pet_palette.dart';
import 'package:petid/pet_theme.dart';
import 'package:provider/provider.dart';

void main() {
  setUp(() {
    PetTone.dark = false;
    PetTone.notifier.value = false;
  });

  tearDown(() {
    PetTone.dark = false;
    PetTone.notifier.value = false;
  });

  Future<void> openHome(WidgetTester tester, MockClient client) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final api = PetIdApi(client);
    await tester.pumpWidget(
      Provider.value(
        value: api,
        child: ChangeNotifierProvider(
          create: (_) => Session(api),
          child: ValueListenableBuilder<bool>(
            valueListenable: PetTone.notifier,
            // Igual que main.dart: la app se recrea al cambiar de tema.
            builder: (_, dark, _) => MaterialApp(
              key: ValueKey(dark),
              theme: petIdTheme(),
              home: const CitizenHome(name: 'Ana Pérez'),
            ),
          ),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
  }

  http.Response json(String body) =>
      http.Response(body, 200, headers: {'content-type': 'application/json'});

  testWidgets('muestra estados vacíos reales sin datos inventados', (
    tester,
  ) async {
    final client = MockClient((request) async {
      if (request.url.path.endsWith('/mascotas/mias')) {
        return json('{"success":true,"data":{"mascotas":[]}}');
      }
      return json(
        '{"success":true,"data":{"items":[],"paginacion":{"total":0}}}',
      );
    });
    await openHome(tester, client);

    expect(find.text('Ana Pérez'), findsOneWidget);
    expect(find.text('Reportar mascota perdida'), findsOneWidget);
    expect(find.text('Todavía no registras mascotas.'), findsOneWidget);
    expect(find.text('Inicio'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('muestra las mascotas y los avisos sin leer de la API', (
    tester,
  ) async {
    final client = MockClient((request) async {
      if (request.url.path.endsWith('/mascotas/mias')) {
        return json('''
{"success":true,"data":{"mascotas":[
  {"nombre":"Canela","sexo":"Hembra","especie":{"nombre":"Perro"},
   "raza":{"nombre":"Mestizo"},"fotos":[]}
]}}''');
      }
      return json(
        '{"success":true,"data":{"items":[],"paginacion":{"total":2}}}',
      );
    });
    await openHome(tester, client);

    expect(find.text('Canela'), findsOneWidget);
    expect(find.text('Perra · Mestizo'), findsOneWidget);
    expect(find.text('2'), findsOneWidget);

    await tester.tap(find.text('Ver todas'));
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Mis mascotas'), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('permite quitar una notificación de forma permanente', (
    tester,
  ) async {
    var deleted = false;
    final client = MockClient((request) async {
      if (request.url.path.endsWith('/mascotas/mias')) {
        return json('{"success":true,"data":{"mascotas":[]}}');
      }
      if (request.method == 'DELETE' &&
          request.url.path.endsWith('/notificaciones/17')) {
        deleted = true;
        return json('{"success":true}');
      }
      if (request.url.path.endsWith('/notificaciones') &&
          request.url.queryParameters['limite'] == '30') {
        return json('''
{"success":true,"data":{"items":[{
  "id_notificacion":17,
  "tipo":"acceso_veterinaria_solicitado",
  "titulo":"Clínica PetID solicita acceso",
  "mensaje":"Revisa la solicitud de Galaxia.",
  "leida":false,
  "fecha_creacion":"2026-12-07T12:00:00.000Z"
}],"paginacion":{"total":1}}}''');
      }
      return json(
        '{"success":true,"data":{"items":[],"paginacion":{"total":1}}}',
      );
    });
    await openHome(tester, client);

    await tester.tap(find.byIcon(Icons.notifications_none_rounded).first);
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('Clínica PetID solicita acceso'), findsOneWidget);

    await tester.tap(find.byTooltip('Quitar notificación'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));

    expect(deleted, isTrue);
    expect(find.text('Clínica PetID solicita acceso'), findsNothing);
    expect(find.text('Todo al día'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('cambia el tema sin mover ni desmontar el perfil', (
    tester,
  ) async {
    final client = MockClient((request) async {
      if (request.url.path.endsWith('/mascotas/mias')) {
        return json('{"success":true,"data":{"mascotas":[]}}');
      }
      if (request.url.path.endsWith('/notificaciones/ubicacion-alertas')) {
        return json(
          '{"success":true,"data":{"activa":false,"ubicacion":null}}',
        );
      }
      return json(
        '{"success":true,"data":{"items":[],"paginacion":{"total":0}}}',
      );
    });
    await openHome(tester, client);

    await tester.tap(find.byIcon(Icons.person_outline_rounded).last);
    await tester.pump(const Duration(milliseconds: 400));

    final themeSwitch = find.byKey(const Key('profile-theme-switch'));
    await tester.ensureVisible(themeSwitch);
    await tester.pump(const Duration(milliseconds: 100));
    final profileScroll = find
        .ancestor(of: themeSwitch, matching: find.byType(Scrollable))
        .first;
    final before = tester.state<ScrollableState>(profileScroll).position.pixels;

    await tester.tap(themeSwitch);
    await tester.pump(const Duration(milliseconds: 400));
    expect(PetTone.dark, isTrue);
    final darkPosition = tester
        .state<ScrollableState>(
          find
              .ancestor(of: themeSwitch, matching: find.byType(Scrollable))
              .first,
        )
        .position
        .pixels;
    expect(darkPosition, closeTo(before, .1));
    expect(tester.takeException(), isNull);

    await tester.tap(themeSwitch);
    await tester.pump(const Duration(milliseconds: 400));
    expect(PetTone.dark, isFalse);
    final lightPosition = tester
        .state<ScrollableState>(
          find
              .ancestor(of: themeSwitch, matching: find.byType(Scrollable))
              .first,
        )
        .position
        .pixels;
    expect(lightPosition, closeTo(before, .1));
    expect(tester.takeException(), isNull);
  });
}
