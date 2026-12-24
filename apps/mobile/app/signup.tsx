import { useRouter } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { minimumPasswordLength } from "@plate/shared";
import { ApiError } from "../src/api";
import { signUp } from "../src/backend";
import { AuthButton, AuthField, AuthScreen, AuthSwitch, FieldCard, FieldMessage, authStyles } from "../src/auth-form";
import { useSession } from "../src/session";

type SignUpError =
  | { field: "email"; message: string; isLogInOffered?: boolean }
  | { field: "password"; message: string }
  | { field: "form"; message: string };

const passwordTooShort: SignUpError = { field: "password", message: "Password needs at least 8 characters" };

function describeSignUpError(caught: unknown): SignUpError {
  if (!(caught instanceof ApiError)) return { field: "form", message: "Can't reach the server. Try again." };
  switch (caught.code) {
    case "email_taken":
      return { field: "email", message: "This email is already used", isLogInOffered: true };
    case "invalid_email":
      return { field: "email", message: "Enter a valid email" };
    case "password_too_short":
      return passwordTooShort;
    default:
      return { field: "form", message: "Something went wrong. Try again." };
  }
}

export default function SignUpScreen() {
  const router = useRouter();
  const { startSession } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<SignUpError | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const goToLogIn = () => router.replace("/login");

  async function submit() {
    if (password.length < minimumPasswordLength) {
      setError(passwordTooShort);
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      await startSession(await signUp({ email, password }));
    } catch (caught) {
      setError(describeSignUpError(caught));
      setIsBusy(false);
    }
  }

  return (
    <AuthScreen title="Create account" tagline="Takes a minute. Then we set your goals.">
      <FieldCard>
        <AuthField
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          isWrong={error?.field === "email"}
        />
      </FieldCard>
      {error?.field === "email" && (
        <FieldMessage isError>
          {error.message}.
          {error.isLogInOffered && (
            <Text accessibilityRole="link" onPress={goToLogIn} style={authStyles.link}>
              {" "}
              Log in instead.
            </Text>
          )}
        </FieldMessage>
      )}
      <FieldCard>
        <AuthField
          label="Password"
          value={password}
          onChangeText={setPassword}
          placeholder="Choose a password"
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          onSubmitEditing={submit}
          isWrong={error?.field === "password"}
        />
      </FieldCard>
      {error?.field === "password" ? (
        <FieldMessage isError>{error.message}</FieldMessage>
      ) : (
        <FieldMessage>At least 8 characters.</FieldMessage>
      )}
      {error?.field === "form" && <FieldMessage isError>{error.message}</FieldMessage>}
      <AuthButton label="Create account" onPress={submit} isBusy={isBusy} />
      <AuthSwitch question="Already have an account?" action="Log in" onPress={goToLogIn} />
    </AuthScreen>
  );
}
