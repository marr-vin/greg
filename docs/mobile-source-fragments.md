# Mobile source fragments

These are the only surviving lines of the mobile app's own code, taken from error reports in `greg-native/.expo/dev/logs/start.log` (July to October 2026). Several versions of a file may appear, and some fragments were captured while the file was broken. The full source is still missing.

## Button.tsx, lines 72 to 77

```tsx
    height: 48,
    borderRadius: Theme.roundness.md,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: Theme.spacing.lg,
```

## GarageScreen.tsx, lines 79 to 84

```tsx
  const [catalogSearchQuery, setCatalogSearchQuery] = useState('');

  const filteredCatalog = PRESET_CATALOG.filter((car) => {
    const query = catalogSearchQuery.trim().toLowerCase();
    if (!query) return true;
    const fullName = `${car.make} ${car.model}`.toLowerCase();
```

## ProfileScreen.tsx, lines 119 to 124

```tsx
          </View>

          <TouchableOpacity
            style={[styles.settingRow, { borderBottomWidth: 0, paddingBottom: 0 }]}
            activeOpacity={0.7}
            onPress={() =>
```

## _layout.tsx, lines 17 to 22

```tsx
  return (
    // RevenueCatProvider wraps everything so all screens can check isPro
    <RevenueCatProvider>
      <AuthProvider>
        <VehicleProvider>
          <Stack screenOptions={{ headerShown: false }}>
```

## index.tsx, lines 46 to 51

```tsx
        return <MechanicScreen />;
      case 'profile':
        return <ProfileScreen />;
      case 'garage':
      default:
        return <GarageScreen />;
```

## src/app/index.tsx, lines 10 to 15

```tsx
  StatusBar,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

// Mock data reflecting the Greg web database and read-only state
const MOCK_CARS = [
```

## src/app/index.tsx, lines 10 to 15

```tsx
  StatusBar,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

// Mock data reflecting the Greg web database and read-only state
const MOCK_CARS = []
```

## src/app/index.tsx, lines 10 to 15

```tsx
import MechanicScreen from '../screens/MechanicScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { Ionicons } from '@expo/vector-icons';
import { useVehicles } from '../context/VehicleContext';

type TabName = 'garage' | 'vitals' | 'fuel' | 'emergency' | 'mechanics' | 'profile';
```

## src/screens/GarageScreen.tsx, lines 2 to 7

```tsx
  RefreshControl,
  ActivityIndicator,
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
```

## src/screens/GarageScreen.tsx, lines 1096 to 1098

```tsx
  },
  RefreshControl,

```

## supabase.ts, lines 11 to 16

```tsx
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
```

## supabase.ts, lines 30 to 35

```tsx
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter as any,
    autoRefreshToken: true,
```
