import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ProfileProvider, useProfile } from "../src/profile";
import { SessionProvider, useSession } from "../src/session";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SessionProvider>
      <ProfileProvider>
        <StatusBar style="dark" />
        <SplashScreenController />
        <RootNavigator />
      </ProfileProvider>
    </SessionProvider>
  );
}

// True while the app does not yet know which screens to show: the kept session, then its profile.
function useIsStarting(): boolean {
  const { session, isLoading } = useSession();
  const { profileLoad } = useProfile();
  return isLoading || (session !== null && profileLoad.status === "loading");
}

// Keeps the splash screen up until the kept session and its profile have been read, so neither
// Log in nor Today flashes before the right screen.
function SplashScreenController() {
  const isStarting = useIsStarting();
  if (!isStarting) SplashScreen.hide();
  return null;
}

function RootNavigator() {
  const { session } = useSession();
  const { profileLoad } = useProfile();
  const isStarting = useIsStarting();

  // Nothing to show until the profile is read: a new account must not see Today before its profile.
  if (isStarting) return null;

  const isProfileNeeded = session !== null && profileLoad.status === "missing";
  const isProfileUnavailable = session !== null && profileLoad.status === "failed";
  const isSetUp = session !== null && profileLoad.status === "loaded";

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isSetUp}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="add-food" options={{ presentation: "modal" }} />
        <Stack.Screen name="edit-entry" options={{ presentation: "modal" }} />
        <Stack.Screen name="nutrients" />
        <Stack.Screen name="change-password" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="daily-goals" />
      </Stack.Protected>
      <Stack.Protected guard={isProfileNeeded}>
        <Stack.Screen name="profile-setup" />
      </Stack.Protected>
      <Stack.Protected guard={isProfileUnavailable}>
        <Stack.Screen name="profile-unavailable" />
      </Stack.Protected>
      <Stack.Protected guard={session === null}>
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
      </Stack.Protected>
    </Stack>
  );
}
