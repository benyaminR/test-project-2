import { useRouter } from "expo-router";
import { useState } from "react";
import { ApiError, logIn } from "../src/api";
import { AuthButton, AuthField, AuthScreen, AuthSwitch, FieldMessage } from "../src/auth-form";
import { useSession } from "../src/session";

export default function LogInScreen() {
  const router = useRouter();
  const { startSession } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  async function submit() {
    setIsBusy(true);
    setError(null);
    try {
      await startSession(await logIn({ email, password }));
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 401
          ? "Wrong email or password"
          : "Can't reach the server. Try again.",
      );
      setIsBusy(false);
    }
  }

  return (
    <AuthScreen title="Plate" tagline="Welcome back. Log in to keep tracking.">
      <AuthField
        label="Email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        isWrong={error !== null}
      />
      <AuthField
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="Your password"
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={submit}
        isWrong={error !== null}
      />
      {error !== null && <FieldMessage isError>{error}</FieldMessage>}
      <AuthButton label="Log in" onPress={submit} isBusy={isBusy} />
      <AuthSwitch question="New to Plate?" action="Sign up" onPress={() => router.replace("/signup")} />
    </AuthScreen>
  );
}
