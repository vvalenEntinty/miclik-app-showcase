import { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Modal, Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../constants/colors';
import { useTutorialStore } from '../store/tutorialStore';

// ─── DIMENSIONES ─────────────────────────────────────────

const { width: W, height: H } = Dimensions.get('window');
const TAB_H = 49; // altura estándar de la tab bar sin safe area

// Padding alrededor del área resaltada (crea espacio visual entre el
// componente y el borde del spotlight)
const TAB_PAD    = 4;   // tabs — sólo leve, el borde cabe justo
const TARGET_PAD = 14;  // cards y filas — más holgado para compensar offsets de layout

// ─── PASOS DEL TUTORIAL ──────────────────────────────────

type Spotlight =
  | { tipo: 'fullscreen' }
  | { tipo: 'tab'; tabIndex: number }
  | { tipo: 'region'; y: number; height: number }
  | { tipo: 'target'; targetId: string };

interface Paso {
  titulo: string;
  descripcion: string;
  spotlight: Spotlight;
  navegarA?: string;
  tooltipPos: 'center' | 'above' | 'below';
}

const PASOS: Paso[] = [
  {
    titulo: '¡Bienvenido a MiClik!',
    descripcion: 'Te mostramos cómo funciona la app en unos pasos simples. Podés saltar el tutorial en cualquier momento.',
    spotlight: { tipo: 'fullscreen' },
    tooltipPos: 'center',
  },
  {
    titulo: 'Inicio',
    descripcion: 'Tu pantalla principal. Acá ves un resumen de tus créditos activos, cuotas vencidas y el próximo vencimiento.',
    spotlight: { tipo: 'tab', tabIndex: 0 },
    navegarA: '/(cliente)',
    tooltipPos: 'above',
  },
  {
    titulo: 'Tu resumen financiero',
    descripcion: 'Estas tarjetas te muestran de un vistazo cuánto debés, cuántas cuotas vencidas tenés y cuándo vence la próxima.',
    spotlight: { tipo: 'target', targetId: 'inicio-cards' },
    navegarA: '/(cliente)',
    tooltipPos: 'below',
  },
  {
    titulo: 'Créditos',
    descripcion: 'Todos tus préstamos en un solo lugar. Tocá cualquiera para ver sus cuotas y realizar un pago.',
    spotlight: { tipo: 'tab', tabIndex: 1 },
    navegarA: '/(cliente)/creditos',
    tooltipPos: 'above',
  },
  {
    titulo: 'Tus préstamos',
    descripcion: 'Cada tarjeta es un préstamo activo. Expandila para ver el detalle de cuotas, montos y fechas de vencimiento.',
    spotlight: { tipo: 'target', targetId: 'creditos-lista' },
    navegarA: '/(cliente)/creditos',
    tooltipPos: 'below',
  },
  {
    titulo: 'Mis Puntos',
    descripcion: 'Cada cuota que pagás te suma Puntos MiClik. Acumulalos y canjeálos por descuentos o efectivo.',
    spotlight: { tipo: 'tab', tabIndex: 2 },
    navegarA: '/(cliente)/puntos',
    tooltipPos: 'above',
  },
  {
    titulo: 'Tus acciones',
    descripcion: 'Desde acá podés ver el historial de puntos, hacer staking para que rindan más, o canjearlos por beneficios.',
    spotlight: { tipo: 'target', targetId: 'puntos-acciones' },
    navegarA: '/(cliente)/puntos',
    tooltipPos: 'above',
  },
  {
    titulo: 'Perfil',
    descripcion: 'Tu información personal. Podés actualizar tu teléfono de contacto y cerrar sesión cuando quieras.',
    spotlight: { tipo: 'tab', tabIndex: 3 },
    navegarA: '/(cliente)/perfil',
    tooltipPos: 'above',
  },
];

// ─── COMPONENTE ───────────────────────────────────────────

export default function TutorialOverlay() {
  const { activo, paso, total, siguiente, saltar, targets } = useTutorialStore();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);

  const tabBarY = H - insets.bottom - TAB_H;

  // Navegar y mostrar con delay cuando cambia el paso
  useEffect(() => {
    if (!activo) { setVisible(false); return; }

    setVisible(false);
    const stepData = PASOS[paso];

    if (stepData?.navegarA) {
      router.replace(stepData.navegarA as any);
    }

    // Delay extra para 'target': da tiempo a que el screen renderice
    // y registre su posición via measureInWindow
    const delay = stepData?.spotlight.tipo === 'target' ? 500 : 380;
    const t = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(t);
  }, [paso, activo]);

  if (!activo || !visible) return null;

  const stepData = PASOS[paso];
  if (!stepData) return null;

  // ── Calcular bounds del spotlight (con padding) ────────

  let spotX = 0, spotY = 0, spotW = W, spotH = H;
  let spotRadius = 14;
  const sp = stepData.spotlight;

  if (sp.tipo === 'tab') {
    const p = TAB_PAD;
    spotX = (W / 4) * sp.tabIndex - p;
    spotY = tabBarY - p;
    spotW = W / 4 + p * 2;
    spotH = TAB_H + insets.bottom + p; // no agregar padding abajo (borde de pantalla)
    spotRadius = 12;
  } else if (sp.tipo === 'region') {
    spotX = 0;
    spotY = sp.y;
    spotW = W;
    spotH = sp.height;
    spotRadius = 12;
  } else if (sp.tipo === 'target') {
    const t = targets[sp.targetId];
    if (t) {
      const p = TARGET_PAD;
      spotX = Math.max(0, t.x - p);
      spotY = Math.max(0, t.y - p);
      spotW = Math.min(W - spotX, t.width  + p * 2);
      spotH = t.height + p * 2;
      spotRadius = 18;
    }
  }

  // ── Calcular posición del tooltip ──────────────────────

  const TOOLTIP_H = 170;
  const TOOLTIP_MARGIN = 14;
  let tooltipY = H / 2 - TOOLTIP_H / 2;

  if (stepData.tooltipPos === 'above') {
    tooltipY = spotY - TOOLTIP_H - TOOLTIP_MARGIN;
  } else if (stepData.tooltipPos === 'below') {
    tooltipY = spotY + spotH + TOOLTIP_MARGIN;
  }

  tooltipY = Math.max(insets.top + 8, Math.min(tooltipY, H - TOOLTIP_H - insets.bottom - 8));

  const esPrimerPaso = paso === 0;
  const esUltimoPaso = paso === total - 1;
  const esFullscreen =
    sp.tipo === 'fullscreen' ||
    (sp.tipo === 'target' && !targets[sp.targetId]);

  // ── Render ────────────────────────────────────────────

  return (
    <Modal transparent visible animationType="fade">

      {/* ─── Overlay en 4 piezas con recorte ─── */}
      {!esFullscreen ? (
        <>
          {/* Arriba del spotlight */}
          <View style={[s.overlay, { height: spotY }]} />

          {/* Fila del spotlight */}
          <View style={{ flexDirection: 'row', height: spotH }}>
            <View style={[s.overlay, { width: spotX }]} />
            {/* Hueco transparente — muestra la UI real */}
            <View style={{ width: spotW }} />
            <View style={[s.overlay, { flex: 1 }]} />
          </View>

          {/* Debajo del spotlight */}
          <View style={[s.overlay, { flex: 1 }]} />

          {/* ── Borde verde resaltado ── */}
          <View
            pointerEvents="none"
            style={[s.spotlightBorder, {
              left: spotX,
              top: spotY,
              width: spotW,
              height: spotH,
              borderRadius: spotRadius,
            }]}
          />
        </>
      ) : (
        <View style={[s.overlay, StyleSheet.absoluteFillObject]} />
      )}

      {/* ─── Tooltip ─────────────────────────────────── */}
      <View style={[s.tooltip, { top: tooltipY }]}>

        {/* Progreso */}
        <View style={s.progreso}>
          {PASOS.map((_, i) => (
            <View key={i} style={[s.dot, i === paso && s.dotActivo]} />
          ))}
        </View>

        <Text style={s.titulo}>{stepData.titulo}</Text>
        <Text style={s.descripcion}>{stepData.descripcion}</Text>

        {/* Botones */}
        <View style={s.btns}>
          {!esUltimoPaso && (
            <TouchableOpacity onPress={saltar} style={s.btnSaltar}>
              <Text style={s.btnSaltarText}>Saltar tutorial</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={siguiente}
            style={[s.btnNext, esUltimoPaso && { flex: 1 }]}
          >
            <Text style={s.btnNextText}>
              {esUltimoPaso ? '¡Empezar!' : esPrimerPaso ? 'Comenzar' : 'Siguiente'}
            </Text>
            {!esUltimoPaso && (
              <MaterialCommunityIcons name="arrow-right" size={16} color={Colors.primary} />
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── STYLES ───────────────────────────────────────────────

const s = StyleSheet.create({
  overlay: {
    backgroundColor: 'rgba(0,0,0,0.70)',
    width: '100%',
  },
  spotlightBorder: {
    position: 'absolute',
    borderWidth: 3,
    borderColor: Colors.primary,
    // Glow verde (iOS shadow + Android elevation)
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 12,
    elevation: 16,
  },
  tooltip: {
    position: 'absolute',
    left: 20,
    right: 20,
    backgroundColor: Colors.white,
    borderRadius: 18,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 12,
  },
  progreso: {
    flexDirection: 'row',
    gap: 5,
    marginBottom: 12,
    alignItems: 'center',
  },
  dot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: Colors.border,
  },
  dotActivo: {
    width: 18, backgroundColor: Colors.primary,
  },
  titulo: {
    fontSize: 17, fontWeight: '800', color: Colors.text, marginBottom: 6,
  },
  descripcion: {
    fontSize: 14, color: Colors.textSecondary, lineHeight: 20, marginBottom: 16,
  },
  btns: {
    flexDirection: 'row', gap: 10, alignItems: 'center',
  },
  btnSaltar: {
    flex: 1, paddingVertical: 10, alignItems: 'center',
    borderWidth: 1.5, borderColor: Colors.border, borderRadius: 10,
  },
  btnSaltarText: {
    fontSize: 13, color: Colors.textSecondary, fontWeight: '600',
  },
  btnNext: {
    flex: 2, flexDirection: 'row', gap: 6,
    paddingVertical: 10, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#F0FDF4', borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.primary,
  },
  btnNextText: {
    fontSize: 13, fontWeight: '700', color: Colors.primary,
  },
});
