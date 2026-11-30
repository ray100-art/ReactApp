import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/context/auth';

export default function AboutScreen() {
  const [count, setCount] = useState(0);
  const { signOut } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.title}>About Me</Text>
      <Text style={styles.body}>This is my first React Native page!</Text>

      <Pressable style={styles.button} onPress={() => setCount(count + 1)}>
        <Text style={styles.buttonText}>Tap me</Text>
      </Pressable>

      <Text style={styles.body}>You tapped {count} times</Text>

      <Pressable onPress={signOut} hitSlop={8}>
        <Text style={styles.signOut}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24,
    backgroundColor: '#ffffff',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#111111',
  },
  body: {
    fontSize: 16,
    color: '#444444',
  },
  button: {
    backgroundColor: '#208AEF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  signOut: {
    marginTop: 24,
    fontSize: 16,
    fontWeight: '600',
    color: '#DC2626',
  },
});
