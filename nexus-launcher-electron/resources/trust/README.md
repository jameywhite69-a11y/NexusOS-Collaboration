# NexusOS application signing trust

Provision `nexus-app-signing-public.pem` here during the controlled release process.

The matching Ed25519 private key must never be committed to Git, copied into an application package, or distributed with NexusOS. Store it in an offline or hardware-backed signing environment. If the public key is missing or invalid, the application bridge fails closed and launches nothing.
