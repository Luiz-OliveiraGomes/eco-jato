import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** SÓ EM DESENVOLVIMENTO: o servidor roda no mesmo computador que serve o app. */
const computador = Platform.OS === 'web' ? location.hostname : (Constants.expoConfig?.hostUri ?? 'localhost').split(':')[0];
export const servidorLocal = `http://${computador}:8788`;
