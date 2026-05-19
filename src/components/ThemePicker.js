import React from 'react';
import {
  View, Text, TouchableOpacity, Modal,
  StyleSheet, Pressable,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { THEME_LIST } from '../theme/themes';

export default function ThemePicker({ visible, onClose }) {
  const { colors, colorTheme, setColorTheme } = useTheme();

  const handleSelect = (key) => {
    setColorTheme(key);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => {}}
        >
          {/* Handle */}
          <View style={[styles.handle, { backgroundColor: colors.border }]} />

          <Text style={[styles.title, { color: colors.text }]}>UI Theme</Text>
          <Text style={[styles.subtitle, { color: colors.textTertiary }]}>
            Tap a colour to apply it across the whole app
          </Text>

          {/* 2-column grid */}
          <View style={styles.grid}>
            {THEME_LIST.map((theme) => {
              const selected = colorTheme === theme.key;
              return (
                <TouchableOpacity
                  key={theme.key}
                  style={[
                    styles.card,
                    { backgroundColor: colors.surfaceElevated, borderColor: selected ? theme.swatch[0] : colors.border },
                    selected && styles.cardSelected,
                  ]}
                  onPress={() => handleSelect(theme.key)}
                  activeOpacity={0.75}
                >
                  {/* Gradient circle */}
                  <LinearGradient
                    colors={theme.swatch}
                    style={styles.circle}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  >
                    {selected && (
                      <Ionicons name="checkmark" size={20} color="#FFFFFF" />
                    )}
                  </LinearGradient>

                  {/* Label */}
                  <Text style={[
                    styles.label,
                    { color: selected ? theme.swatch[0] : colors.textSecondary },
                    selected && { fontWeight: '700' },
                  ]}>
                    {theme.label}
                  </Text>

                  {/* Active dot */}
                  {selected && (
                    <View style={[styles.activeDot, { backgroundColor: theme.swatch[0] }]} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  sheet: {
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 44,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    marginBottom: 28,
    lineHeight: 18,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '47%',
    borderRadius: 18,
    borderWidth: 2,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    position: 'relative',
  },
  cardSelected: {
    borderWidth: 2,
  },
  circle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  activeDot: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
