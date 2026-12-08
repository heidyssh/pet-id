import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import 'account_layout.dart';
import 'api.dart';
import 'motion.dart';
import 'pet_palette.dart';
import 'welcome.dart';

const _rose = DualColor(0xFFFFE3EC, 0xFF3B202B);
const _roseText = DualColor(0xFFB71952, 0xFFFF8DB5);
const _mint = DualColor(0xFFDDF5EE, 0xFF19382F);
const _mintText = DualColor(0xFF08735F, 0xFF7DF2D9);
const _lilac = DualColor(0xFFEDE7FA, 0xFF2B2440);
const _lilacText = DualColor(0xFF6846AD, 0xFFC4B0F3);
const _edge = DualColor(0xFFEFE5E0, 0xFF35302B);

List<Map<String, dynamic>> _maps(Object? value) => value is List
    ? value.whereType<Map>().map(Map<String, dynamic>.from).toList()
    : const [];

/// Los listados de la API llegan como `data: {items: [...]}`.
List<Map<String, dynamic>> _items(Object? data) =>
    _maps(data is Map ? data['items'] : data);

Map<String, dynamic> _map(Object? value) =>
    value is Map ? Map<String, dynamic>.from(value) : const <String, dynamic>{};

Map<String, dynamic> _pet(Map<String, dynamic> publication) =>
    _map(publication['mascota']);

String? _photoValue(Map<String, dynamic> publication) {
  final photos = _maps(_pet(publication)['fotos']);
  if (photos.isEmpty) return null;
  final main = photos.firstWhere(
    (photo) => photo['es_principal'] == true,
    orElse: () => photos.first,
  );
  return (main['url_recorte'] ?? main['url_original'])?.toString();
}

String? _photoUrl(BuildContext context, Map<String, dynamic> publication) =>
    context.read<PetIdApi>().imageUrl(_photoValue(publication));

String _nestedName(Object? value) => _map(value)['nombre']?.toString() ?? '';

String _petKind(Map<String, dynamic> publication) {
  final pet = _pet(publication);
  final species = _nestedName(pet['especie']);
  final breed = _nestedName(pet['raza']);
  return [species, breed].where((value) => value.trim().isNotEmpty).join(' · ');
}

String _ageLabel(Object? value) {
  final birth = DateTime.tryParse('$value')?.toLocal();
  if (birth == null) return 'Edad no indicada';
  final now = DateTime.now();
  var years = now.year - birth.year;
  if (now.month < birth.month ||
      (now.month == birth.month && now.day < birth.day)) {
    years--;
  }
  if (years > 0) return years == 1 ? '1 año' : '$years años';
  var months = (now.year - birth.year) * 12 + now.month - birth.month;
  if (now.day < birth.day) months--;
  if (months > 0) return months == 1 ? '1 mes' : '$months meses';
  return 'Menos de 1 mes';
}

String _statusLabel(Object? value) => switch ('$value') {
  'pendiente' => 'En revisión',
  'aprobada' => 'Aprobada',
  'rechazada' => 'No aprobada',
  'cancelada' => 'Cancelada',
  _ => '$value',
};

({Color background, Color foreground, IconData icon}) _statusStyle(
  Object? value,
) => switch ('$value') {
  'aprobada' => (
    background: _mint,
    foreground: _mintText,
    icon: Icons.check_circle_outline_rounded,
  ),
  'rechazada' => (
    background: _rose,
    foreground: _roseText,
    icon: Icons.cancel_outlined,
  ),
  'cancelada' => (
    background: const DualColor(0xFFE9E6E3, 0xFF302B28),
    foreground: accountMuted,
    icon: Icons.block_rounded,
  ),
  _ => (
    background: _lilac,
    foreground: _lilacText,
    icon: Icons.schedule_rounded,
  ),
};

class AdoptionsPage extends StatefulWidget {
  const AdoptionsPage({super.key});

  @override
  State<AdoptionsPage> createState() => _AdoptionsPageState();
}

class _AdoptionsPageState extends State<AdoptionsPage> {
  List<Map<String, dynamic>> _publications = const [];
  List<Map<String, dynamic>> _requests = const [];
  bool _loading = true;
  String? _error;
  int _view = 0;
  String _query = '';
  String _species = 'Todas';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final api = context.read<PetIdApi>();
      final session = context.read<Session>();
      final responses = await Future.wait([
        api.request('GET', '/adopciones/publicaciones'),
        session.authRequest('GET', '/adopciones/solicitudes/mias'),
      ]);
      if (!mounted) return;
      setState(() {
        _publications = _items(responses[0]['data']);
        _requests = _items(responses[1]['data']);
      });
    } on ApiError catch (error) {
      if (mounted) setState(() => _error = error.message);
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'No pudimos cargar las adopciones.');
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Set<String> get _speciesOptions {
    final values = _publications
        .map((item) => _nestedName(_pet(item)['especie']))
        .where((value) => value.isNotEmpty)
        .toSet();
    return {'Todas', ...values};
  }

  List<Map<String, dynamic>> get _filtered {
    final query = _query.trim().toLowerCase();
    return _publications.where((item) {
      final pet = _pet(item);
      final organization = _map(item['organizacion']);
      final species = _nestedName(pet['especie']);
      if (_species != 'Todas' && species != _species) return false;
      if (query.isEmpty) return true;
      final text = [
        pet['nombre'],
        species,
        _nestedName(pet['raza']),
        pet['tamano'],
        pet['color_principal'],
        organization['nombre'],
      ].whereType<Object>().join(' ').toLowerCase();
      return text.contains(query);
    }).toList();
  }

  bool _alreadyRequested(Object? publicationId) => _requests.any((request) {
    final publication = _map(request['publicacion']);
    return '${publication['id_publicacion']}' == '$publicationId' &&
        request['estado'] != 'cancelada';
  });

  Future<void> _open(Map<String, dynamic> publication) async {
    final sent = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => AdoptionDetailPage(
          publication: publication,
          alreadyRequested: _alreadyRequested(publication['id_publicacion']),
        ),
      ),
    );
    if (sent == true && mounted) {
      setState(() => _view = 1);
      await _load();
    }
  }

  Future<void> _cancel(Map<String, dynamic> request) async {
    final confirmed = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => AlertDialog(
        title: const Text('¿Cancelar solicitud?'),
        content: const Text(
          'El refugio dejará de revisar esta solicitud. Esta acción no se puede deshacer.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Volver'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Cancelar solicitud'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    try {
      await context.read<Session>().authRequest(
        'PATCH',
        '/adopciones/solicitudes/${request['id_solicitud']}/cancelar',
      );
      if (!mounted) return;
      showPetToast(context, 'Solicitud cancelada.', type: PetToastType.success);
      await _load();
    } on ApiError catch (error) {
      if (mounted) {
        showPetToast(context, error.message, type: PetToastType.warning);
      }
    }
  }

  @override
  Widget build(BuildContext context) => RefreshIndicator(
    color: petOrange,
    onRefresh: _load,
    child: ListView(
      physics: const AlwaysScrollableScrollPhysics(
        parent: BouncingScrollPhysics(),
      ),
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
      children: [
        const Reveal(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Encuentra a tu compañero',
                style: TextStyle(
                  color: petInk,
                  fontSize: 27,
                  fontWeight: FontWeight.w900,
                  height: 1.1,
                ),
              ),
              SizedBox(height: 7),
              Text(
                'Conoce mascotas de refugios verificados y sigue tu solicitud desde aquí.',
                style: TextStyle(color: accountMuted, height: 1.35),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),
        Reveal(order: 1, child: _viewSelector()),
        const SizedBox(height: 18),
        if (_view == 0) ...[
          TextField(
            onChanged: (value) => setState(() => _query = value),
            decoration: const InputDecoration(
              hintText: 'Buscar por nombre, raza o refugio',
              prefixIcon: Icon(Icons.search_rounded),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            height: 42,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: _speciesOptions.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (_, index) {
                final option = _speciesOptions.elementAt(index);
                return FilterChip(
                  label: Text(option),
                  selected: option == _species,
                  onSelected: (_) => setState(() => _species = option),
                  selectedColor: _mint,
                  checkmarkColor: _mintText,
                  side: const BorderSide(color: _edge),
                );
              },
            ),
          ),
          const SizedBox(height: 18),
        ],
        if (_loading)
          const _AdoptionLoading()
        else if (_error != null)
          _AdoptionMessage(
            icon: Icons.cloud_off_rounded,
            title: 'No pudimos cargar esta sección',
            text: _error!,
            action: 'Reintentar',
            onAction: _load,
          )
        else if (_view == 0)
          _availableContent()
        else
          _requestsContent(),
      ],
    ),
  );

  Widget _viewSelector() => Material(
    color: Colors.transparent,
    borderRadius: BorderRadius.circular(18),
    clipBehavior: Clip.antiAlias,
    child: Container(
      padding: const EdgeInsets.all(4),
      color: const DualColor(0xFFF4ECE7, 0xFF2A241F),
      child: Row(
        children: [
          Expanded(
            child: _viewButton(0, Icons.favorite_outline, 'Disponibles'),
          ),
          Expanded(
            child: _viewButton(
              1,
              Icons.assignment_outlined,
              'Mis solicitudes',
              count: _requests
                  .where((item) => item['estado'] == 'pendiente')
                  .length,
            ),
          ),
        ],
      ),
    ),
  );

  Widget _viewButton(int value, IconData icon, String label, {int count = 0}) {
    final selected = _view == value;
    return InkWell(
      onTap: () {
        HapticFeedback.selectionClick();
        setState(() => _view = value);
      },
      borderRadius: BorderRadius.circular(15),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 12),
        decoration: BoxDecoration(
          color: selected ? petSurface : Colors.transparent,
          borderRadius: BorderRadius.circular(15),
          boxShadow: selected
              ? const [BoxShadow(color: Color(0x12000000), blurRadius: 8)]
              : null,
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 19,
              color: selected ? petDarkOrange : accountMuted,
            ),
            const SizedBox(width: 7),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                style: TextStyle(
                  color: selected ? petInk : accountMuted,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            if (count > 0) ...[
              const SizedBox(width: 5),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: _rose,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  '$count',
                  style: const TextStyle(
                    color: _roseText,
                    fontSize: 11,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _availableContent() {
    final items = _filtered;
    if (items.isEmpty) {
      return _AdoptionMessage(
        icon: Icons.pets_outlined,
        title: _publications.isEmpty
            ? 'Todavía no hay mascotas publicadas'
            : 'No encontramos resultados',
        text: _publications.isEmpty
            ? 'Cuando un refugio publique una mascota, aparecerá aquí.'
            : 'Prueba con otra búsqueda o cambia el filtro.',
      );
    }
    return Column(
      children: [
        for (var i = 0; i < items.length; i++) ...[
          Reveal(
            order: i,
            child: _PublicationCard(
              publication: items[i],
              requested: _alreadyRequested(items[i]['id_publicacion']),
              onTap: () => _open(items[i]),
            ),
          ),
          if (i != items.length - 1) const SizedBox(height: 14),
        ],
      ],
    );
  }

  Widget _requestsContent() {
    if (_requests.isEmpty) {
      return _AdoptionMessage(
        icon: Icons.favorite_border_rounded,
        title: 'Aún no tienes solicitudes',
        text:
            'Explora las mascotas disponibles y conoce la que podría formar parte de tu familia.',
        action: 'Ver mascotas',
        onAction: () => setState(() => _view = 0),
      );
    }
    return Column(
      children: [
        for (var i = 0; i < _requests.length; i++) ...[
          Reveal(
            order: i,
            child: _RequestCard(
              request: _requests[i],
              onCancel: _requests[i]['estado'] == 'pendiente'
                  ? () => _cancel(_requests[i])
                  : null,
            ),
          ),
          if (i != _requests.length - 1) const SizedBox(height: 12),
        ],
      ],
    );
  }
}

class _PublicationCard extends StatelessWidget {
  const _PublicationCard({
    required this.publication,
    required this.requested,
    required this.onTap,
  });

  final Map<String, dynamic> publication;
  final bool requested;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final pet = _pet(publication);
    final organization = _map(publication['organizacion']);
    final photo = _photoUrl(context, publication);
    final detail = [
      _ageLabel(pet['fecha_nacimiento']),
      pet['tamano']?.toString(),
      pet['sexo']?.toString(),
    ].whereType<String>().where((value) => value.isNotEmpty).join(' · ');
    return Pressable(
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(24),
          child: Ink(
            decoration: BoxDecoration(
              color: petSurface,
              borderRadius: BorderRadius.circular(24),
              border: Border.all(color: _edge),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x100F2F2C),
                  blurRadius: 18,
                  offset: Offset(0, 7),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(23),
                  ),
                  child: Hero(
                    tag: 'adoption-${publication['id_publicacion']}',
                    child: AspectRatio(
                      aspectRatio: 16 / 9,
                      child: photo == null
                          ? const _AdoptionPhotoPlaceholder()
                          : Image.network(
                              photo,
                              fit: BoxFit.cover,
                              errorBuilder: (_, _, _) =>
                                  const _AdoptionPhotoPlaceholder(),
                            ),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 15, 16, 17),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${pet['nombre'] ?? 'Mascota'}',
                                  style: const TextStyle(
                                    color: petInk,
                                    fontSize: 21,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  _petKind(publication),
                                  style: const TextStyle(color: accountMuted),
                                ),
                              ],
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 6,
                            ),
                            decoration: BoxDecoration(
                              color: requested ? _lilac : _mint,
                              borderRadius: BorderRadius.circular(99),
                            ),
                            child: Text(
                              requested ? 'Solicitada' : 'En adopción',
                              style: TextStyle(
                                color: requested ? _lilacText : _mintText,
                                fontSize: 12,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Text(
                        detail,
                        style: const TextStyle(
                          color: petInk,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      if ('${organization['nombre'] ?? ''}'.isNotEmpty) ...[
                        const SizedBox(height: 11),
                        Row(
                          children: [
                            const Icon(
                              Icons.verified_rounded,
                              color: _mintText,
                              size: 18,
                            ),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Text(
                                '${organization['nombre']}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: accountMuted,
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            const Icon(
                              Icons.chevron_right_rounded,
                              color: accountMuted,
                            ),
                          ],
                        ),
                      ],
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

class AdoptionDetailPage extends StatefulWidget {
  const AdoptionDetailPage({
    super.key,
    required this.publication,
    required this.alreadyRequested,
  });

  final Map<String, dynamic> publication;
  final bool alreadyRequested;

  @override
  State<AdoptionDetailPage> createState() => _AdoptionDetailPageState();
}

class _AdoptionDetailPageState extends State<AdoptionDetailPage> {
  late bool _requested = widget.alreadyRequested;
  int _photoIndex = 0;

  Future<void> _request() async {
    final sent = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      isDismissible: false,
      enableDrag: false,
      builder: (_) => _AdoptionRequestSheet(
        publicationId: widget.publication['id_publicacion'],
        petName: '${_pet(widget.publication)['nombre'] ?? 'esta mascota'}',
      ),
    );
    if (sent == true && mounted) {
      setState(() => _requested = true);
      Navigator.of(context).pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final pet = _pet(widget.publication);
    final organization = _map(widget.publication['organizacion']);
    final photos = _maps(pet['fotos'])
        .map(
          (photo) => context.read<PetIdApi>().imageUrl(
            photo['url_recorte'] ?? photo['url_original'],
          ),
        )
        .whereType<String>()
        .toList();
    final traits = [
      ('Edad', _ageLabel(pet['fecha_nacimiento'])),
      ('Tamaño', '${pet['tamano'] ?? 'No indicado'}'),
      ('Sexo', '${pet['sexo'] ?? 'No indicado'}'),
      ('Color', '${pet['color_principal'] ?? 'No indicado'}'),
    ];

    return Scaffold(
      backgroundColor: petCream,
      appBar: AppBar(
        backgroundColor: petCream,
        surfaceTintColor: Colors.transparent,
        title: const Text('Conoce su historia'),
      ),
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(26),
              child: Hero(
                tag: 'adoption-${widget.publication['id_publicacion']}',
                child: AspectRatio(
                  aspectRatio: 4 / 3,
                  child: photos.isEmpty
                      ? const _AdoptionPhotoPlaceholder()
                      : Stack(
                          alignment: Alignment.bottomCenter,
                          children: [
                            PageView.builder(
                              itemCount: photos.length,
                              onPageChanged: (value) =>
                                  setState(() => _photoIndex = value),
                              itemBuilder: (_, index) => Image.network(
                                photos[index],
                                fit: BoxFit.cover,
                                width: double.infinity,
                                errorBuilder: (_, _, _) =>
                                    const _AdoptionPhotoPlaceholder(),
                              ),
                            ),
                            if (photos.length > 1)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 12),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 9,
                                    vertical: 6,
                                  ),
                                  decoration: BoxDecoration(
                                    color: Colors.black45,
                                    borderRadius: BorderRadius.circular(99),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      for (var i = 0; i < photos.length; i++)
                                        AnimatedContainer(
                                          duration: const Duration(
                                            milliseconds: 180,
                                          ),
                                          width: i == _photoIndex ? 18 : 6,
                                          height: 6,
                                          margin: const EdgeInsets.symmetric(
                                            horizontal: 2,
                                          ),
                                          decoration: BoxDecoration(
                                            color: i == _photoIndex
                                                ? Colors.white
                                                : Colors.white54,
                                            borderRadius: BorderRadius.circular(
                                              9,
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ),
                          ],
                        ),
                ),
              ),
            ),
            const SizedBox(height: 22),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${pet['nombre'] ?? 'Mascota'}',
                        style: const TextStyle(
                          color: petInk,
                          fontSize: 30,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        _petKind(widget.publication),
                        style: const TextStyle(
                          color: accountMuted,
                          fontSize: 16,
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 7,
                  ),
                  decoration: BoxDecoration(
                    color: _mint,
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: const Text(
                    'En adopción',
                    style: TextStyle(
                      color: _mintText,
                      fontSize: 12,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 22),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 2.15,
              children: [
                for (final trait in traits) _TraitCard(trait.$1, trait.$2),
              ],
            ),
            const SizedBox(height: 24),
            const Text(
              'Sobre esta mascota',
              style: TextStyle(
                color: petInk,
                fontSize: 19,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              '${widget.publication['descripcion'] ?? 'El refugio no agregó una descripción.'}',
              style: const TextStyle(
                color: accountMuted,
                fontSize: 15,
                height: 1.5,
              ),
            ),
            if ('${pet['senas_particulares'] ?? ''}'.trim().isNotEmpty) ...[
              const SizedBox(height: 14),
              Text(
                'Señas particulares: ${pet['senas_particulares']}',
                style: const TextStyle(
                  color: petInk,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
            const SizedBox(height: 24),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: petSurface,
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: _edge),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 46,
                    height: 46,
                    decoration: BoxDecoration(
                      color: _mint,
                      borderRadius: BorderRadius.circular(15),
                    ),
                    child: const Icon(Icons.verified_rounded, color: _mintText),
                  ),
                  const SizedBox(width: 13),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${organization['nombre'] ?? 'Publicación verificada'}',
                          style: const TextStyle(
                            color: petInk,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        const SizedBox(height: 3),
                        const Text(
                          'Refugio verificado por PetID',
                          style: TextStyle(
                            color: _mintText,
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        if ('${organization['direccion'] ?? ''}'
                            .trim()
                            .isNotEmpty) ...[
                          const SizedBox(height: 5),
                          Text(
                            '${organization['direccion']}',
                            style: const TextStyle(
                              color: accountMuted,
                              fontSize: 13,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 10, 20, 14),
          child: FilledButton.icon(
            onPressed: _requested ? null : _request,
            icon: Icon(
              _requested
                  ? Icons.check_circle_outline_rounded
                  : Icons.favorite_rounded,
            ),
            label: Text(_requested ? 'Solicitud enviada' : 'Quiero adoptar'),
          ),
        ),
      ),
    );
  }
}

class _AdoptionRequestSheet extends StatefulWidget {
  const _AdoptionRequestSheet({
    required this.publicationId,
    required this.petName,
  });

  final Object? publicationId;
  final String petName;

  @override
  State<_AdoptionRequestSheet> createState() => _AdoptionRequestSheetState();
}

class _AdoptionRequestSheetState extends State<_AdoptionRequestSheet> {
  final _message = TextEditingController();
  bool _sending = false;
  String? _error;

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      final message = _message.text.trim();
      await context.read<Session>().authRequest(
        'POST',
        '/adopciones/publicaciones/${widget.publicationId}/solicitudes',
        body: {'mensaje': message.isEmpty ? null : message},
      );
      if (!mounted) return;
      showPetToast(
        context,
        'Tu solicitud fue enviada al refugio.',
        type: PetToastType.success,
      );
      Navigator.of(context).pop(true);
    } on ApiError catch (error) {
      if (mounted) setState(() => _error = error.message);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(20, 12, 20, 18 + petSheetBottomInset(context)),
    child: SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Solicitar adoptar a ${widget.petName}',
                  style: const TextStyle(
                    color: petInk,
                    fontSize: 22,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              IconButton(
                tooltip: 'Cerrar',
                onPressed: _sending ? null : () => Navigator.of(context).pop(),
                icon: const Icon(Icons.close_rounded),
              ),
            ],
          ),
          const SizedBox(height: 7),
          const Text(
            'Cuéntale al refugio brevemente por qué deseas adoptar. El mensaje es opcional.',
            style: TextStyle(color: accountMuted, height: 1.4),
          ),
          const SizedBox(height: 18),
          TextField(
            controller: _message,
            enabled: !_sending,
            minLines: 4,
            maxLines: 7,
            maxLength: 3000,
            decoration: const InputDecoration(
              hintText:
                  'Ej.: Tenemos un hogar tranquilo y experiencia cuidando mascotas…',
              alignLabelWithHint: true,
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(
              _error!,
              style: const TextStyle(
                color: DualColor(0xFFB42318, 0xFFFF8F87),
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: _sending ? null : _send,
            icon: _sending
                ? const SizedBox.square(
                    dimension: 19,
                    child: CircularProgressIndicator(
                      strokeWidth: 2.2,
                      color: Colors.white,
                    ),
                  )
                : const Icon(Icons.send_rounded),
            label: Text(_sending ? 'Enviando…' : 'Enviar solicitud'),
          ),
        ],
      ),
    ),
  );
}

class _RequestCard extends StatelessWidget {
  const _RequestCard({required this.request, this.onCancel});
  final Map<String, dynamic> request;
  final VoidCallback? onCancel;

  @override
  Widget build(BuildContext context) {
    final publication = _map(request['publicacion']);
    final pet = _pet(publication);
    final organization = _map(publication['organizacion']);
    final photo = _photoUrl(context, publication);
    final style = _statusStyle(request['estado']);
    return Container(
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: petSurface,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: _edge),
      ),
      child: Column(
        children: [
          Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: SizedBox.square(
                  dimension: 76,
                  child: photo == null
                      ? const _AdoptionPhotoPlaceholder()
                      : Image.network(
                          photo,
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) =>
                              const _AdoptionPhotoPlaceholder(),
                        ),
                ),
              ),
              const SizedBox(width: 13),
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
                        fontSize: 18,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '${organization['nombre'] ?? _petKind(publication)}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: accountMuted, fontSize: 13),
                    ),
                    const SizedBox(height: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 9,
                        vertical: 5,
                      ),
                      decoration: BoxDecoration(
                        color: style.background,
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(style.icon, color: style.foreground, size: 15),
                          const SizedBox(width: 5),
                          Text(
                            _statusLabel(request['estado']),
                            style: TextStyle(
                              color: style.foreground,
                              fontSize: 12,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (onCancel != null) ...[
            const SizedBox(height: 12),
            const Divider(height: 1),
            Align(
              alignment: Alignment.centerRight,
              child: TextButton(
                onPressed: onCancel,
                child: const Text('Cancelar solicitud'),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _TraitCard extends StatelessWidget {
  const _TraitCard(this.label, this.value);
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
    decoration: BoxDecoration(
      color: petSurface,
      borderRadius: BorderRadius.circular(18),
      border: Border.all(color: _edge),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Text(label, style: const TextStyle(color: accountMuted, fontSize: 12)),
        const SizedBox(height: 3),
        Text(
          value,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(color: petInk, fontWeight: FontWeight.w900),
        ),
      ],
    ),
  );
}

class _AdoptionPhotoPlaceholder extends StatelessWidget {
  const _AdoptionPhotoPlaceholder();

  @override
  Widget build(BuildContext context) => const ColoredBox(
    color: DualColor(0xFFFDE1D1, 0xFF352820),
    child: Center(child: Icon(Icons.pets_rounded, color: petOrange, size: 52)),
  );
}

class _AdoptionLoading extends StatelessWidget {
  const _AdoptionLoading();

  @override
  Widget build(BuildContext context) => Container(
    height: 310,
    decoration: BoxDecoration(
      color: petSurface,
      borderRadius: BorderRadius.circular(24),
      border: Border.all(color: _edge),
    ),
    child: const Center(child: CircularProgressIndicator(color: petOrange)),
  );
}

class _AdoptionMessage extends StatelessWidget {
  const _AdoptionMessage({
    required this.icon,
    required this.title,
    required this.text,
    this.action,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String text;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(24),
    decoration: BoxDecoration(
      color: petSurface,
      borderRadius: BorderRadius.circular(24),
      border: Border.all(color: _edge),
    ),
    child: Column(
      children: [
        Container(
          width: 58,
          height: 58,
          decoration: const BoxDecoration(color: _mint, shape: BoxShape.circle),
          child: Icon(icon, color: _mintText, size: 29),
        ),
        const SizedBox(height: 14),
        Text(
          title,
          textAlign: TextAlign.center,
          style: const TextStyle(
            color: petInk,
            fontSize: 18,
            fontWeight: FontWeight.w900,
          ),
        ),
        const SizedBox(height: 6),
        Text(
          text,
          textAlign: TextAlign.center,
          style: const TextStyle(color: accountMuted, height: 1.4),
        ),
        if (action != null) ...[
          const SizedBox(height: 12),
          TextButton(onPressed: onAction, child: Text(action!)),
        ],
      ],
    ),
  );
}
