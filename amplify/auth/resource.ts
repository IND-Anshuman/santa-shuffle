import { defineAuth } from '@aws-amplify/backend';

// Email sign-in with a one-time code, no password: the frontend's sign-in
// screen sends a 6-digit code (USER_AUTH + EMAIL_OTP). otpLogin turns on the
// EMAIL_OTP first factor and the ALLOW_USER_AUTH flow on the app client.
export const auth = defineAuth({
  loginWith: { email: { otpLogin: true } },
});
