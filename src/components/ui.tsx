/** Ortak yapı taşları: metin, düğme, kart, rozet, durum ekranları, filigran. */
import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, glass, radius } from '../theme';
import { Icon, type IconName } from './Icon';

type Weight = keyof typeof fonts;

export function T({
  weight = 'medium',
  size = 14,
  color = colors.text,
  style,
  ...rest
}: TextProps & { weight?: Weight; size?: number; color?: string }) {
  return (
    <Text
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[{ fontFamily: fonts[weight], fontSize: size, color }, style as TextStyle]}
    />
  );
}

/** Bölüm başlığı: ekran başlığının bir altı, kart başlığının bir üstü */
export function Heading({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return (
    <T weight="extrabold" size={16} accessibilityRole="header" style={[{ letterSpacing: -0.2 }, style]}>
      {children}
    </T>
  );
}

type BtnVariant = 'navy' | 'gold' | 'ghost' | 'sand' | 'outlineWarn' | 'whatsapp';

const btnColors: Record<BtnVariant, { bg: string; fg: string; border?: string }> = {
  navy: { bg: colors.navy, fg: '#FFFFFF' },
  gold: { bg: colors.gold, fg: colors.navy },
  ghost: { bg: 'transparent', fg: '#FFFFFF', border: 'rgba(255,255,255,0.2)' },
  sand: { bg: colors.sand, fg: colors.text },
  outlineWarn: { bg: 'transparent', fg: colors.warnText, border: colors.warnText },
  whatsapp: { bg: colors.whatsapp, fg: '#FFFFFF' },
};

export function Button({
  label,
  onPress,
  variant = 'navy',
  icon,
  iconColor,
  loading,
  disabled,
  style,
  height = 54,
}: {
  label: string;
  onPress?: () => void;
  variant?: BtnVariant;
  icon?: IconName;
  iconColor?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  height?: number;
}) {
  const c = btnColors[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        variant === 'sand' && glass.tint,
        { height, backgroundColor: c.bg, borderColor: c.border ?? 'transparent', borderWidth: c.border ? 1.5 : 0 },
        (pressed || disabled) && { opacity: 0.7 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={c.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={20} color={iconColor ?? c.fg} /> : null}
          <T weight="extrabold" size={15} color={c.fg}>
            {label}
          </T>
        </>
      )}
    </Pressable>
  );
}

export function Card({ children, style, padded = true }: { children: ReactNode; style?: ViewStyle; padded?: boolean }) {
  return <View style={[styles.card, padded && { padding: 16 }, style]}>{children}</View>;
}

export function PressableCard({ children, style, ...rest }: PressableProps & { children: ReactNode; style?: ViewStyle }) {
  return (
    <Pressable {...rest} style={({ pressed }) => [styles.card, { padding: 16 }, style, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

export type Tone = 'warn' | 'ok' | 'neutral' | 'info';
const tones: Record<Tone, { bg: string; fg: string }> = {
  warn: { bg: colors.warnBg, fg: colors.warnText },
  ok: { bg: colors.okBg, fg: colors.okText },
  neutral: { bg: colors.divider, fg: colors.muted },
  info: { bg: colors.infoBg, fg: colors.text },
};

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const t = tones[tone];
  return (
    <View style={{ backgroundColor: t.bg, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 }}>
      <T weight="extrabold" size={11} color={t.fg}>
        {label}
      </T>
    </View>
  );
}

export function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <T weight="semibold" size={14} color={colors.muted} style={{ flexShrink: 1 }}>
        {label}
      </T>
      <T weight="extrabold" size={14} style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </T>
    </View>
  );
}

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.text} />
    </View>
  );
}

export function ErrorView({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={[styles.center, { gap: 14, padding: 24 }]}>
      <Icon name="warning" size={28} color={colors.warnText} />
      <T weight="bold" size={15} style={{ textAlign: 'center' }}>
        {message}
      </T>
      {onRetry ? <Button label="Tekrar dene" onPress={onRetry} height={44} style={{ paddingHorizontal: 24 }} /> : null}
    </View>
  );
}

export function EmptyView({ title, body }: { title: string; body?: string }) {
  return (
    <View style={styles.empty}>
      <Image source={require('../../assets/logo-mark.png')} style={{ width: 56, height: 51, opacity: 0.85 }} contentFit="contain" />
      <T weight="bold" size={14} style={{ textAlign: 'center' }}>
        {title}
      </T>
      {body ? (
        <T size={12} color={colors.muted} style={{ textAlign: 'center', lineHeight: 18 }}>
          {body}
        </T>
      ) : null}
    </View>
  );
}

/**
 * Sağ üst köşedeki soluk logo. Taslakta görüldüğü gibi içeriğin ARKASINDA
 * durur: bulunduğu kabın ilk çocuğu olarak verilir ve dokunmaları geçirir.
 */
export function Watermark({ top = -22 }: { top?: number }) {
  return (
    <Image
      source={require('../../assets/logo-mark.png')}
      style={[styles.watermark, { top }]}
      contentFit="contain"
      pointerEvents="none"
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  card: { ...glass.card, borderRadius: radius.lg },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, gap: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
  },
  watermark: { position: 'absolute', right: -36, width: 170, height: 155, opacity: 0.14 },
});
