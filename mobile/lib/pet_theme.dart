import 'package:flutter/material.dart';

import 'pet_palette.dart';

import 'account_layout.dart';
import 'motion.dart';
import 'welcome.dart';

/// Sistema visual compartido de PetID. Conserva la paleta cálida y amable,
/// pero evita que cada pantalla invente sus propios radios, bordes y botones.
ThemeData petIdTheme() {
  const surfaceEdge = DualColor(0xFFEFE5E0, 0xFF3B2F27);
  final colors = ColorScheme.fromSeed(
    seedColor: petOrange,
    brightness: PetTone.dark ? Brightness.dark : Brightness.light,
    primary: petDarkOrange,
    onPrimary: Colors.white,
    secondary: const DualColor(0xFF08735F, 0xFF79F6DE),
    onSecondary: Colors.white,
    surface: petCream,
    onSurface: petInk,
    error: const DualColor(0xFFB42318, 0xFFEE8981),
  );
  final rounded16 = RoundedRectangleBorder(
    borderRadius: BorderRadius.circular(16),
  );

  return ThemeData(
    useMaterial3: true,
    colorScheme: colors,
    scaffoldBackgroundColor: petCream,
    splashFactory: InkSparkle.splashFactory,
    dividerColor: surfaceEdge,
    pageTransitionsTheme: const PageTransitionsTheme(
      builders: {
        TargetPlatform.android: PetPageTransitions(),
        TargetPlatform.iOS: PetPageTransitions(),
      },
    ),
    textTheme: const TextTheme(
      headlineSmall: TextStyle(
        color: petInk,
        fontWeight: FontWeight.w800,
        letterSpacing: -.3,
      ),
      titleLarge: TextStyle(color: petInk, fontWeight: FontWeight.w800),
      titleMedium: TextStyle(color: petInk, fontWeight: FontWeight.w700),
      bodyLarge: TextStyle(color: petInk, height: 1.35),
      bodyMedium: TextStyle(color: accountMuted, height: 1.35),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: petSurface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: accountBorder),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: accountBorder, width: 1.5),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(color: petDarkOrange, width: 2),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(16),
        borderSide: const BorderSide(
          color: DualColor(0xFFB42318, 0xFFEE8981),
          width: 1.5,
        ),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(0, 54),
        backgroundColor: petButtonOrange,
        foregroundColor: Colors.white,
        disabledBackgroundColor: const DualColor(0xFFE9DDD6, 0xFF312822),
        disabledForegroundColor: accountMuted,
        elevation: 0,
        shape: rounded16,
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(0, 52),
        foregroundColor: petDarkOrange,
        backgroundColor: petSurface,
        side: const BorderSide(color: accountBorder, width: 1.5),
        shape: rounded16,
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: petDarkOrange,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        textStyle: const TextStyle(fontWeight: FontWeight.w700),
      ),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: surfaceEdge),
      ),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: petCream,
      modalBackgroundColor: petCream,
      surfaceTintColor: Colors.transparent,
      modalBarrierColor: Color(0x850F1718),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: petCream,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.selected)
            ? Colors.white
            : const Color(0xFF8A9497),
      ),
      trackColor: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.selected)
            ? const DualColor(0xFF12B894, 0xFF7DF2D9)
            : const DualColor(0xFFE4E0DD, 0xFF2C2926),
      ),
    ),
    expansionTileTheme: const ExpansionTileThemeData(
      iconColor: accountMuted,
      collapsedIconColor: accountMuted,
      textColor: petInk,
      collapsedTextColor: petInk,
      tilePadding: EdgeInsets.symmetric(horizontal: 4),
    ),
    listTileTheme: const ListTileThemeData(
      iconColor: petDarkOrange,
      textColor: petInk,
      contentPadding: EdgeInsets.symmetric(horizontal: 16),
    ),
  );
}
