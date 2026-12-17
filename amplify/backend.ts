import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';

// Custom CDK resources (Sealed/Veto tables, KMS keys, Step Functions)
// get added here later.
defineBackend({ auth, data });
