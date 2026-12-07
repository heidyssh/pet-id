import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'pet_palette.dart';
import 'package:http/http.dart' as http;
import 'package:provider/provider.dart';

import 'api.dart';
import 'home.dart';
import 'motion.dart';
import 'pet_theme.dart';
import 'welcome.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await PetTone.load();
  runApp(const PetIdApp());
}

class PetIdApp extends StatefulWidget {
  const PetIdApp({super.key});

  @override
  State<PetIdApp> createState() => _PetIdAppState();
}

class _PetIdAppState extends State<PetIdApp> {
  final _client = http.Client();
  late final _api = PetIdApi(_client);

  @override
  void initState() {
    super.initState();
    // Render empieza a despertar mientras la persona ve la bienvenida y
    // completa sus datos, en vez de esperar hasta que pulse iniciar sesión.
    unawaited(_api.warmUp());
  }

  @override
  void dispose() {
    _client.close();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Provider.value(
      value: _api,
      child: ChangeNotifierProvider(
        create: (_) => Session(_api)..restore(),
        // Al cambiar de tema la interfaz se reconstruye entera con los nuevos
        // colores; la sesión vive arriba y no se pierde.
        child: ValueListenableBuilder<bool>(
          valueListenable: PetTone.notifier,
          builder: (context, dark, _) => AnnotatedRegion<SystemUiOverlayStyle>(
            value: dark
                ? SystemUiOverlayStyle.light
                : SystemUiOverlayStyle.dark,
            child: MaterialApp(
              // La clave es obligatoria: los colores DualColor son `const` y
              // Flutter no vuelve a pintar widgets idénticos. Sin recrear el
              // árbol quedan mezclados tonos claros y oscuros. La pestaña
              // activa se recupera en CitizenHome (_tabAfterThemeChange).
              key: ValueKey(dark),
              title: 'PetID',
              debugShowCheckedModeBanner: false,
              theme: petIdTheme(),
              home: const _Entry(),
            ),
          ),
        ),
      ),
    );
  }
}

class _Entry extends StatelessWidget {
  const _Entry();

  @override
  Widget build(BuildContext context) {
    final session = context.watch<Session>();
    if (session.loading) {
      return const _PetIdBootLoader();
    }
    if (session.user case final user?) {
      final givenName = user['nombre']?.toString().trim() ?? '';
      final familyName = user['apellido']?.toString().trim() ?? '';
      final fullName = [
        givenName,
        familyName,
      ].where((part) => part.isNotEmpty).join(' ');
      return CitizenHome(name: fullName);
    }
    return WelcomeScreen(restoreError: session.restoreError);
  }
}

class _PetIdBootLoader extends StatelessWidget {
  const _PetIdBootLoader();

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Breathing(
              scale: 1.08,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: DualColor(0xFFFFDCC5, 0xFF36261B),
                  shape: BoxShape.circle,
                ),
                child: SizedBox.square(
                  dimension: 82,
                  child: Icon(
                    Icons.pets_rounded,
                    color: petDarkOrange,
                    size: 38,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'PetID',
              style: TextStyle(
                color: petInk,
                fontSize: 24,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(height: 7),
            const Text(
              'Preparando todo para ti',
              style: TextStyle(
                color: DualColor(0xFF5D686C, 0xFFB9ADA5),
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 18),
            ClipRRect(
              borderRadius: BorderRadius.circular(99),
              child: const SizedBox(
                width: 150,
                child: LinearProgressIndicator(
                  minHeight: 5,
                  color: petOrange,
                  backgroundColor: DualColor(0xFFFDE1D1, 0xFF35302B),
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
