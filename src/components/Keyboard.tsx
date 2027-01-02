/**
 * Klavye altında hiçbir alan ve düğme kalmasın.
 *
 * Android uçtan uca çizildiği için pencere klavyeyle küçülmez; boşluğu uygulama bırakır
 * (docs.expo.dev/guides/keyboard-handling). Yazı alanı olan her ekran:
 *   KeyboardArea  ekranın (ya da pencerenin) EN DIŞ kabı; başlığın altına konursa boşluk eksik hesaplanır
 *   FormScroll    içindeki kaydırma alanı; seçilen alanı altındaki düğmeyle birlikte görünür yere getirir
 */
import { useCallback, useRef, type ReactNode } from 'react';
import { type HostInstance, Keyboard, KeyboardAvoidingView, type LayoutChangeEvent, ScrollView, type ScrollViewInstance, type ScrollViewProps, TextInput, View, type ViewStyle } from 'react-native';

import { revealOffset } from '../utils/revealOffset';

export function KeyboardArea({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <KeyboardAvoidingView behavior="padding" style={[{ flex: 1 }, style]}>
      {children}
    </KeyboardAvoidingView>
  );
}

/** `below`: seçilen alanın altında görünür kalacak pay (sıradaki alan ya da düğme) */
export function FormScroll({ children, below = 96, ...rest }: ScrollViewProps & { below?: number }) {
  const box = useRef<HostInstance>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  const y = useRef(0);
  const height = useRef(0);
  const active = useRef(false);

  const reveal = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    if (!active.current || !input || !Keyboard.isVisible()) return;
    box.current?.measureInWindow((_bx, top, _bw, boxHeight) => {
      input.measureInWindow((_ix, inputTop, _iw, inputHeight) => {
        const next = revealOffset({ y: y.current, top, height: boxHeight, inputTop, inputHeight, below });
        if (next !== null) scroll.current?.scrollTo({ y: next, animated: true });
      });
    });
  }, [below]);

  const onLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    const shrank = h < height.current;
    height.current = h;
    if (shrank) requestAnimationFrame(reveal);
  };

  return (
    <View
      ref={box}
      style={{ flex: 1 }}
      onLayout={onLayout}
      onFocus={() => {
        active.current = true;
        requestAnimationFrame(reveal);
      }}
      onBlur={() => {
        active.current = false;
      }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        {...rest}
        ref={scroll}
        onScroll={(e) => {
          y.current = e.nativeEvent.contentOffset.y;
        }}
      >
        {children}
      </ScrollView>
    </View>
  );
}
