import { StyleSheet, Text, View, type ViewStyle } from 'react-native';

// Stands in for a product photo: the product's emoji on a soft colour.
// When products come from a real backend with photos, swap the inside of
// this component for an <Image> and every screen gets real pictures.
export function ProductImage({
  emoji,
  color,
  size,
  style,
}: {
  emoji: string;
  color: string;
  size: number; // emoji size; the box fills whatever space it's given
  style?: ViewStyle;
}) {
  return (
    <View
      style={[styles.box, { backgroundColor: color }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Text style={{ fontSize: size }}>{emoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
