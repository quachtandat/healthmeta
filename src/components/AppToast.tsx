import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

type ToastListener = (message: string) => void;
let listener: ToastListener | null = null;

export function showAppToast(message: string) {
  listener?.(message);
}

export function AppToastHost() {
  const [message, setMessage] = useState('');
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    listener = (nextMessage) => {
      setMessage(nextMessage);
      if (timeout) clearTimeout(timeout);
      timeout = setTimeout(() => setMessage(''), 2800);
    };
    return () => {
      if (timeout) clearTimeout(timeout);
      listener = null;
    };
  }, []);

  if (!message) return null;
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={styles.toast}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 19,
    right: 19,
    bottom: 108,
    zIndex: 100,
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 13,
    backgroundColor: '#294A40',
    shadowColor: '#18372B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
  },
  text: { color: '#FFFFFF', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17 },
});
