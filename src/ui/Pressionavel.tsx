import * as Haptics from 'expo-haptics';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
type Props = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; vibrar?: boolean };

/** Encolhe 3% sob o dedo. Com movimento reduzido, só a opacidade responde. */
export function Pressionavel({ style, vibrar, onPress, onPressIn, onPressOut, ...resto }: Props) {
  const reduzido = useReducedMotion();
  const dedo = useSharedValue(0);
  const estilo = useAnimatedStyle(() => ({
    opacity: 1 - dedo.get() * (reduzido ? 0.3 : 0.12),
    transform: [{ scale: reduzido ? 1 : 1 - dedo.get() * 0.03 }],
  }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...resto}
      onPressIn={(e) => {
        dedo.set(withTiming(1, { duration: 100 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        dedo.set(withTiming(0, { duration: 160 }));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (vibrar) void Haptics.selectionAsync().catch(() => undefined);
        onPress?.(e);
      }}
      style={[style, estilo]}
    />
  );
}
