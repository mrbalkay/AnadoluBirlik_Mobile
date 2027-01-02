import { useId } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';

import { colors, fonts } from '../theme';
import { T } from './ui';

/** Lacivert zeminli giriş ekranlarının etiketli kutusu */
export function AuthInput({ label, ...rest }: TextInputProps & { label: string }) {
  const id = useId();
  return (
    <View style={{ gap: 8 }}>
      <T weight="semibold" size={13} color={colors.onNavyMuted} nativeID={id}>
        {label}
      </T>
      <TextInput
        accessibilityLabelledBy={id}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={colors.placeholder}
        {...rest}
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: '#FFFFFF',
    paddingHorizontal: 16,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
});
