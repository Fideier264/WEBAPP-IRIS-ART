import { CameraView, useCameraPermissions } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Image,
  Linking,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Slider from '@react-native-community/slider';
import * as ImagePicker from 'expo-image-picker';

import { AppBottomBar } from '@/components/AppBottomBar';
import { LegalDisclaimer } from '@/components/LegalDisclaimer';
import { useAppColors } from '@/lib/appTheme';
import { ACCOUNT_HEADER_CLEARANCE, BOTTOM_BAR_CLEARANCE, HEADER_BACK_CHIP_MIN_WIDTH } from '@/constants/Layout';
import { useT } from '@/lib/i18n';

type CaptureState =
  | { kind: 'camera' }
  | { kind: 'preview'; uri: string };

type DragState = {
  cxPx: number;
  cyPx: number;
  minCx: number;
  maxCx: number;
  minCy: number;
  maxCy: number;
};

export default function CaptureScreen() {
  const c = useAppColors();
  const scheme = c.isDarkPage ? 'dark' : 'light';
  const t = useT();

  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [state, setState] = useState<CaptureState>({ kind: 'camera' });
  const [torchOn, setTorchOn] = useState(false);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [isCapturing, setIsCapturing] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const [zoom, setZoom] = useState(0.3); // 0..1, ~1.5–2x default
  const { width: windowW, height: windowH } = useWindowDimensions();
  const compact = windowH < 780 || Platform.OS === 'android';
  // Reserve space for header/tools/zoom/shutter/bottom bar so camera never covers controls.
  const reservedChrome = Platform.OS === 'android' ? 340 : 300;
  const maxByHeight = Math.max(180, windowH - reservedChrome);
  const maxByWidth = Math.max(180, windowW - 36);
  const cameraStageSize = Math.min(
    compact ? 280 : 360,
    maxByWidth,
    maxByHeight
  );
  const isPreview = state.kind === 'preview';
  const stageSize = isPreview
    ? Math.min(Math.round(cameraStageSize * (compact ? 0.72 : 0.78)), compact ? 240 : 280)
    : cameraStageSize;
  const exampleMaxHeight = compact ? 72 : 100;
  const [cropRect, setCropRect] = useState<{ cx: number; cy: number; scale: number }>({
    cx: 0.5,
    cy: 0.5,
    scale: 1,
  });
  const cropRectRef = useRef(cropRect);
  cropRectRef.current = cropRect;

  const canUseCamera = permission?.granted === true;
  // After the user denies once, iOS will not show the system dialog again.
  const cameraBlocked = permission != null && permission.granted === false && permission.canAskAgain === false;

  const onRequestCameraAccess = useCallback(async () => {
    if (cameraBlocked) {
      try {
        await Linking.openSettings();
      } catch {
        Alert.alert(t('capture.permissionNeeded'), t('capture.permissionBlockedBody'));
      }
      return;
    }
    await requestPermission();
  }, [cameraBlocked, requestPermission, t]);

  // Refresh permission status when returning from Settings (do not re-prompt).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        void getPermission();
      }
    });
    return () => sub.remove();
  }, [getPermission]);

  const cropAspect = 4 / 3;
  const baseRectW = stageSize * 0.84;
  const rectW = Math.min(stageSize * 0.96, baseRectW * cropRect.scale);
  const rectH = Math.min(stageSize * 0.92, rectW / cropAspect);
  const rectLeft = stageSize * cropRect.cx - rectW / 2;
  const rectTop = stageSize * cropRect.cy - rectH / 2;

  const previewRectStyle = useMemo(
    () => ({
      left: rectLeft,
      top: rectTop,
      width: rectW,
      height: rectH,
    }),
    [rectLeft, rectTop, rectW, rectH]
  );

  const dragStartRef = useRef<DragState | null>(null);
  const rectResponder = useMemo(() => {
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        const cur = cropRectRef.current;
        const curW = Math.min(stageSize * 0.96, baseRectW * cur.scale);
        const curH = Math.min(stageSize * 0.92, curW / cropAspect);
        const halfW = curW / 2;
        const halfH = curH / 2;
        dragStartRef.current = {
          cxPx: stageSize * cur.cx,
          cyPx: stageSize * cur.cy,
          minCx: halfW / stageSize,
          maxCx: (stageSize - halfW) / stageSize,
          minCy: halfH / stageSize,
          maxCy: (stageSize - halfH) / stageSize,
        };
      },
      onPanResponderMove: (_, gestureState) => {
        const base = dragStartRef.current;
        if (!base) return;
        const nextCxPx = base.cxPx + gestureState.dx;
        const nextCyPx = base.cyPx + gestureState.dy;
        const nextCx = Math.max(base.minCx, Math.min(base.maxCx, nextCxPx / stageSize));
        const nextCy = Math.max(base.minCy, Math.min(base.maxCy, nextCyPx / stageSize));
        setCropRect((cur) => ({ ...cur, cx: nextCx, cy: nextCy }));
      },
      onPanResponderRelease: () => {
        dragStartRef.current = null;
      },
    });
  }, [baseRectW, cropAspect, stageSize]);

  const onTakePicture = async () => {
    if (!cameraRef.current || isCapturing) return;
    try {
      setIsCapturing(true);
      const photo = await cameraRef.current.takePictureAsync({
        quality: 1,
        skipProcessing: Platform.OS === 'android',
      });
      if (!photo?.uri) throw new Error('No photo URI returned.');
      setCropRect({ cx: 0.5, cy: 0.5, scale: 1 });
      setState({ kind: 'preview', uri: photo.uri });
    } catch (e) {
      Alert.alert(t('capture.cameraError'), e instanceof Error ? e.message : t('common.errorGeneric'));
    } finally {
      setIsCapturing(false);
    }
  };

  const pickFromGallery = async () => {
    if (isPicking) return;
    try {
      setIsPicking(true);
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('capture.permissionNeeded'), t('capture.permissionPhotos'));
        return;
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 1,
      });

      if (res.canceled) return;
      const uri = res.assets?.[0]?.uri;
      if (!uri) throw new Error('No image selected.');
      setCropRect({ cx: 0.5, cy: 0.5, scale: 1 });
      setState({ kind: 'preview', uri });
    } catch (e) {
      Alert.alert(t('capture.uploadError'), e instanceof Error ? e.message : t('common.errorGeneric'));
    } finally {
      setIsPicking(false);
    }
  };

  const onConfirm = () => {
    if (state.kind !== 'preview') return;
    // pass normalized rectangle for eye crop
    const x = rectLeft / stageSize;
    const y = rectTop / stageSize;
    const w = rectW / stageSize;
    const h = rectH / stageSize;
    router.push({
      pathname: '/iris',
      params: {
        uri: state.uri,
        cropX: String(Math.max(0, Math.min(1, x))),
        cropY: String(Math.max(0, Math.min(1, y))),
        cropW: String(Math.max(0.1, Math.min(1, w))),
        cropH: String(Math.max(0.1, Math.min(1, h))),
      },
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: c.background }]}>
      <LinearGradient
        colors={
          scheme === 'dark'
            ? ['rgba(0,0,0,0.75)', 'rgba(0,0,0,0.20)', 'rgba(0,0,0,0.75)']
            : ['rgba(10,11,16,0.28)', 'rgba(10,11,16,0.06)', 'rgba(10,11,16,0.28)']
        }
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={[styles.content, { paddingBottom: BOTTOM_BAR_CLEARANCE }]}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.chip,
              { borderColor: c.border, backgroundColor: c.surface },
              pressed && { opacity: 0.85 },
            ]}>
            <Text style={[styles.chipText, { color: c.text }]}>{t('capture.back')}</Text>
          </Pressable>
          <View style={{ width: ACCOUNT_HEADER_CLEARANCE }} />
        </View>

        <View style={styles.toolRow}>
          {!isPreview && canUseCamera ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={() => void pickFromGallery()}
                disabled={isPicking}
                style={({ pressed }) => [
                  styles.chip,
                  { borderColor: c.border, backgroundColor: c.surface },
                  pressed && { opacity: 0.85 },
                ]}>
                <Text style={[styles.chipText, { color: c.text }]}>
                  {isPicking ? t('capture.uploading') : t('capture.upload')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setFacing((v) => {
                    const next = v === 'back' ? 'front' : 'back';
                    if (next === 'front') setTorchOn(false);
                    return next;
                  });
                }}
                style={({ pressed }) => [
                  styles.chip,
                  { borderColor: c.border, backgroundColor: c.surface },
                  pressed && { opacity: 0.85 },
                ]}>
                <Text style={[styles.chipText, { color: c.text }]}>{t('capture.flipCamera')}</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (facing === 'front') return;
                  setTorchOn((v) => !v);
                }}
                disabled={facing === 'front'}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    borderColor: c.border,
                    backgroundColor: c.surface,
                    opacity: facing === 'front' ? 0.45 : pressed ? 0.85 : 1,
                  },
                ]}>
                <Text style={[styles.chipText, { color: c.text }]}>
                  {torchOn ? t('capture.torchOn') : t('capture.torchOff')}
                </Text>
              </Pressable>
            </>
          ) : null}
        </View>

        <View style={styles.stage}>
          {state.kind === 'preview' ? (
            <View style={[styles.previewWrap, { width: stageSize, height: stageSize }]}>
              <Image source={{ uri: state.uri }} style={styles.preview} resizeMode="cover" />
              <View {...rectResponder.panHandlers} style={[styles.cropRect, previewRectStyle]} />
            </View>
          ) : !canUseCamera ? (
            <View style={[styles.permissionCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.permissionTitle, { color: c.text }]}>{t('capture.permissionTitle')}</Text>
              <Text
                style={[
                  styles.permissionBody,
                  { color: c.muted },
                ]}>
                {cameraBlocked ? t('capture.permissionBlockedBody') : t('capture.permissionBody')}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => void onRequestCameraAccess()}
                style={({ pressed }) => [
                  styles.permissionButton,
                  { backgroundColor: c.tint, opacity: pressed ? 0.9 : 1 },
                ]}>
                <Text style={styles.permissionButtonText}>
                  {cameraBlocked ? t('capture.openSettings') : t('capture.allowCamera')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void pickFromGallery()}
                disabled={isPicking}
                style={({ pressed }) => [
                  styles.permissionButton,
                  { backgroundColor: c.surfaceAlt, borderColor: c.border, opacity: pressed ? 0.92 : 1, borderWidth: StyleSheet.hairlineWidth },
                ]}>
                <Text style={[styles.permissionButtonText, { color: c.text }]}>
                  {isPicking ? t('capture.uploading') : t('capture.uploadInstead')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={[styles.cameraWrap, { width: stageSize, height: stageSize }]}>
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing={facing}
                enableTorch={facing === 'back' && torchOn}
                // expo-camera zoom is 0..1; keep within safe bounds
                zoom={Math.max(0, Math.min(1, zoom))}
              />
              <View pointerEvents="none" style={styles.eyeRectGuide} />
              <Text
                style={[
                  styles.hint,
                  { color: scheme === 'dark' ? 'rgba(243,245,255,0.70)' : 'rgba(10,11,16,0.70)' },
                ]}>
                {t('capture.hint')}
              </Text>
            </View>
          )}
        </View>

        {state.kind === 'camera' && canUseCamera ? (
          <View style={styles.zoomRow}>
            <Text style={[styles.zoomLabel, { color: c.pageMuted }]}>
              {t('capture.zoom')} {(1 + zoom * 3).toFixed(1)}×
            </Text>
            <Slider
              style={styles.slider}
              minimumValue={0}
              maximumValue={1}
              value={zoom}
              onValueChange={setZoom}
              minimumTrackTintColor={c.tint}
              maximumTrackTintColor={scheme === 'dark' ? 'rgba(243,245,255,0.25)' : 'rgba(10,11,16,0.25)'}
              thumbTintColor={c.tint}
            />
          </View>
        ) : null}

        {state.kind === 'camera' ? (
          <View style={styles.disclaimerWrap}>
            <LegalDisclaimer variant="capture" compact />
          </View>
        ) : null}

        <View style={styles.controls}>
          {state.kind === 'preview' ? (
            <>
              <View style={[styles.cropPanel, compact && styles.cropPanelCompact]}>
                <Text style={[styles.cropTitle, compact && styles.cropTitleCompact, { color: '#F3F5FF' }]}>
                  {t('capture.cropTitle')}
                </Text>
                <Text
                  style={[styles.cropHint, compact && styles.cropHintCompact, { color: 'rgba(243,245,255,0.72)' }]}
                  numberOfLines={compact ? 1 : 2}>
                  {t('capture.cropHint')}
                </Text>
                <Slider
                  style={[styles.cropSlider, compact && styles.cropSliderCompact]}
                  minimumValue={0.62}
                  maximumValue={1.12}
                  value={cropRect.scale}
                  onValueChange={(v) =>
                    setCropRect((cur) => {
                      const scale = v;
                      const nextW = Math.min(stageSize * 0.96, baseRectW * scale);
                      const nextH = Math.min(stageSize * 0.92, nextW / cropAspect);
                      const halfW = nextW / 2;
                      const halfH = nextH / 2;
                      const minCx = halfW / stageSize;
                      const maxCx = (stageSize - halfW) / stageSize;
                      const minCy = halfH / stageSize;
                      const maxCy = (stageSize - halfH) / stageSize;
                      return {
                        ...cur,
                        scale,
                        cx: Math.max(minCx, Math.min(maxCx, cur.cx)),
                        cy: Math.max(minCy, Math.min(maxCy, cur.cy)),
                      };
                    })
                  }
                  minimumTrackTintColor={c.tint}
                  maximumTrackTintColor={scheme === 'dark' ? 'rgba(243,245,255,0.25)' : 'rgba(10,11,16,0.25)'}
                  thumbTintColor={c.tint}
                />
                <Text style={[styles.exampleCaption, compact && styles.exampleCaptionCompact]}>
                  {t('capture.exampleCaption')}
                </Text>
                <View
                  style={[
                    styles.exampleFrame,
                    compact && styles.exampleFrameCompact,
                    { borderColor: c.border, backgroundColor: c.surfaceAlt, maxHeight: exampleMaxHeight },
                  ]}>
                  <Image
                    source={require('@/assets/crop-eye-example.png')}
                    style={styles.exampleImage}
                    resizeMode="cover"
                    accessibilityLabel={t('capture.exampleCaption')}
                  />
                </View>
              </View>
              <View style={styles.previewButtonsRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setState({ kind: 'camera' })}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    { borderColor: c.border, backgroundColor: c.surface },
                    pressed && { opacity: 0.9 },
                  ]}>
                  <Text style={[styles.secondaryText, { color: c.text }]}>{t('capture.retake')}</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={onConfirm}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: c.tint, opacity: pressed ? 0.9 : 1 },
                  ]}>
                  <Text style={styles.primaryText}>{t('capture.usePhoto')}</Text>
                </Pressable>
              </View>
            </>
          ) : canUseCamera ? (
            <View style={styles.shutterRow}>
              <Pressable
                accessibilityRole="button"
                onPress={onTakePicture}
                disabled={isCapturing}
                style={({ pressed }) => [
                  styles.shutter,
                  { borderColor: 'rgba(255,255,255,0.28)' },
                  (pressed || isCapturing) && { transform: [{ scale: 0.98 }] },
                ]}>
                <View style={[styles.shutterInner, { backgroundColor: c.tint }]} />
              </Pressable>
            </View>
          ) : null}
        </View>
        </View>
        <AppBottomBar active="scan" />
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1, paddingHorizontal: 18, paddingTop: 10, paddingBottom: 0 },
  content: { flex: 1, justifyContent: 'flex-start', gap: 6 },
  disclaimerWrap: { width: '100%', alignSelf: 'stretch' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  toolRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingRight: 4 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    minWidth: HEADER_BACK_CHIP_MIN_WIDTH,
    alignItems: 'center',
  },
  chipText: { fontSize: 13.5, fontWeight: '650' },

  stage: { flexGrow: 0, flexShrink: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 2 },
  cameraWrap: {
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewWrap: {
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  preview: { ...StyleSheet.absoluteFillObject },
  eyeRectGuide: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.78)',
    width: '84%',
    height: '58%',
    borderRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  hint: {
    position: 'absolute',
    bottom: 18,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.15,
  },

  permissionCard: {
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 10,
  },
  permissionTitle: { fontSize: 18, fontWeight: '750' },
  permissionBody: { fontSize: 13.5, lineHeight: 19.5 },
  permissionButton: {
    marginTop: 8,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  permissionButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '750' },

  zoomRow: { paddingTop: 6, paddingHorizontal: 4 },
  zoomLabel: { fontSize: 12.5, marginBottom: 2 },
  slider: { width: '100%', height: 28 },

  controls: {
    paddingTop: 4,
    marginTop: 'auto' as const,
    flexDirection: 'column',
    justifyContent: 'flex-end',
    gap: 8,
    alignItems: 'stretch',
  },
  shutterRow: { width: '100%', alignItems: 'center', justifyContent: 'center' },
  previewButtonsRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, width: '100%' },
  cropPanel: {
    width: '100%',
    backgroundColor: 'rgba(10,11,16,0.55)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 18,
    padding: 12,
    gap: 6,
  },
  cropPanelCompact: { padding: 10, gap: 4, borderRadius: 16 },
  cropTitle: { fontSize: 14, fontWeight: '900' },
  cropTitleCompact: { fontSize: 13.5 },
  cropHint: { fontSize: 12, fontWeight: '700', lineHeight: 16 },
  cropHintCompact: { fontSize: 11.5, lineHeight: 15 },
  cropSlider: { width: '100%', height: 28 },
  cropSliderCompact: { height: 24 },
  exampleCaption: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '750',
    textAlign: 'center',
    color: 'rgba(243,245,255,0.82)',
  },
  exampleCaptionCompact: { fontSize: 11.5, marginTop: 0 },
  exampleFrame: {
    width: '68%',
    aspectRatio: 4 / 3,
    alignSelf: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    overflow: 'hidden',
  },
  exampleFrameCompact: { width: '62%', borderRadius: 12 },
  exampleImage: {
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  cropRect: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.92)',
    borderRadius: 18,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  shutter: {
    width: 74,
    height: 74,
    borderRadius: 74 / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 56,
    height: 56,
    borderRadius: 56 / 2,
  },
  primaryBtn: { flex: 1, borderRadius: 16, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  secondaryBtn: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  secondaryText: { fontSize: 15, fontWeight: '750' },
});
