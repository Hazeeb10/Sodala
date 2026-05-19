import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Dimensions,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';
import SodalaLogo from '../components/SodalaLogo';

const { width, height } = Dimensions.get('window');

export default function LoginScreen({ navigation }) {
  const { colors } = useTheme();
  const { loginWithPhone } = useUser();
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [countryCode, setCountryCode] = useState('+91');

  // Animations
  const logoAnim = useRef(new Animated.Value(0)).current;
  const formAnim = useRef(new Animated.Value(0)).current;
  const btnAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(200, [
      Animated.spring(logoAnim, { toValue: 1, useNativeDriver: true, tension: 50 }),
      Animated.spring(formAnim, { toValue: 1, useNativeDriver: true, tension: 50 }),
      Animated.spring(btnAnim, { toValue: 1, useNativeDriver: true, tension: 50 }),
    ]).start();
  }, []);

  const handleLogin = async () => {
    const fullPhone = countryCode + phone.replace(/\s/g, '');
    if (phone.length < 10) {
      Alert.alert('Invalid Number', 'Please enter a valid phone number');
      return;
    }

    setLoading(true);
    try {
      const result = await loginWithPhone(fullPhone);
      if (result.isNew) {
        navigation.replace('ProfileSetup');
      } else {
        navigation.replace('Main');
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to login. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient
      colors={[colors.background, colors.surface, colors.background]}
      style={styles.container}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.content}>
          {/* Logo Section */}
          <Animated.View
            style={[
              styles.logoSection,
              {
                opacity: logoAnim,
                transform: [
                  { translateY: logoAnim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) },
                ],
              },
            ]}
          >
            <SodalaLogo size={120} />
            <Text style={[styles.appName, { color: colors.text }]}>Sodala</Text>
            <Text style={[styles.tagline, { color: colors.textSecondary }]}>
              CHAT, CONNECT, REMEMBER.
            </Text>
          </Animated.View>

          {/* Form Section */}
          <Animated.View
            style={[
              styles.formSection,
              {
                opacity: formAnim,
                transform: [
                  { translateY: formAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) },
                ],
              },
            ]}
          >
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              Enter your phone number
            </Text>
            <Text style={[styles.sublabel, { color: colors.textTertiary }]}>
              Your phone number is your unique ID
            </Text>

            <View style={[styles.phoneRow, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}>
              <TouchableOpacity style={[styles.countryCode, { borderRightColor: colors.border }]}>
                <Text style={[styles.countryText, { color: colors.text }]}>🇮🇳 {countryCode}</Text>
              </TouchableOpacity>
              <TextInput
                style={[styles.phoneInput, { color: colors.text }]}
                placeholder="Phone number"
                placeholderTextColor={colors.placeholder}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                maxLength={12}
                autoFocus
              />
            </View>
          </Animated.View>

          {/* Button */}
          <Animated.View
            style={[
              styles.btnSection,
              {
                opacity: btnAnim,
                transform: [
                  { translateY: btnAnim.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) },
                ],
              },
            ]}
          >
            <TouchableOpacity
              onPress={handleLogin}
              disabled={loading || phone.length < 10}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={phone.length >= 10 ? [colors.primary, colors.primaryDark] : [colors.surfaceElevated, colors.surfaceElevated]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.loginBtn, phone.length < 10 && { opacity: 0.5 }]}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <Text style={styles.loginBtnText}>Continue</Text>
                    <Ionicons name="arrow-forward" size={20} color="#FFFFFF" style={{ marginLeft: 8 }} />
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>

          {/* Footer */}
          <View style={styles.footer}>
            <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
            <Text style={[styles.footerText, { color: colors.textTertiary }]}>
              Private & secure for your friend group
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: 50,
  },
  appName: {
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: -1,
  },
  tagline: {
    fontSize: 16,
    marginTop: 6,
  },
  formSection: {
    marginBottom: 30,
  },
  label: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 6,
  },
  sublabel: {
    fontSize: 14,
    marginBottom: 20,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
    overflow: 'hidden',
    height: 56,
  },
  countryCode: {
    paddingHorizontal: 16,
    height: '100%',
    justifyContent: 'center',
    borderRightWidth: 1,
  },
  countryText: {
    fontSize: 16,
    fontWeight: '600',
  },
  phoneInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '500',
    paddingHorizontal: 16,
    letterSpacing: 1,
  },
  btnSection: {
    marginBottom: 30,
  },
  loginBtn: {
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#A78BFA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerText: {
    fontSize: 13,
    marginLeft: 6,
  },
});
