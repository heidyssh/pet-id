import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Tema actual de la app. Se lee antes de pintar cualquier pantalla y, al
/// cambiarlo, la interfaz se vuelve a construir completa (ver [PetToneScope]).
class PetTone {
  PetTone._();

  static bool dark = false;
  static final notifier = ValueNotifier<bool>(false);
  static const _storage = FlutterSecureStorage();
  static const _key = 'petid_tema';

  /// Carga la preferencia guardada (claro por defecto).
  static Future<void> load() async {
    try {
      dark = await _storage.read(key: _key) == 'oscuro';
    } catch (_) {
      dark = false;
    }
    notifier.value = dark;
  }

  static Future<void> set(bool value) async {
    if (value == dark) return;
    dark = value;
    notifier.value = value;
    try {
      await _storage.write(key: _key, value: value ? 'oscuro' : 'claro');
    } catch (_) {
      // Sin almacenamiento seguro el cambio dura hasta cerrar la app.
    }
  }
}

/// Color con dos tonos: el claro de siempre y su versión nocturna. Es `const`,
/// así que puede usarse en cualquier sitio donde antes había un `Color(...)`.
class DualColor extends Color {
  // ignore: use_super_parameters
  const DualColor(int light, this._dark) : _light = light, super(light);

  final int _light;
  final int _dark;

  Color get _current => Color(PetTone.dark ? _dark : _light);

  @override
  double get a => _current.a;
  @override
  double get r => _current.r;
  @override
  double get g => _current.g;
  @override
  double get b => _current.b;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      (other is Color && other.toARGB32() == toARGB32());

  @override
  int get hashCode => toARGB32().hashCode;
}

/// Superficie de tarjetas y campos: blanco de día, café oscuro de noche.
const petSurface = DualColor(0xFFFFFFFF, 0xFF251F1B);

/// Naranja de los botones con texto blanco; no cambia con el tema.
const petButtonOrange = Color(0xFFAE4B04);
