import { defineAuth } from '@aws-amplify/backend';
// Email sign-in. Switch to the email one-time code flow later;
// email + password with a confirmation code is the fallback.
export const auth = defineAuth({
    loginWith: { email: true },
});
