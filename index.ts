/**
 * Giriş noktası: Android widget görevi uygulama arayüzünden önce kaydedilmeli
 * (widget uygulama kapalıyken de çizilir), sonra Expo Router başlar.
 */
import { registerWidget } from './src/widgets/register';

registerWidget();

// eslint-disable-next-line import/first
import 'expo-router/entry';
