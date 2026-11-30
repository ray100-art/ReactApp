import { Stack } from 'expo-router';

// The screens a signed-out user can see. A Stack means new screens
// slide in on top, and the back arrow/gesture returns to the previous one.
// Headers are hidden: each screen draws its own back arrow (see AuthScreen).
export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
