import 'dart:async';

import 'package:flutter/material.dart';

import 'pet_palette.dart';
import 'package:flutter/services.dart';
import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import 'account_layout.dart';
import 'adoptions.dart';
import 'api.dart';
import 'entry_forms.dart';
import 'lost_report.dart';
import 'motion.dart';
import 'nearby_map.dart';
import 'pet_detail.dart';
import 'pet_registration.dart';
import 'welcome.dart';

const _pink = Color(0xFFFF6B98);
const _pinkDark = Color(0xFFD93A6E);
const _peach = DualColor(0xFFFDE1D1, 0xFF35302B);
const _yellow = DualColor(0xFFFFE08A, 0xFF332C1D);
const _mint = DualColor(0xFFBDEFD8, 0xFF1C2E28);
// De noche el icono toma el color y el fondo queda discreto.
const _yellowIcon = DualColor(0xFF293234, 0xFFFFD27A);
const _mintIcon = DualColor(0xFF293234, 0xFF7DE8C4);
const _lilac = DualColor(0xFFE7DDFB, 0xFF211932);
const _purple = Color(0xFF7B5CC4);
const _muted = Color(0xFF8A9497);

/// Pantalla principal del ciudadano, con la barra inferior de navegación.
class CitizenHome extends StatefulWidget {
  const CitizenHome({super.key, required this.name});
  final String name;

  @override
  State<CitizenHome> createState() => _CitizenHomeState();
}

class _CitizenHomeState extends State<CitizenHome> {
  /// Pestaña a recuperar cuando la app se recrea al cambiar de tema.
  static int? _tabAfterThemeChange;

  int _tab = _takeTabAfterThemeChange();

  static int _takeTabAfterThemeChange() {
    final tab = _tabAfterThemeChange ?? 0;
    _tabAfterThemeChange = null;
    return tab;
  }
  List<Map<String, dynamic>> _pets = const [];
  bool _petsLoading = true;
  String? _petsError;
  int _unread = 0;
  List<Map<String, dynamic>> _nearby = const [];
  _NearbyState _nearbyState = _NearbyState.loading;

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  Future<void> _refresh() => Future.wait([
    _loadPets(),
    _loadUnread(),
    _loadNearby(askPermission: false),
  ]);

  Future<void> _loadPets() async {
    setState(() {
      _petsLoading = true;
      _petsError = null;
    });
    try {
      final session = context.read<Session>();
      final first = (await session.authRequest(
        'GET',
        '/mascotas/mias?pagina=1&limite=50',
      ))['data'];
      final pets = [..._list(first['mascotas'])];
      final totalPages =
          (first['paginacion']?['total_paginas'] as num?)?.toInt() ?? 1;
      for (var page = 2; page <= totalPages; page++) {
        final data = (await session.authRequest(
          'GET',
          '/mascotas/mias?pagina=$page&limite=50',
        ))['data'];
        pets.addAll(_list(data['mascotas']));
      }
      if (!mounted) return;
      setState(() => _pets = pets);
    } catch (_) {
      if (mounted) setState(() => _petsError = 'No se pudieron cargar.');
    } finally {
      if (mounted) setState(() => _petsLoading = false);
    }
  }

  Future<void> _loadUnread() async {
    try {
      final data = (await context.read<Session>().authRequest(
        'GET',
        '/notificaciones?solo_no_leidas=true&limite=1',
      ))['data'];
      if (!mounted) return;
      setState(
        () => _unread = (data['paginacion']?['total'] as num?)?.toInt() ?? 0,
      );
    } catch (_) {
      // El número de avisos es secundario: si falla, no se muestra.
    }
  }

  Future<void> _loadNearby({required bool askPermission}) async {
    setState(() => _nearbyState = _NearbyState.loading);
    try {
      if (!await Geolocator.isLocationServiceEnabled()) {
        if (mounted) setState(() => _nearbyState = _NearbyState.noLocation);
        return;
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied && askPermission) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        if (mounted) setState(() => _nearbyState = _NearbyState.noLocation);
        return;
      }
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.medium,
          timeLimit: Duration(seconds: 15),
        ),
      );
      if (!mounted) return;
      final data = (await context.read<PetIdApi>().request(
        'GET',
        '/extravios/cercanos?latitud=${position.latitude}'
            '&longitud=${position.longitude}&radio_km=10&limite=5',
      ))['data'];
      if (!mounted) return;
      setState(() {
        _nearby = _list(data['items']);
        _nearbyState = _NearbyState.ready;
      });
    } catch (_) {
      if (mounted) setState(() => _nearbyState = _NearbyState.error);
    }
  }

  Future<void> _openSighting() async {
    final created = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(
        builder: (_) =>
            const SightingForm(signedIn: true, startWithCamera: true),
      ),
    );
    if (created == true && mounted) unawaited(_refresh());
  }

  Future<void> _openPet(Map<String, dynamic> pet) async {
    await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(builder: (_) => PetDetailPage(initialPet: pet)),
    );
    if (mounted) unawaited(_loadPets());
  }

  Future<void> _openPetRegistration() async {
    final created = await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(builder: (_) => const PetRegistrationPage()),
    );
    if (created == true && mounted) unawaited(_loadPets());
  }

  Future<void> _openLostPetReport() async {
    if (_petsLoading) await _loadPets();
    if (!mounted) return;
    final available = _pets.where((pet) => pet['estado'] != 'perdido').toList();
    if (available.isEmpty) {
      showPetToast(
        context,
        _pets.isEmpty
            ? 'Primero registra una mascota para poder reportarla.'
            : 'Todas tus mascotas ya tienen una alerta activa.',
        type: PetToastType.warning,
      );
      return;
    }

    Map<String, dynamic>? selected;
    if (available.length == 1) {
      selected = available.first;
    } else {
      selected = await showModalBottomSheet<Map<String, dynamic>>(
        context: context,
        useRootNavigator: true,
        useSafeArea: true,
        isScrollControlled: true,
        backgroundColor: petCream,
        showDragHandle: true,
        shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
        ),
        builder: (sheetContext) => FractionallySizedBox(
          heightFactor: .72,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 22),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  '¿Qué mascota se perdió?',
                  style: TextStyle(
                    color: petInk,
                    fontSize: 23,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Selecciona la mascota para crear la alerta.',
                  style: TextStyle(color: accountMuted),
                ),
                const SizedBox(height: 15),
                Expanded(
                  child: ListView.separated(
                    physics: const BouncingScrollPhysics(),
                    itemCount: available.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 9),
                    itemBuilder: (_, index) {
                      final pet = available[index];
                      return ListTile(
                        onTap: () => Navigator.of(sheetContext).pop(pet),
                        tileColor: petSurface,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(18),
                          side: const BorderSide(color: accountBorder),
                        ),
                        leading: Container(
                          width: 46,
                          height: 46,
                          decoration: BoxDecoration(
                            color: _peach,
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: const Icon(
                            Icons.pets_rounded,
                            color: petDarkOrange,
                          ),
                        ),
                        title: Text(
                          '${pet['nombre'] ?? 'Mascota'}',
                          style: const TextStyle(
                            color: petInk,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        subtitle: Text(_speciesLabel(pet)),
                        trailing: const Icon(Icons.chevron_right_rounded),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }
    if (selected == null || !mounted) return;
    final pet = selected;
    final created = await Navigator.of(
      context,
    ).push<bool>(MaterialPageRoute(builder: (_) => LostReportPage(pet: pet)));
    if (created == true && mounted) {
      showPetToast(
        context,
        'Alerta de ${pet['nombre']} enviada a tu zona.',
        type: PetToastType.success,
      );
      unawaited(_refresh());
    }
  }

  Future<void> _openNotifications() async {
    await showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      useSafeArea: true,
      isScrollControlled: true,
      backgroundColor: petCream,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => const _NotificationsSheet(),
    );
    if (mounted) unawaited(_loadUnread());
  }

  @override
  Widget build(BuildContext context) {
    final sessionUserId = context.watch<Session>().user?['id_usuario'];
    final pages = [
      _homePage(),
      NearbyMapPage(
        key: ValueKey('nearby-$sessionUserId'),
        ownPetIds: _pets.map((pet) => '${pet['id_mascota']}').toSet(),
        ownPetsLoaded: !_petsLoading && _petsError == null,
        onOpenOwnPet: _openPet,
      ),
      const AdoptionsPage(),
      _petsPage(),
      _ProfilePage(
        pets: _pets,
        petsLoading: _petsLoading,
        onOpenPet: _openPet,
        onAddPet: _openPetRegistration,
        onViewPets: () => setState(() => _tab = 3),
      ),
    ];
    return Scaffold(
      backgroundColor: petCream,
      body: SafeArea(
        // Al cambiar de pestaña, la nueva aparece con un fundido suave.
        child: TweenAnimationBuilder<double>(
          key: ValueKey(_tab),
          tween: Tween(begin: 0, end: 1),
          duration: reduceMotion(context)
              ? Duration.zero
              : const Duration(milliseconds: 320),
          curve: Curves.easeOutCubic,
          child: IndexedStack(index: _tab, children: pages),
          builder: (_, value, child) => Opacity(
            opacity: value,
            child: Transform.translate(
              offset: Offset(0, (1 - value) * 14),
              child: child,
            ),
          ),
        ),
      ),
      bottomNavigationBar: _BottomBar(
        index: _tab,
        onTap: (index) => setState(() => _tab = index),
      ),
    );
  }

  Widget _homePage() => RefreshIndicator(
    color: petOrange,
    onRefresh: _refresh,
    child: ListView(
      physics: const AlwaysScrollableScrollPhysics(
        parent: BouncingScrollPhysics(),
      ),
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
      children: [
        Reveal(child: _header()),
        const SizedBox(height: 22),
        Reveal(order: 1, child: _LostPetCard(onTap: _openLostPetReport)),
        const SizedBox(height: 14),
        Reveal(
          order: 2,
          child: Row(
            children: [
              Expanded(
                child: _ActionCard(
                  color: _yellow,
                  iconColor: _yellowIcon,
                  icon: Icons.photo_camera_outlined,
                  label: 'Encontré una mascota',
                  onTap: _openSighting,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: _ActionCard(
                  color: _mint,
                  iconColor: _mintIcon,
                  icon: Icons.add_rounded,
                  label: 'Registrar mascota',
                  onTap: _openPetRegistration,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 26),
        Reveal(
          order: 3,
          child: _SectionTitle(
            'Mis mascotas',
            action: 'Ver todas',
            onAction: () => setState(() => _tab = 3),
          ),
        ),
        const SizedBox(height: 12),
        Reveal(order: 4, child: _swap(_petsPreview())),
        const SizedBox(height: 26),
        Reveal(
          order: 5,
          child: _SectionTitle(
            'Perdidos cerca de ti',
            action: 'Ver mapa',
            onAction: () => setState(() => _tab = 1),
          ),
        ),
        const SizedBox(height: 12),
        Reveal(order: 6, child: _swap(_nearbySection())),
      ],
    ),
  );

  /// Cambia con un fundido entre "cargando", "vacío" y los datos.
  Widget _swap(Widget child) => AnimatedSwitcher(
    duration: const Duration(milliseconds: 350),
    switchInCurve: Curves.easeOutCubic,
    switchOutCurve: Curves.easeInCubic,
    layoutBuilder: (current, previous) => Stack(
      alignment: Alignment.topCenter,
      children: [...previous, ?current],
    ),
    child: KeyedSubtree(key: ValueKey(child.runtimeType), child: child),
  );

  Widget _header() {
    final currentUser = context.watch<Session>().user ?? const {};
    final currentName = [
      currentUser['nombre'],
      currentUser['apellido'],
    ].whereType<String>().where((value) => value.isNotEmpty).join(' ');
    final hour = DateTime.now().hour;
    final greeting = hour < 12
        ? 'Buenos días,'
        : hour < 19
        ? 'Buenas tardes,'
        : 'Buenas noches,';
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    greeting,
                    style: const TextStyle(color: _muted, fontSize: 15),
                  ),
                  const SizedBox(width: 6),
                  const Wiggle(
                    angle: 0.45,
                    every: Duration(milliseconds: 4000),
                    child: Icon(Icons.pets_rounded, color: petOrange, size: 17),
                  ),
                ],
              ),
              const SizedBox(height: 2),
              Text(
                currentName.isEmpty
                    ? (widget.name.isEmpty ? 'Bienvenido' : widget.name)
                    : currentName,
                style: const TextStyle(
                  color: petInk,
                  fontSize: 28,
                  fontWeight: FontWeight.w900,
                  height: 1.15,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(width: 12),
        _BellButton(count: _unread, onTap: _openNotifications),
      ],
    );
  }

  Widget _petsPreview() {
    if (_petsLoading && _pets.isEmpty) return const _LoadingCard();
    if (_petsError != null && _pets.isEmpty) {
      return _MessageCard(
        text: _petsError!,
        action: 'Reintentar',
        onAction: _loadPets,
      );
    }
    if (_pets.isEmpty) {
      return _MessageCard(
        text: 'Todavía no registras mascotas.',
        action: 'Registrar',
        onAction: _openPetRegistration,
      );
    }
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < 2; i++) ...[
          if (i > 0) const SizedBox(width: 14),
          Expanded(
            child: i < _pets.length
                ? Reveal(
                    order: i,
                    child: _PetCard(
                      pet: _pets[i],
                      index: i,
                      onTap: () => _openPet(_pets[i]),
                    ),
                  )
                : const SizedBox.shrink(),
          ),
        ],
      ],
    );
  }

  Widget _nearbySection() => switch (_nearbyState) {
    _NearbyState.loading => const _LoadingCard(),
    _NearbyState.noLocation => _MessageCard(
      text: 'Activa tu ubicación para ver mascotas perdidas cerca de ti.',
      action: 'Activar',
      onAction: () => _loadNearby(askPermission: true),
    ),
    _NearbyState.error => _MessageCard(
      text: 'No se pudieron cargar los reportes cercanos.',
      action: 'Reintentar',
      onAction: () => _loadNearby(askPermission: false),
    ),
    _NearbyState.ready when _nearby.isEmpty => const _MessageCard(
      text: 'No hay mascotas perdidas reportadas cerca de ti.',
    ),
    _NearbyState.ready => Column(
      children: [
        for (var i = 0; i < _nearby.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Reveal(
              order: i,
              child: _NearbyCard(item: _nearby[i]),
            ),
          ),
      ],
    ),
  };

  Widget _petsPage() => RefreshIndicator(
    color: petOrange,
    onRefresh: _loadPets,
    child: ListView(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 24),
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Mis mascotas',
                style: TextStyle(
                  color: petInk,
                  fontSize: 26,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
            FilledButton.icon(
              onPressed: _openPetRegistration,
              icon: const Icon(Icons.add_rounded),
              label: const Text('Registrar'),
              style: FilledButton.styleFrom(
                backgroundColor: petButtonOrange,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        const Text(
          'Consulta sus fichas, vacunas y alertas.',
          style: TextStyle(color: accountMuted),
        ),
        const SizedBox(height: 18),
        if (_petsLoading && _pets.isEmpty)
          const _LoadingCard()
        else if (_pets.isEmpty)
          _MessageCard(
            text: _petsError ?? 'Todavía no registras mascotas.',
            action: _petsError == null ? 'Registrar' : 'Reintentar',
            onAction: _petsError == null ? _openPetRegistration : _loadPets,
          )
        else
          Column(
            children: [
              for (var i = 0; i < _pets.length; i++) ...[
                Reveal(
                  order: i,
                  child: _PetListCard(
                    pet: _pets[i],
                    index: i,
                    onTap: () => _openPet(_pets[i]),
                  ),
                ),
                if (i != _pets.length - 1) const SizedBox(height: 12),
              ],
            ],
          ),
      ],
    ),
  );
}

enum _NearbyState { loading, noLocation, error, ready }

List<Map<String, dynamic>> _list(Object? value) => value is List
    ? value.whereType<Map>().map(Map<String, dynamic>.from).toList()
    : const [];

String? _photoOf(Map<String, dynamic> pet) {
  final photos = _list(pet['fotos']);
  if (photos.isEmpty) return null;
  final main = photos.firstWhere(
    (photo) => photo['es_principal'] == true,
    orElse: () => photos.first,
  );
  return (main['url_recorte'] ?? main['url_original']) as String?;
}

String _speciesLabel(Map<String, dynamic> pet) {
  final species = (pet['especie']?['nombre'] as String?) ?? '';
  final sex = (pet['sexo'] as String?)?.toLowerCase() ?? '';
  final female = sex.startsWith('h') || sex.startsWith('f');
  final label = switch ((species, female)) {
    ('Perro', true) => 'Perra',
    ('Gato', true) => 'Gata',
    _ => species,
  };
  final breed = pet['raza']?['nombre'] as String?;
  return [
    label,
    breed,
  ].whereType<String>().where((s) => s.isNotEmpty).join(' · ');
}

String _distance(Object? km) {
  final value = double.tryParse('$km');
  if (value == null) return '';
  if (value < 1) return 'a ${(value * 1000).round()} m';
  return 'a ${value.toStringAsFixed(1)} km';
}

String _ago(Object? date) {
  final parsed = DateTime.tryParse('$date');
  if (parsed == null) return '';
  final diff = DateTime.now().difference(parsed.toLocal());
  if (diff.inMinutes < 1) return 'Ahora';
  if (diff.inHours < 1) return 'Hace ${diff.inMinutes} min';
  if (diff.inDays < 1) return 'Hace ${diff.inHours} h';
  return 'Hace ${diff.inDays} d';
}

/// Reportado en las últimas 24 horas.
bool _isRecent(Object? date) {
  final parsed = DateTime.tryParse('$date');
  return parsed != null &&
      DateTime.now().difference(parsed.toLocal()) < const Duration(days: 1);
}

BoxDecoration _cardDecoration({
  Color color = petSurface,
  Color edge = _peach,
}) => BoxDecoration(
  color: color,
  borderRadius: BorderRadius.circular(22),
  border: Border.all(color: edge),
  boxShadow: const [
    BoxShadow(color: Color(0x100F2F2C), blurRadius: 16, offset: Offset(0, 6)),
  ],
);

BoxDecoration _profileSurface({Color color = petSurface}) => BoxDecoration(
  color: color,
  borderRadius: BorderRadius.circular(20),
  border: Border.all(color: const DualColor(0xFFEFE5E0, 0xFF35302B)),
);

class _BellButton extends StatelessWidget {
  const _BellButton({required this.count, required this.onTap});
  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: count > 0 ? 'Notificaciones, $count sin leer' : 'Notificaciones',
    child: GestureDetector(
      onTap: () {
        HapticFeedback.selectionClick();
        onTap();
      },
      child: Pressable(
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Container(
              width: 52,
              height: 52,
              decoration: _cardDecoration(),
              // La campana se mueve sola si hay avisos sin leer.
              child: Wiggle(
                active: count > 0,
                child: const Icon(
                  Icons.notifications_none_rounded,
                  color: petInk,
                ),
              ),
            ),
            Positioned(
              right: -4,
              top: -4,
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 300),
                transitionBuilder: (child, animation) => ScaleTransition(
                  scale: CurvedAnimation(
                    parent: animation,
                    curve: Curves.elasticOut,
                    reverseCurve: Curves.easeIn,
                  ),
                  child: child,
                ),
                child: count <= 0
                    ? const SizedBox.shrink()
                    : Container(
                        key: ValueKey(count),
                        constraints: const BoxConstraints(
                          minWidth: 22,
                          minHeight: 22,
                        ),
                        padding: const EdgeInsets.symmetric(horizontal: 5),
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: _pink,
                          borderRadius: BorderRadius.circular(11),
                          border: Border.all(color: petCream, width: 2),
                        ),
                        child: Text(
                          count > 9 ? '9+' : '$count',
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _LostPetCard extends StatelessWidget {
  const _LostPetCard({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Pressable(
    child: Sheen(
      radius: 26,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () {
            HapticFeedback.lightImpact();
            onTap();
          },
          borderRadius: BorderRadius.circular(26),
          splashColor: Colors.white24,
          child: Ink(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              // De noche, un rosa más profundo y sin sombra: el neón y la
              // sombra rosada se veían sucios sobre el fondo oscuro.
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: PetTone.dark
                    ? const [Color(0xFFC9466F), Color(0xFFA8335A)]
                    : const [Color(0xFFFF7BA4), _pink],
              ),
              borderRadius: BorderRadius.circular(26),
              boxShadow: PetTone.dark
                  ? null
                  : const [
                      BoxShadow(
                        color: Color(0x33D93A6E),
                        blurRadius: 18,
                        offset: Offset(0, 8),
                      ),
                    ],
            ),
            child: Row(
              children: [
                Container(
                  width: 58,
                  height: 58,
                  decoration: BoxDecoration(
                    color: PetTone.dark
                        ? const Color(0x2EFFFFFF)
                        : Colors.white,
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: Breathing(
                    child: Icon(
                      Icons.warning_amber_rounded,
                      color: PetTone.dark ? Colors.white : _pinkDark,
                      size: 32,
                    ),
                  ),
                ),
                const SizedBox(width: 16),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Reportar mascota perdida',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 18,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'Avisamos a los vecinos de tu zona',
                        style: TextStyle(color: Colors.white, fontSize: 14),
                      ),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right_rounded, color: Colors.white),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

class _ActionCard extends StatelessWidget {
  const _ActionCard({
    required this.color,
    required this.iconColor,
    required this.icon,
    required this.label,
    required this.onTap,
  });
  final Color color;
  final Color iconColor;
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Pressable(
    child: Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: () {
          HapticFeedback.lightImpact();
          onTap();
        },
        borderRadius: BorderRadius.circular(22),
        splashColor: color.withValues(alpha: 0.5),
        child: Ink(
          padding: const EdgeInsets.all(16),
          decoration: _cardDecoration(),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: color,
                  borderRadius: BorderRadius.circular(15),
                ),
                child: Icon(icon, color: iconColor, size: 26),
              ),
              const SizedBox(height: 14),
              Text(
                label,
                style: const TextStyle(
                  color: petInk,
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  height: 1.2,
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _SectionTitle extends StatelessWidget {
  const _SectionTitle(
    this.title, {
    required this.action,
    required this.onAction,
  });
  final String title;
  final String action;
  final VoidCallback onAction;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Text(
          title,
          style: const TextStyle(
            color: petInk,
            fontSize: 19,
            fontWeight: FontWeight.w900,
          ),
        ),
      ),
      TextButton(
        onPressed: onAction,
        style: TextButton.styleFrom(
          foregroundColor: petDarkOrange,
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
          minimumSize: const Size(0, 38),
          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          shape: const StadiumBorder(),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(action, style: const TextStyle(fontWeight: FontWeight.w800)),
            const SizedBox(width: 2),
            const Icon(Icons.chevron_right_rounded, size: 19),
          ],
        ),
      ),
    ],
  );
}

class _PetListCard extends StatelessWidget {
  const _PetListCard({
    required this.pet,
    required this.index,
    required this.onTap,
  });
  final Map<String, dynamic> pet;
  final int index;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final (background, foreground) = index.isEven
        ? (_peach, petOrange)
        : (_lilac, _purple);
    final photo = context.read<PetIdApi>().imageUrl(_photoOf(pet));
    final lost = pet['estado'] == 'perdido';
    return Pressable(
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(24),
          child: Ink(
            padding: const EdgeInsets.all(13),
            decoration: _cardDecoration(),
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(18),
                  child: SizedBox.square(
                    dimension: 82,
                    child: ColoredBox(
                      color: background,
                      child: photo == null
                          ? Icon(
                              Icons.pets_rounded,
                              color: foreground,
                              size: 35,
                            )
                          : Image.network(
                              photo,
                              fit: BoxFit.cover,
                              errorBuilder: (_, _, _) => Icon(
                                Icons.pets_rounded,
                                color: foreground,
                                size: 35,
                              ),
                            ),
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${pet['nombre'] ?? 'Mascota'}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: petInk,
                          fontSize: 19,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        _speciesLabel(pet),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: accountMuted),
                      ),
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: lost
                              ? const DualColor(0xFFFFE3EC, 0xFF2F181F)
                              : const DualColor(0xFFDDF5EE, 0xFF1A332C),
                          borderRadius: BorderRadius.circular(99),
                        ),
                        child: Text(
                          lost ? 'Perdida' : 'En casa',
                          style: TextStyle(
                            color: lost
                                ? const DualColor(0xFFB71952, 0xFFEE81A8)
                                : const DualColor(0xFF08735F, 0xFF79F6DE),
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right_rounded, color: accountMuted),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _PetCard extends StatelessWidget {
  const _PetCard({required this.pet, required this.index, required this.onTap});
  final Map<String, dynamic> pet;
  final int index;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final (background, foreground) = index.isEven
        ? (_peach, petOrange)
        : (_lilac, _purple);
    final photo = context.read<PetIdApi>().imageUrl(_photoOf(pet));
    return Pressable(
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(22),
          child: Ink(
            padding: const EdgeInsets.all(14),
            decoration: _cardDecoration(),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(16),
                  child: Container(
                    width: 56,
                    height: 56,
                    color: background,
                    child: photo == null
                        ? Icon(Icons.pets_rounded, color: foreground, size: 28)
                        : Image.network(
                            photo,
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => Icon(
                              Icons.pets_rounded,
                              color: foreground,
                              size: 28,
                            ),
                          ),
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  '${pet['nombre'] ?? ''}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: petInk,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  _speciesLabel(pet),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: accountMuted, fontSize: 13),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _NearbyCard extends StatelessWidget {
  const _NearbyCard({required this.item});
  final Map<String, dynamic> item;

  @override
  Widget build(BuildContext context) {
    final photo = context.read<PetIdApi>().imageUrl(item['foto']);
    final title = [
      item['nombre_mascota'],
      item['raza'] ?? item['especie'],
    ].whereType<String>().where((s) => s.isNotEmpty).join(' · ');
    final place = [
      item['referencia_lugar'],
      _distance(item['distancia_km']),
    ].whereType<String>().where((s) => s.isNotEmpty).join(' · ');
    final ago = _ago(item['fecha_reporte']);
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: _cardDecoration(),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: SizedBox(
              width: 72,
              height: 72,
              child: photo == null
                  ? const _PhotoPlaceholder()
                  : Image.network(
                      photo,
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) => const _PhotoPlaceholder(),
                    ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: petInk,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  place,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: accountMuted, fontSize: 13),
                ),
                if (ago.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: const DualColor(0xFFFFE3EC, 0xFF2F181F),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (_isRecent(item['fecha_reporte'])) ...[
                          const PulseDot(color: _pinkDark),
                          const SizedBox(width: 4),
                        ],
                        Text(
                          ago,
                          style: const TextStyle(
                            color: _pinkDark,
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PhotoPlaceholder extends StatelessWidget {
  const _PhotoPlaceholder();

  @override
  Widget build(BuildContext context) => CustomPaint(
    painter: _DashedBorder(),
    child: const Center(
      child: Text(
        'Foto',
        style: TextStyle(
          color: _muted,
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
      ),
    ),
  );
}

class _DashedBorder extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFFF5C4A6)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    final path = Path()
      ..addRRect(
        RRect.fromRectAndRadius(
          Offset.zero & size,
          const Radius.circular(16),
        ).deflate(1),
      );
    for (final metric in path.computeMetrics()) {
      for (var d = 0.0; d < metric.length; d += 10) {
        canvas.drawPath(metric.extractPath(d, d + 5), paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _LoadingCard extends StatelessWidget {
  const _LoadingCard();

  @override
  Widget build(BuildContext context) {
    Widget bar(double width, double height) => Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: petSurface,
        borderRadius: BorderRadius.circular(8),
      ),
    );
    return Semantics(
      label: 'Cargando',
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: _cardDecoration(),
        child: Shimmer(
          child: Row(
            children: [
              Container(
                width: 72,
                height: 72,
                decoration: BoxDecoration(
                  color: petSurface,
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    bar(140, 14),
                    const SizedBox(height: 10),
                    bar(double.infinity, 11),
                    const SizedBox(height: 8),
                    bar(70, 18),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MessageCard extends StatelessWidget {
  const _MessageCard({required this.text, this.action, this.onAction});
  final String text;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(16),
    decoration: _cardDecoration(),
    child: Row(
      children: [
        Expanded(
          child: Text(
            text,
            style: const TextStyle(color: accountMuted, fontSize: 14),
          ),
        ),
        if (action != null)
          TextButton(
            onPressed: onAction,
            style: TextButton.styleFrom(foregroundColor: petDarkOrange),
            child: Text(
              action!,
              style: const TextStyle(fontWeight: FontWeight.w800),
            ),
          ),
      ],
    ),
  );
}

class _BottomBar extends StatelessWidget {
  const _BottomBar({required this.index, required this.onTap});
  final int index;
  final ValueChanged<int> onTap;

  static const _items = [
    (Icons.home_rounded, 'Inicio'),
    (Icons.location_on_outlined, 'Mapa'),
    (Icons.favorite_outline_rounded, 'Adoptar'),
    (Icons.pets_rounded, 'Mascotas'),
    (Icons.person_outline_rounded, 'Perfil'),
  ];

  @override
  Widget build(BuildContext context) => Container(
    decoration: const BoxDecoration(
      color: petSurface,
      border: Border(top: BorderSide(color: _peach, width: 2)),
    ),
    child: SafeArea(
      top: false,
      child: SizedBox(
        height: 68,
        child: Row(
          children: [
            for (var i = 0; i < _items.length; i++)
              Expanded(
                child: Semantics(
                  selected: i == index,
                  button: true,
                  child: InkWell(
                    onTap: () {
                      if (i != index) HapticFeedback.selectionClick();
                      onTap(i);
                    },
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        // Una píldora durazno se desliza a la pestaña activa.
                        AnimatedContainer(
                          duration: const Duration(milliseconds: 280),
                          curve: Curves.easeOutBack,
                          padding: EdgeInsets.symmetric(
                            horizontal: i == index ? 18 : 10,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: i == index ? _peach : Colors.transparent,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: AnimatedScale(
                            scale: i == index ? 1.12 : 1,
                            duration: const Duration(milliseconds: 280),
                            curve: Curves.easeOutBack,
                            child: Icon(
                              _items[i].$1,
                              color: i == index ? petOrange : _muted,
                              size: 24,
                            ),
                          ),
                        ),
                        const SizedBox(height: 3),
                        AnimatedDefaultTextStyle(
                          duration: const Duration(milliseconds: 200),
                          style: TextStyle(
                            color: i == index ? petOrange : _muted,
                            fontSize: 12,
                            fontWeight: i == index
                                ? FontWeight.w800
                                : FontWeight.w600,
                          ),
                          child: Text(_items[i].$2),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}

class _ProfilePage extends StatefulWidget {
  const _ProfilePage({
    required this.pets,
    required this.petsLoading,
    required this.onOpenPet,
    required this.onAddPet,
    required this.onViewPets,
  });
  final List<Map<String, dynamic>> pets;
  final bool petsLoading;
  final ValueChanged<Map<String, dynamic>> onOpenPet;
  final VoidCallback onAddPet;
  final VoidCallback onViewPets;

  @override
  State<_ProfilePage> createState() => _ProfilePageState();
}

class _ProfilePageState extends State<_ProfilePage> {
  /// Posición del perfil a recuperar cuando la app se recrea al cambiar de
  /// tema, para que el interruptor siga bajo el dedo.
  static double? _offsetAfterThemeChange;

  final _scroll = ScrollController();
  bool _loggingOut = false;
  bool _loading = true;
  bool _locationBusy = false;
  bool _alertsEnabled = false;
  int _reports = 0;
  int _sightings = 0;
  double _radiusKm = 2;
  String _locationLabel = 'Sin ubicación configurada';
  String? _error;

  @override
  void initState() {
    super.initState();
    _restoreOffsetAfterThemeChange();
    _load();
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  /// Lleva el perfil a donde estaba antes de recrear la app por el cambio
  /// de tema. Reintenta en cada frame mientras el contenido aún no es tan
  /// alto como para alcanzar esa posición (los datos llegan de la API).
  void _restoreOffsetAfterThemeChange([int attempt = 0]) {
    final offset = _offsetAfterThemeChange;
    if (offset == null || !mounted) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _offsetAfterThemeChange == null) return;
      if (!_scroll.hasClients) {
        if (attempt < 60) _restoreOffsetAfterThemeChange(attempt + 1);
        return;
      }
      final max = _scroll.position.maxScrollExtent;
      if (max < offset && attempt < 60) {
        _scroll.jumpTo(max);
        _restoreOffsetAfterThemeChange(attempt + 1);
        WidgetsBinding.instance.scheduleFrame();
        return;
      }
      _offsetAfterThemeChange = null;
      _scroll.jumpTo(offset.clamp(0, max));
    });
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final session = context.read<Session>();
      final responses = await Future.wait([
        session.authRequest('GET', '/extravios/mios?limite=1'),
        session.authRequest('GET', '/avistamientos/mios?limite=1'),
        session.authRequest('GET', '/notificaciones/ubicacion-alertas'),
      ]);
      if (!mounted) return;
      final reports = responses[0]['data'] as Map;
      final sightings = responses[1]['data'] as Map;
      final location = responses[2]['data'] as Map;
      final point = location['ubicacion'] as Map?;
      setState(() {
        _reports = (reports['paginacion']?['total'] as num?)?.toInt() ?? 0;
        _sightings = (sightings['paginacion']?['total'] as num?)?.toInt() ?? 0;
        _alertsEnabled = location['activa'] == true;
        _radiusKm = (location['radio_km'] as num?)?.toDouble() ?? 2;
        _locationLabel = point == null
            ? 'Sin ubicación configurada'
            : 'Ubicación guardada · radio ${_radiusKm.toStringAsFixed(0)} km';
      });
      if (point != null) await _resolveLocation(point);
    } catch (_) {
      if (mounted) setState(() => _error = 'No pudimos actualizar tu perfil.');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resolveLocation(Map point) async {
    try {
      final lat = point['latitud'];
      final lon = point['longitud'];
      final data =
          (await context.read<PetIdApi>().request(
                'GET',
                '/mapas/geocodificar-reversa?latitud=$lat&longitud=$lon',
              ))['data']
              as Map?;
      final items = _list(data?['items']);
      if (mounted && items.isNotEmpty) {
        setState(() => _locationLabel = '${items.first['direccion']}');
      }
    } catch (_) {
      // La suscripción sigue activa aunque no haya nombre para la dirección.
    }
  }

  Future<void> _setAlerts(bool enabled) async {
    if (_locationBusy) return;
    setState(() => _locationBusy = true);
    try {
      final session = context.read<Session>();
      if (!enabled) {
        await session.authRequest(
          'DELETE',
          '/notificaciones/ubicacion-alertas',
        );
        if (mounted) {
          setState(() {
            _alertsEnabled = false;
            _locationLabel = 'Alertas de ubicación desactivadas';
          });
        }
        return;
      }
      if (!await Geolocator.isLocationServiceEnabled()) {
        throw const ApiError('Activa la ubicación del celular.');
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        throw const ApiError('Permite la ubicación para activar las alertas.');
      }
      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 15),
        ),
      );
      await session.authRequest(
        'PUT',
        '/notificaciones/ubicacion-alertas',
        body: {
          'ubicacion': {
            'latitud': position.latitude,
            'longitud': position.longitude,
          },
          'radio_km': _radiusKm,
        },
      );
      if (!mounted) return;
      setState(() {
        _alertsEnabled = true;
        _locationLabel =
            'Ubicación guardada · radio ${_radiusKm.toStringAsFixed(0)} km';
      });
      await _resolveLocation({
        'latitud': position.latitude,
        'longitud': position.longitude,
      });
      if (mounted) {
        showPetToast(
          context,
          'Alertas de tu zona actualizadas.',
          type: PetToastType.success,
        );
      }
    } on ApiError catch (error) {
      if (mounted) {
        showPetToast(context, error.message, type: PetToastType.warning);
      }
    } catch (_) {
      if (mounted) {
        showPetToast(
          context,
          'No pudimos obtener tu ubicación.',
          type: PetToastType.error,
        );
      }
    } finally {
      if (mounted) setState(() => _locationBusy = false);
    }
  }

  Future<void> _editProfile() async {
    final updated = await showModalBottomSheet<bool>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (_) => const _EditProfileSheet(),
    );
    if (updated == true && mounted) {
      showPetToast(context, 'Perfil actualizado.', type: PetToastType.success);
    }
  }

  void _privacy() {
    final user = context.read<Session>().user ?? const {};
    _showProfileSheet(
      title: 'Privacidad y contacto',
      child: Column(
        children: [
          _InfoRow(
            icon: Icons.email_outlined,
            title: 'Correo electrónico',
            subtitle: '${user['correo'] ?? 'Sin correo'}',
          ),
          _InfoRow(
            icon: Icons.phone_outlined,
            title: 'Teléfono de contacto',
            subtitle: '${user['telefono'] ?? 'Sin teléfono'}',
          ),
          const _InfoRow(
            icon: Icons.visibility_outlined,
            title: 'Visibilidad',
            subtitle:
                'Tu teléfono no se muestra públicamente; PetID lo usa para contacto seguro.',
          ),
        ],
      ),
    );
  }

  void _help() {
    _showProfileSheet(
      title: 'Centro de ayuda',
      child: const Column(
        children: [
          ExpansionTile(
            title: Text('¿Cómo reporto una mascota perdida?'),
            children: [
              Padding(
                padding: EdgeInsets.all(14),
                child: Text(
                  'Abre su ficha, pulsa “Reportar como perdida” y confirma el lugar y el radio de alerta.',
                ),
              ),
            ],
          ),
          ExpansionTile(
            title: Text('¿Cuál es la diferencia entre perdida y vista?'),
            children: [
              Padding(
                padding: EdgeInsets.all(14),
                child: Text(
                  'Perdida es una mascota identificada que su familia está buscando. Vista es un avistamiento sin identidad confirmada; puede generar posibles coincidencias, pero no confirma que sea la misma mascota.',
                ),
              ),
            ],
          ),
          ExpansionTile(
            title: Text('¿El reconocimiento confirma la identidad?'),
            children: [
              Padding(
                padding: EdgeInsets.all(14),
                child: Text(
                  'No. PetID muestra coincidencias visuales y el propietario siempre debe confirmarlas.',
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  void _showProfileSheet({required String title, required Widget child}) {
    showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      useSafeArea: true,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) => SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: 18),
        child: Container(
          decoration: const BoxDecoration(
            color: petCream,
            borderRadius: BorderRadius.vertical(top: Radius.circular(32)),
            boxShadow: [
              BoxShadow(
                color: Color(0x33000000),
                blurRadius: 26,
                offset: Offset(0, -8),
              ),
            ],
          ),
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.sizeOf(context).height * .84,
            ),
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 48,
                      height: 5,
                      decoration: BoxDecoration(
                        color: const DualColor(0xFFE8CFC2, 0xFF3A2921),
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    title,
                    style: const TextStyle(
                      color: petInk,
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 14),
                  Theme(
                    data: Theme.of(sheetContext).copyWith(
                      dividerColor: Colors.transparent,
                      expansionTileTheme: const ExpansionTileThemeData(
                        tilePadding: EdgeInsets.zero,
                        childrenPadding: EdgeInsets.only(bottom: 8),
                        iconColor: accountMuted,
                        collapsedIconColor: accountMuted,
                        textColor: petInk,
                        collapsedTextColor: petInk,
                      ),
                    ),
                    child: child,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _logout() async {
    setState(() => _loggingOut = true);
    try {
      await context.read<Session>().logout();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('No se pudo cerrar la sesión. Inténtalo de nuevo.'),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _loggingOut = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<Session>().user ?? const {};
    final fullName = [
      user['nombre'],
      user['apellido'],
    ].whereType<String>().where((value) => value.isNotEmpty).join(' ');
    final initials = [user['nombre'], user['apellido']]
        .whereType<String>()
        .where((value) => value.isNotEmpty)
        .map((value) => value[0])
        .take(2)
        .join();
    return RefreshIndicator(
      color: petOrange,
      onRefresh: _load,
      child: ListView(
        controller: _scroll,
        physics: const AlwaysScrollableScrollPhysics(
          parent: BouncingScrollPhysics(),
        ),
        padding: const EdgeInsets.fromLTRB(20, 18, 20, 28),
        children: [
          Row(
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Perfil',
                      style: TextStyle(
                        color: petInk,
                        fontSize: 28,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Tu cuenta y preferencias',
                      style: TextStyle(color: accountMuted, fontSize: 13),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.fromLTRB(18, 18, 18, 14),
            decoration: BoxDecoration(
              color: petSurface,
              borderRadius: BorderRadius.circular(28),
              border: Border.all(
                color: const DualColor(0xFFF1DDD3, 0xFF35251C),
              ),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x100F2F2C),
                  blurRadius: 20,
                  offset: Offset(0, 8),
                ),
              ],
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    _ProfileAvatar(
                      initials: initials,
                      photo: context.read<PetIdApi>().imageUrl(
                        user['foto_perfil_url'],
                      ),
                      size: 72,
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            fullName.isEmpty ? 'Usuario PetID' : fullName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: petInk,
                              fontSize: 18,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${user['correo'] ?? ''}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: accountMuted),
                          ),
                          const SizedBox(height: 7),
                          const _RoleBadge(),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    TextButton(
                      onPressed: _editProfile,
                      style: TextButton.styleFrom(
                        foregroundColor: petDarkOrange,
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                        textStyle: const TextStyle(fontWeight: FontWeight.w900),
                      ),
                      child: const Text('Editar'),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Row(
                    children: [
                      Expanded(
                        child: _ProfileStat(
                          '${widget.pets.length}',
                          'Mascotas',
                        ),
                      ),
                      const _ProfileStatDivider(),
                      Expanded(child: _ProfileStat('$_reports', 'Alertas')),
                      const _ProfileStatDivider(),
                      Expanded(
                        child: _ProfileStat('$_sightings', 'Avistamientos'),
                      ),
                    ],
                  ),
                ),
                if (_loading) ...[
                  const SizedBox(height: 12),
                  const LinearProgressIndicator(
                    minHeight: 3,
                    color: petOrange,
                    backgroundColor: accountBorder,
                  ),
                ],
              ],
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 12),
            _MessageCard(text: _error!, action: 'Reintentar', onAction: _load),
          ],
          const SizedBox(height: 22),
          _SectionTitle(
            'Mis mascotas',
            action: 'Ver todas',
            onAction: widget.onViewPets,
          ),
          const SizedBox(height: 12),
          SizedBox(
            height: 92,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: widget.pets.take(2).length + 1,
              separatorBuilder: (_, _) => const SizedBox(width: 10),
              itemBuilder: (_, index) {
                if (index == widget.pets.take(2).length) {
                  return _ProfileAddPet(onTap: widget.onAddPet);
                }
                final pet = widget.pets[index];
                return _ProfilePet(
                  pet: pet,
                  onTap: () => widget.onOpenPet(pet),
                );
              },
            ),
          ),
          const SizedBox(height: 22),
          const Text(
            'Preferencias',
            style: TextStyle(
              color: petInk,
              fontSize: 19,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 10),
          _LocationPreferencesCard(
            enabled: _alertsEnabled,
            busy: _locationBusy,
            radiusKm: _radiusKm,
            locationLabel: _locationLabel,
            onToggle: _setAlerts,
            onRefresh: () => _setAlerts(true),
          ),
          const SizedBox(height: 12),
          const _ThemeCard(),
          const SizedBox(height: 20),
          const Text(
            'Configuración',
            style: TextStyle(
              color: petInk,
              fontSize: 19,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 10),
          Container(
            decoration: _profileSurface(),
            child: Column(
              children: [
                _ProfileSetting(
                  icon: Icons.person_outline_rounded,
                  title: 'Datos personales',
                  subtitle: 'Nombre, teléfono y foto de perfil',
                  onTap: _editProfile,
                ),
                _ProfileSetting(
                  icon: Icons.lock_outline_rounded,
                  title: 'Privacidad',
                  subtitle: 'Contacto y visibilidad de tus datos',
                  onTap: _privacy,
                ),
                _ProfileSetting(
                  icon: Icons.help_outline_rounded,
                  title: 'Centro de ayuda',
                  subtitle: 'Alertas, avistamientos y reconocimiento',
                  onTap: _help,
                  last: true,
                ),
              ],
            ),
          ),
          const SizedBox(height: 28),
          TextButton.icon(
            onPressed: _loggingOut ? null : _logout,
            icon: const Icon(Icons.logout_rounded),
            label: Text(_loggingOut ? 'Cerrando sesión...' : 'Cerrar sesión'),
            style: TextButton.styleFrom(
              minimumSize: const Size.fromHeight(50),
              foregroundColor: const DualColor(0xFFB71952, 0xFFEE81A8),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(18),
              ),
              textStyle: const TextStyle(fontWeight: FontWeight.w900),
            ),
          ),
        ],
      ),
    );
  }
}

class _RoleBadge extends StatelessWidget {
  const _RoleBadge();

  @override
  Widget build(BuildContext context) {
    final roles =
        (context.watch<Session>().user?['roles'] as List?)
            ?.map((role) => '$role')
            .toSet() ??
        const <String>{};
    final label = roles.contains('administrador')
        ? 'Administración'
        : roles.contains('personal_veterinario')
        ? 'Personal veterinario'
        : roles.contains('personal_refugio')
        ? 'Personal de refugio'
        : 'Cuenta ciudadana';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: const DualColor(0xFFDDF5EE, 0xFF1A332C),
        borderRadius: BorderRadius.circular(99),
        border: Border.all(color: const Color(0xFF6EDFC8)),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: DualColor(0xFF08735F, 0xFF79F6DE),
          fontSize: 12,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }
}

class _ProfileAvatar extends StatelessWidget {
  const _ProfileAvatar({
    required this.initials,
    required this.photo,
    this.size = 72,
  });

  final String initials;
  final String? photo;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    padding: const EdgeInsets.all(3),
    decoration: const BoxDecoration(
      color: petSurface,
      shape: BoxShape.circle,
      boxShadow: [
        BoxShadow(
          color: Color(0x1F0F2F2C),
          blurRadius: 14,
          offset: Offset(0, 6),
        ),
      ],
    ),
    child: ClipOval(
      child: ColoredBox(
        color: const DualColor(0xFFFFE4D2, 0xFF33241A),
        child: photo == null
            ? Center(
                child: Text(
                  initials.isEmpty ? 'P' : initials.toUpperCase(),
                  style: TextStyle(
                    color: petDarkOrange,
                    fontSize: size * .29,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              )
            : Image.network(
                photo!,
                fit: BoxFit.cover,
                errorBuilder: (_, _, _) => Center(
                  child: Text(
                    initials.isEmpty ? 'P' : initials.toUpperCase(),
                    style: TextStyle(
                      color: petDarkOrange,
                      fontSize: size * .29,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
              ),
      ),
    ),
  );
}

class _ProfileStat extends StatelessWidget {
  const _ProfileStat(this.value, this.label);
  final String value;
  final String label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 4),
    child: Column(
      children: [
        Text(
          value,
          style: const TextStyle(
            color: petInk,
            fontSize: 18,
            fontWeight: FontWeight.w900,
          ),
        ),
        Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(color: accountMuted, fontSize: 11),
        ),
      ],
    ),
  );
}

class _ProfileStatDivider extends StatelessWidget {
  const _ProfileStatDivider();

  @override
  Widget build(BuildContext context) =>
      Container(width: 1, height: 34, color: accountBorder);
}

class _LocationPreferencesCard extends StatelessWidget {
  const _LocationPreferencesCard({
    required this.enabled,
    required this.busy,
    required this.radiusKm,
    required this.locationLabel,
    required this.onToggle,
    required this.onRefresh,
  });

  final bool enabled;
  final bool busy;
  final double radiusKm;
  final String locationLabel;
  final ValueChanged<bool> onToggle;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: petSurface,
      borderRadius: BorderRadius.circular(20),
      border: Border.all(color: const DualColor(0xFFEFE5E0, 0xFF35302B)),
    ),
    child: Column(
      children: [
        Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: const DualColor(0xFFFFF0D0, 0xFF342B1A),
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.notifications_none_rounded,
                color: petInk,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Alertas cerca de ti',
                    style: TextStyle(
                      color: petInk,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  Text(
                    enabled
                        ? 'Mascotas perdidas en ${radiusKm.toStringAsFixed(0)} km'
                        : 'Actívalas para ayudar en tu zona',
                    style: const TextStyle(color: accountMuted, fontSize: 12),
                  ),
                ],
              ),
            ),
            Switch.adaptive(
              value: enabled,
              onChanged: busy ? null : onToggle,
              activeTrackColor: const Color(0xFF12CFA5),
            ),
          ],
        ),
        if (enabled) ...[
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Divider(height: 1, color: DualColor(0xFFEFE5E0, 0xFF35302B)),
          ),
          InkWell(
            onTap: busy ? null : onRefresh,
            borderRadius: BorderRadius.circular(14),
            child: Row(
              children: [
                const Icon(Icons.location_on_outlined, color: petDarkOrange),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    busy ? 'Actualizando ubicación...' : locationLabel,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: petInk,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                if (busy)
                  const SizedBox.square(
                    dimension: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                else
                  const Icon(
                    Icons.refresh_rounded,
                    color: accountMuted,
                    size: 20,
                  ),
              ],
            ),
          ),
        ],
      ],
    ),
  );
}

class _ProfilePet extends StatelessWidget {
  const _ProfilePet({required this.pet, required this.onTap});
  final Map<String, dynamic> pet;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final photo = context.read<PetIdApi>().imageUrl(_photoOf(pet));
    final lost = pet['estado'] == 'perdido';
    return SizedBox(
      width: 142,
      child: Material(
        color: petSurface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: const BorderSide(color: accountBorder, width: 2),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(20),
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(13),
                  child: SizedBox.square(
                    dimension: 46,
                    child: ColoredBox(
                      color: _peach,
                      child: photo == null
                          ? const Icon(Icons.pets_rounded, color: petDarkOrange)
                          : Image.network(photo, fit: BoxFit.cover),
                    ),
                  ),
                ),
                const SizedBox(width: 9),
                Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${pet['nombre'] ?? 'Mascota'}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: petInk,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        lost ? 'Perdida' : 'En casa',
                        style: TextStyle(
                          color: lost
                              ? _pinkDark
                              : const DualColor(0xFF08735F, 0xFF79F6DE),
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ProfileAddPet extends StatelessWidget {
  const _ProfileAddPet({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 62,
    child: Material(
      color: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(
          color: Color(0xFFFFBE99),
          width: 2,
          style: BorderStyle.solid,
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: const Icon(Icons.add_rounded, color: petDarkOrange, size: 30),
      ),
    ),
  );
}

/// Interruptor del modo oscuro. Se guarda en el teléfono.
class _ThemeCard extends StatelessWidget {
  const _ThemeCard();

  @override
  Widget build(BuildContext context) => ValueListenableBuilder<bool>(
    valueListenable: PetTone.notifier,
    builder: (context, dark, _) => Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 10, 12),
      decoration: BoxDecoration(
        color: petSurface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const DualColor(0xFFEFE5E0, 0xFF35302B)),
      ),
      child: Row(
        children: [
          Breathing(
            scale: 1.06,
            child: Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: dark
                    ? const DualColor(0xFFECE4FF, 0xFF2D2546)
                    : const DualColor(0xFFFFF0D0, 0xFF342B1A),
                shape: BoxShape.circle,
              ),
              child: Icon(
                dark ? Icons.dark_mode_rounded : Icons.light_mode_rounded,
                color: dark
                    ? const DualColor(0xFF5B3CC4, 0xFFC9B8FF)
                    : const DualColor(0xFFB07A00, 0xFFFFD27A),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Modo oscuro',
                  style: TextStyle(
                    color: petInk,
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  dark
                      ? 'Colores suaves para la noche'
                      : 'Apagado: tema claro de PetID',
                  style: const TextStyle(color: accountMuted, fontSize: 12),
                ),
              ],
            ),
          ),
          Switch(
            key: const Key('profile-theme-switch'),
            value: dark,
            onChanged: (value) {
              // Al cambiar el tema se recrea la app; volvemos al perfil en
              // la misma posición.
              _CitizenHomeState._tabAfterThemeChange = 4;
              _ProfilePageState._offsetAfterThemeChange =
                  Scrollable.maybeOf(context)?.position.pixels;
              PetTone.set(value);
            },
          ),
        ],
      ),
    ),
  );
}

class _ProfileSetting extends StatelessWidget {
  const _ProfileSetting({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.onTap,
    this.last = false,
  });
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback? onTap;
  final bool last;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      ListTile(
        onTap: onTap,
        contentPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 5),
        leading: Icon(icon, color: petDarkOrange, size: 24),
        title: Text(
          title,
          style: const TextStyle(
            color: petInk,
            fontSize: 15,
            fontWeight: FontWeight.w800,
          ),
        ),
        subtitle: Text(
          subtitle,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(color: accountMuted, fontSize: 12),
        ),
        trailing: const Icon(
          Icons.chevron_right_rounded,
          color: accountMuted,
          size: 21,
        ),
      ),
      if (!last)
        const Divider(
          height: 1,
          indent: 58,
          endIndent: 18,
          color: DualColor(0xFFEFE5E0, 0xFF35302B),
        ),
    ],
  );
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.title,
    required this.subtitle,
  });
  final IconData icon;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: const EdgeInsets.symmetric(vertical: 4),
    leading: Icon(icon, color: petDarkOrange, size: 24),
    title: Text(
      title,
      style: const TextStyle(
        color: petInk,
        fontSize: 14,
        fontWeight: FontWeight.w800,
      ),
    ),
    subtitle: Padding(
      padding: const EdgeInsets.only(top: 3),
      child: Text(
        subtitle,
        style: const TextStyle(color: accountMuted, height: 1.3),
      ),
    ),
  );
}

class _EditProfileSheet extends StatefulWidget {
  const _EditProfileSheet();

  @override
  State<_EditProfileSheet> createState() => _EditProfileSheetState();
}

class _EditProfileSheetState extends State<_EditProfileSheet> {
  final _form = GlobalKey<FormState>();
  late final TextEditingController _name;
  late final TextEditingController _surname;
  late final TextEditingController _phone;
  final _picker = ImagePicker();
  XFile? _newPhoto;
  bool _removePhoto = false;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final user = context.read<Session>().user ?? const {};
    _name = TextEditingController(text: '${user['nombre'] ?? ''}');
    _surname = TextEditingController(text: '${user['apellido'] ?? ''}');
    _phone = TextEditingController(text: '${user['telefono'] ?? ''}');
  }

  @override
  void dispose() {
    _name.dispose();
    _surname.dispose();
    _phone.dispose();
    super.dispose();
  }

  String? _validateName(String? value) {
    final text = value?.trim() ?? '';
    if (text.length < 2) return 'Escribe al menos dos letras.';
    if (RegExp(r'[0-9]').hasMatch(text)) {
      return 'El nombre no debe tener números.';
    }
    return null;
  }

  Future<void> _choosePhoto() async {
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      useRootNavigator: true,
      useSafeArea: true,
      backgroundColor: petCream,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: 16),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 10),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Cambiar foto',
                style: TextStyle(
                  color: petInk,
                  fontSize: 20,
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 12),
              ListTile(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
                leading: const Icon(Icons.photo_library_outlined),
                title: const Text('Elegir de la galería'),
                onTap: () => Navigator.pop(context, ImageSource.gallery),
              ),
              ListTile(
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
                leading: const Icon(Icons.camera_alt_outlined),
                title: const Text('Tomar una foto'),
                onTap: () => Navigator.pop(context, ImageSource.camera),
              ),
            ],
          ),
        ),
      ),
    );
    if (source == null) return;
    final photo = await _picker.pickImage(
      source: source,
      imageQuality: 88,
      maxWidth: 1600,
      maxHeight: 1600,
    );
    if (photo != null && mounted) {
      setState(() {
        _newPhoto = photo;
        _removePhoto = false;
      });
    }
  }

  Future<void> _save() async {
    FocusScope.of(context).unfocus();
    if (!_form.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final session = context.read<Session>();
      if (_newPhoto != null) {
        await session.uploadProfilePhoto(_newPhoto!);
      } else if (_removePhoto) {
        await session.deleteProfilePhoto();
      }
      await session.updateProfile({
        'nombre': _name.text.trim(),
        'apellido': _surname.text.trim(),
        'telefono': _phone.text.replaceAll(RegExp(r'[\s-]'), ''),
      });
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (mounted) {
        setState(() {
          _error = error is ApiError
              ? error.message
              : 'No se pudo actualizar el perfil.';
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<Session>().user ?? const {};
    final initials = [user['nombre'], user['apellido']]
        .whereType<String>()
        .where((value) => value.isNotEmpty)
        .map((value) => value[0])
        .take(2)
        .join();
    final currentPhoto = context.read<PetIdApi>().imageUrl(
      user['foto_perfil_url'],
    );
    return AnimatedPadding(
      duration: const Duration(milliseconds: 220),
      padding: EdgeInsets.only(bottom: petSheetBottomInset(context)),
      child: SafeArea(
        top: false,
        minimum: const EdgeInsets.only(bottom: 18),
        child: Container(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 26),
          decoration: const BoxDecoration(
            color: petCream,
            borderRadius: BorderRadius.vertical(top: Radius.circular(30)),
          ),
          child: Form(
            key: _form,
            child: SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              physics: const BouncingScrollPhysics(),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 48,
                      height: 5,
                      decoration: BoxDecoration(
                        color: accountBorder,
                        borderRadius: BorderRadius.circular(99),
                      ),
                    ),
                  ),
                  const SizedBox(height: 18),
                  const Text(
                    'Editar perfil',
                    style: TextStyle(
                      color: petInk,
                      fontSize: 24,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 18),
                  Center(
                    child: Stack(
                      clipBehavior: Clip.none,
                      children: [
                        if (_newPhoto != null)
                          FutureBuilder<List<int>>(
                            future: _newPhoto!.readAsBytes(),
                            builder: (_, snapshot) => Container(
                              width: 96,
                              height: 96,
                              padding: const EdgeInsets.all(3),
                              decoration: const BoxDecoration(
                                color: petSurface,
                                shape: BoxShape.circle,
                              ),
                              child: ClipOval(
                                child: snapshot.hasData
                                    ? Image.memory(
                                        Uint8List.fromList(snapshot.data!),
                                        fit: BoxFit.cover,
                                      )
                                    : const ColoredBox(
                                        color: DualColor(
                                          0xFFFFE4D2,
                                          0xFF33241A,
                                        ),
                                        child: Center(
                                          child: CircularProgressIndicator(),
                                        ),
                                      ),
                              ),
                            ),
                          )
                        else
                          _ProfileAvatar(
                            initials: initials,
                            photo: _removePhoto ? null : currentPhoto,
                            size: 96,
                          ),
                        Positioned(
                          right: -2,
                          bottom: -2,
                          child: IconButton.filled(
                            tooltip: 'Cambiar foto',
                            onPressed: _busy ? null : _choosePhoto,
                            style: IconButton.styleFrom(
                              backgroundColor: petButtonOrange,
                              foregroundColor: Colors.white,
                              side: const BorderSide(
                                color: Colors.white,
                                width: 3,
                              ),
                            ),
                            icon: const Icon(
                              Icons.camera_alt_rounded,
                              size: 20,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  if ((currentPhoto != null && !_removePhoto) ||
                      _newPhoto != null)
                    TextButton(
                      onPressed: _busy
                          ? null
                          : () => setState(() {
                              _newPhoto = null;
                              _removePhoto = true;
                            }),
                      child: const Text('Quitar foto'),
                    )
                  else
                    const SizedBox(height: 12),
                  AccountField(
                    'Nombres',
                    TextFormField(
                      controller: _name,
                      enabled: !_busy,
                      textCapitalization: TextCapitalization.words,
                      decoration: accountInput('Nombres'),
                      validator: _validateName,
                    ),
                  ),
                  AccountField(
                    'Apellidos',
                    TextFormField(
                      controller: _surname,
                      enabled: !_busy,
                      textCapitalization: TextCapitalization.words,
                      decoration: accountInput('Apellidos'),
                      validator: _validateName,
                    ),
                  ),
                  AccountField(
                    'Teléfono',
                    TextFormField(
                      controller: _phone,
                      enabled: !_busy,
                      keyboardType: TextInputType.phone,
                      decoration: accountInput('+504 0000-0000'),
                      validator: (value) {
                        final compact = (value ?? '').replaceAll(
                          RegExp(r'[\s-]'),
                          '',
                        );
                        return RegExp(
                              r'^(?:\+504)?[2389][0-9]{7}$',
                            ).hasMatch(compact)
                            ? null
                            : 'Escribe un teléfono válido de Honduras.';
                      },
                    ),
                  ),
                  if (_error != null) accountError(context, _error!),
                  const SizedBox(height: 14),
                  AccountButton(
                    _busy ? 'Guardando...' : 'Guardar cambios',
                    loading: _busy,
                    onPressed: _busy ? null : _save,
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _NotificationsSheet extends StatefulWidget {
  const _NotificationsSheet();

  @override
  State<_NotificationsSheet> createState() => _NotificationsSheetState();
}

class _NotificationsSheetState extends State<_NotificationsSheet> {
  List<Map<String, dynamic>>? _items;
  String? _error;
  final Set<String> _deleting = {};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final data = (await context.read<Session>().authRequest(
        'GET',
        '/notificaciones?limite=30',
      ))['data'];
      if (mounted) setState(() => _items = _list(data['items']));
    } catch (_) {
      if (mounted) setState(() => _error = 'No se pudieron cargar los avisos.');
    }
  }

  Future<void> _read(Map<String, dynamic> item) async {
    if (item['leida'] == true) return;
    try {
      await context.read<Session>().authRequest(
        'PATCH',
        '/notificaciones/${item['id_notificacion']}/leer',
      );
      if (mounted) setState(() => item['leida'] = true);
    } catch (_) {
      // Si no se pudo marcar, sigue apareciendo como nueva.
    }
  }

  Future<void> _dismiss(Map<String, dynamic> item) async {
    final id = '${item['id_notificacion']}';
    if (_deleting.contains(id)) return;
    final items = _items;
    if (items == null) return;
    final index = items.indexOf(item);
    if (index < 0) return;

    _deleting.add(id);
    setState(() => items.removeAt(index));
    try {
      await context.read<Session>().authRequest(
        'DELETE',
        '/notificaciones/$id',
      );
    } catch (_) {
      if (mounted) {
        final restoredIndex = index > items.length ? items.length : index;
        setState(() => items.insert(restoredIndex, item));
        showPetToast(
          context,
          'No pudimos quitar la notificación. Inténtalo nuevamente.',
          type: PetToastType.error,
        );
      }
    } finally {
      _deleting.remove(id);
    }
  }

  @override
  Widget build(BuildContext context) {
    final items = _items;
    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.75,
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(18, 10, 18, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 46,
                  height: 5,
                  decoration: BoxDecoration(
                    color: accountBorder,
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Container(
                    width: 42,
                    height: 42,
                    decoration: BoxDecoration(
                      color: const DualColor(0xFFFFEBDD, 0xFF35251B),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: const Icon(
                      Icons.notifications_none_rounded,
                      color: petDarkOrange,
                    ),
                  ),
                  const SizedBox(width: 12),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Notificaciones',
                          style: TextStyle(
                            color: petInk,
                            fontSize: 21,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        SizedBox(height: 2),
                        Text(
                          'Desliza o toca × para quitar una.',
                          style: TextStyle(
                            color: accountMuted,
                            fontSize: 12.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: 'Cerrar',
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close_rounded, color: accountMuted),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              if (_error != null)
                _MessageCard(text: _error!)
              else if (items == null)
                const _LoadingCard()
              else if (items.isEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 24,
                    vertical: 34,
                  ),
                  decoration: _cardDecoration(color: petSurface),
                  child: const Column(
                    children: [
                      Icon(
                        Icons.notifications_off_outlined,
                        color: accountMuted,
                        size: 32,
                      ),
                      SizedBox(height: 10),
                      Text(
                        'Todo al día',
                        style: TextStyle(
                          color: petInk,
                          fontSize: 16,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'Aquí aparecerán los avisos importantes de tus mascotas.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: accountMuted, height: 1.35),
                      ),
                    ],
                  ),
                )
              else
                Flexible(
                  child: ListView.separated(
                    shrinkWrap: true,
                    physics: const BouncingScrollPhysics(),
                    itemCount: items.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, index) {
                      final item = items[index];
                      final id = '${item['id_notificacion']}';
                      return Dismissible(
                        key: ValueKey('notification-$id'),
                        direction: DismissDirection.endToStart,
                        onDismissed: (_) => _dismiss(item),
                        background: Container(
                          alignment: Alignment.centerRight,
                          padding: const EdgeInsets.only(right: 22),
                          decoration: BoxDecoration(
                            color: const DualColor(0xFFFFE2E6, 0xFF3C1D23),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: const Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.delete_outline_rounded,
                                color: _pinkDark,
                              ),
                              SizedBox(height: 2),
                              Text(
                                'Quitar',
                                style: TextStyle(
                                  color: _pinkDark,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ],
                          ),
                        ),
                        child: _NotificationCard(
                          item: item,
                          onRead: () => _read(item),
                          onDismiss: () => _dismiss(item),
                        ),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NotificationCard extends StatelessWidget {
  const _NotificationCard({
    required this.item,
    required this.onRead,
    required this.onDismiss,
  });

  final Map<String, dynamic> item;
  final VoidCallback onRead;
  final VoidCallback onDismiss;

  @override
  Widget build(BuildContext context) {
    final unread = item['leida'] != true;
    final visual = _notificationVisual('${item['tipo'] ?? ''}');
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: onRead,
        child: Ink(
          padding: const EdgeInsets.fromLTRB(14, 13, 8, 13),
          decoration: BoxDecoration(
            color: unread
                ? const DualColor(0xFFFFF8F2, 0xFF2D241F)
                : petSurface,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: unread ? visual.color.withValues(alpha: .45) : accountBorder,
            ),
            boxShadow: const [
              BoxShadow(
                color: Color(0x0D172B29),
                blurRadius: 14,
                offset: Offset(0, 5),
              ),
            ],
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: visual.background,
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Icon(visual.icon, color: visual.color, size: 21),
              ),
              const SizedBox(width: 11),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        if (unread) ...[
                          Container(
                            width: 7,
                            height: 7,
                            decoration: BoxDecoration(
                              color: visual.color,
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 7),
                        ],
                        Expanded(
                          child: Text(
                            '${item['titulo'] ?? ''}',
                            style: TextStyle(
                              color: petInk,
                              fontSize: 14.5,
                              fontWeight: unread
                                  ? FontWeight.w900
                                  : FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${item['mensaje'] ?? ''}',
                      style: const TextStyle(
                        color: accountMuted,
                        fontSize: 13,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      unread
                          ? '${_ago(item['fecha_creacion'])} · Toca para marcar como leída'
                          : _ago(item['fecha_creacion']),
                      style: TextStyle(
                        color: unread ? visual.color : _muted,
                        fontSize: 11.5,
                        fontWeight: unread ? FontWeight.w700 : FontWeight.w500,
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Quitar notificación',
                visualDensity: VisualDensity.compact,
                onPressed: onDismiss,
                icon: const Icon(
                  Icons.close_rounded,
                  color: accountMuted,
                  size: 19,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

({IconData icon, Color color, Color background}) _notificationVisual(
  String type,
) {
  if (type.contains('veterinaria') || type.contains('acceso')) {
    return (
      icon: Icons.local_hospital_outlined,
      color: petDarkOrange,
      background: const DualColor(0xFFFFEBDD, 0xFF3A281D),
    );
  }
  if (type.contains('adopcion')) {
    return (
      icon: Icons.favorite_border_rounded,
      color: _pinkDark,
      background: const DualColor(0xFFFFE5EE, 0xFF3A2028),
    );
  }
  if (type.contains('coincidencia') || type.contains('extravio')) {
    return (
      icon: Icons.location_searching_rounded,
      color: const DualColor(0xFF9B6B00, 0xFFFFD270),
      background: const DualColor(0xFFFFF2C9, 0xFF382F19),
    );
  }
  return (
    icon: Icons.notifications_none_rounded,
    color: _purple,
    background: _lilac,
  );
}
