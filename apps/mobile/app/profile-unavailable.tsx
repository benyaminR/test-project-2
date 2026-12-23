import { AuthButton, AuthScreen, FieldMessage } from "../src/auth-form";
import { useProfile } from "../src/profile";

// Shown when the profile could not be read: the app can't tell yet whether Set up your profile
// or Today comes next, so it shows neither until the profile is read.
export default function ProfileUnavailableScreen() {
  const { reloadProfile } = useProfile();
  return (
    <AuthScreen title="Plate" tagline="Your profile couldn't be loaded.">
      <FieldMessage isError>Check your connection, then try again.</FieldMessage>
      <AuthButton label="Try again" onPress={reloadProfile} />
    </AuthScreen>
  );
}
