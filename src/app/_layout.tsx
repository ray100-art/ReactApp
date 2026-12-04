import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthProvider, useAuth } from '@/context/auth';
import { CartProvider } from '@/context/cart';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <AuthProvider>
      <CartProvider>
          {/* The shop is designed in light colours for now (dark mode comes later) */}
          <ThemeProvider value={DefaultTheme}>
            <AnimatedSplashOverlay />
            <RootNavigator />
          </ThemeProvider>
      </CartProvider>
    </AuthProvider>
  );
}

// Decides which screens the user is allowed to see
function RootNavigator() {
  const { isSignedIn, isLoading } = useAuth();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Anyone can browse the shop: tabs, products, categories, search */}
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="product/[id]" />
      <Stack.Screen name="category/[id]" />
      <Stack.Screen name="search" options={{ animation: 'fade' }} />

      {/* Login / sign up only while signed out. Signing in closes them and
          returns you to where you were (e.g. the cart). */}
      {/* While we're still checking for a saved sign-in (isLoading), nobody is
          redirected yet, so reopening the app on My orders doesn't bounce to Login. */}
      <Stack.Protected guard={!isSignedIn || isLoading}>
        <Stack.Screen name="(auth)" options={{ presentation: 'modal' }} />
      </Stack.Protected>

      {/* Your account's screens need you signed in; otherwise you're sent to Login */}
      <Stack.Protected guard={isSignedIn || isLoading} redirectTo="/login">
        <Stack.Screen name="checkout" />
        <Stack.Screen name="orders" />
        <Stack.Screen name="returns" />
        <Stack.Screen name="reviews" />
        <Stack.Screen name="wishlist" />
        <Stack.Screen name="addresses" />
        <Stack.Screen name="order/[id]" />
        <Stack.Screen name="edit-profile" options={{ presentation: 'modal' }} />
      </Stack.Protected>
    </Stack>
  );
}
