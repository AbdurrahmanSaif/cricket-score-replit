import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useStore } from "@/lib/store";

SplashScreen.preventAutoHideAsync();

function HydrationGate({ children }: { children: React.ReactNode }) {
  const hydrated = useStore((s) => s._hydrated);
  if (!hydrated) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#071407" }}>
        <ActivityIndicator color="#4ADE80" size="large" />
      </View>
    );
  }
  return <>{children}</>;
}

function RootLayoutNav() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="match/new"
        options={{ title: "New Match", headerBackTitle: "Back", presentation: "modal" }}
      />
      <Stack.Screen
        name="match/[id]"
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="scorecard/[matchId]/[slug]/[activeTab]"
        options={{ title: "Scorecard", headerBackTitle: "Back" }}
      />
      <Stack.Screen
        name="player/[id]/stats"
        options={{ title: "Player Stats", headerBackTitle: "Back" }}
      />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <KeyboardProvider>
            <HydrationGate>
              <RootLayoutNav />
            </HydrationGate>
          </KeyboardProvider>
        </GestureHandlerRootView>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
