import 'dart:io' show Platform;
import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart' as geo;
import 'package:maplibre_gl/maplibre_gl.dart' as ml;

/// Estilo vectorial compartido por todos los mapas de la app.
/// OpenFreeMap sirve teselas vectoriales nítidas sin requerir una API key.
const petMapStyleUrl = 'https://tiles.openfreemap.org/styles/liberty';

/// Los mapas nativos no crean un PlatformView dentro de `flutter test`.
/// Las pruebas de interfaz validan el resto de la pantalla con una superficie
/// neutra y las pruebas en dispositivo ejercitan el mapa real.
bool get isAutomatedFlutterTest =>
    Platform.environment.containsKey('FLUTTER_TEST');

ml.LatLng mapPoint(geo.LatLng point) =>
    ml.LatLng(point.latitude, point.longitude);

geo.LatLng geoPoint(ml.LatLng point) =>
    geo.LatLng(point.latitude, point.longitude);

/// Genera el marcador de PetID a resolución alta para registrarlo como símbolo
/// nativo de MapLibre. Así conservamos la señal con huella sin volver al mapa
/// rasterizado.
Future<Uint8List> petMarkerPng(Color color) async {
  const width = 96.0;
  const height = 120.0;
  final recorder = ui.PictureRecorder();
  final canvas = Canvas(recorder);
  final marker = Path()
    ..moveTo(48, 113)
    ..cubicTo(41, 96, 13, 74, 13, 44)
    ..cubicTo(13, 24, 28, 9, 48, 9)
    ..cubicTo(68, 9, 83, 24, 83, 44)
    ..cubicTo(83, 74, 55, 96, 48, 113)
    ..close();

  canvas.save();
  canvas.translate(0, 3);
  canvas.drawPath(
    marker,
    Paint()
      ..color = const Color(0x44000000)
      ..maskFilter = const ui.MaskFilter.blur(ui.BlurStyle.normal, 5),
  );
  canvas.restore();
  canvas.drawPath(marker, Paint()..color = color);
  canvas.drawPath(
    marker,
    Paint()
      ..color = Colors.white
      ..style = PaintingStyle.stroke
      ..strokeWidth = 4,
  );

  const ink = Color(0xFF263238);
  canvas.drawOval(
    Rect.fromCenter(center: const Offset(48, 55), width: 25, height: 19),
    Paint()..color = ink,
  );
  for (final toe in const [
    Offset(32, 43),
    Offset(42, 35),
    Offset(54, 35),
    Offset(64, 43),
  ]) {
    canvas.drawCircle(toe, 5.5, Paint()..color = ink);
  }

  final image = await recorder.endRecording().toImage(
    width.toInt(),
    height.toInt(),
  );
  final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
  image.dispose();
  if (bytes == null) throw StateError('No se pudo crear el marcador del mapa.');
  return bytes.buffer.asUint8List();
}

/// Aproxima un círculo geográfico con un polígono. A diferencia de un círculo
/// dibujado en píxeles, mantiene el radio real al cambiar el nivel de zoom.
List<List<ml.LatLng>> geographicCircle(
  geo.LatLng center,
  double radiusKm, {
  int vertices = 64,
}) {
  const earthRadiusKm = 6371.0088;
  final angularDistance = radiusKm / earthRadiusKm;
  final latitude = center.latitude * math.pi / 180;
  final longitude = center.longitude * math.pi / 180;
  final points = <ml.LatLng>[];

  for (var index = 0; index <= vertices; index++) {
    final bearing = 2 * math.pi * index / vertices;
    final targetLatitude = math.asin(
      math.sin(latitude) * math.cos(angularDistance) +
          math.cos(latitude) * math.sin(angularDistance) * math.cos(bearing),
    );
    final targetLongitude =
        longitude +
        math.atan2(
          math.sin(bearing) * math.sin(angularDistance) * math.cos(latitude),
          math.cos(angularDistance) -
              math.sin(latitude) * math.sin(targetLatitude),
        );
    points.add(
      ml.LatLng(
        targetLatitude * 180 / math.pi,
        targetLongitude * 180 / math.pi,
      ),
    );
  }
  return [points];
}
